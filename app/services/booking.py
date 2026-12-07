"""Booking use cases (spec section 9): check, send, read, list mine.

The answers are built in `booking_view`."""

from datetime import datetime
from typing import Any

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import Settings
from app.constants.booking import (
    FINAL,
    BookingRoute,
    BookingStatus,
    DisplayStatus,
    ITStatus,
    ReviewDecision,
    ReviewStage,
)
from app.errors import AppError, ErrorCode
from app.models import (
    Booking,
    BookingDoorPass,
    BookingParticipant,
    BookingReview,
    BookingSession,
    CateringOrder,
    CateringPackage,
    ITService,
    ITTicket,
    Room,
    User,
)
from app.schemas.booking import (
    BookingCheck,
    BookingCheckResult,
    BookingCreate,
    BookingUpdate,
    Problem,
)
from app.security import CurrentUser
from app.services import booking_access, booking_codes, booking_signers
from app.services import booking_scheduling as scheduling
from app.services import booking_transitions as transitions
from app.services.booking_view import booking_load_options
from app.services.clock import now_local, now_utc
from app.services.listing import apply_search, paginate
from app.services.records import _duplicate_field
from app.services.room import can_see_room

# Tries to save a new reference code when the unique key says it is taken (spec 8.3).
REFERENCE_TRIES = 3


def _invalid(field: str, message: str) -> AppError:
    return AppError(ErrorCode.VALIDATION_ERROR, 422, "Invalid request.", {field: message})


def _room_not_found() -> AppError:
    return _invalid("room_id", "Room not found.")


def _session_key(item):
    return (item.date, item.start_time)


# --- Check (spec 9.3) ------------------------------------------------------------------


def check_booking(
    session: Session, current: CurrentUser, body: BookingCheck, settings: Settings
) -> BookingCheckResult:
    """Spec 9.3: run the checks in order and report the first problem. Saves nothing.

    A rule error is returned as `problem`, not raised. `route`, `first_status` and `steps`
    stay empty until the room is found and can be booked.
    """
    result = BookingCheckResult(
        route=None, first_status=None, steps=None, problem=None, warnings=[]
    )
    sessions = body.sessions
    now = now_local()
    room = None
    try:
        scheduling.check_session_shapes(sessions, settings, now.date())
        room = session.get(Room, body.room_id)
        if room is None or not can_see_room(current, room):
            raise _room_not_found()
        scheduling.check_room_bookable(room)
        route = scheduling.pick_route(room, current.id, body.has_catering, body.has_it)
        result.route = route
        result.first_status = scheduling.first_status(route)
        result.steps = scheduling.steps_for(route, body.has_it)
        scheduling.check_room_hours(sessions, room)
        scheduling.check_not_past(sessions, now)
        scheduling.check_reviewer(session, room, route)
        scheduling.check_clashes(session, current, room, sessions)
    except AppError as error:
        result.problem = Problem(
            code=error.code.value, message=error.message, fields=error.fields or {}
        )
    if room is not None:
        result.warnings = scheduling.warnings_for(session, room, sessions, None)
    return result


# --- Send (spec 9.4, T1, T2) -----------------------------------------------------------


def requester_info(user: User) -> dict[str, Any]:
    """BR-FRM-06 (spec 8.4): the booker's details, copied when the booking is sent."""
    division = user.division
    department = division.department if division else None
    office = department.location if department else None
    return {
        "name_en": user.name_en,
        "name_kh": user.name_kh,
        "staff_id": user.staff_id,
        "position": user.position.name_en,
        "division": division.name_en if division else None,
        "department": department.name_en if department else None,
        "office": office.name_en if office else None,
        # For the request slip, as they were when sent (the booker may move later).
        "division_id": division.id if division else None,
        "division_kh": division.name_kh if division else None,
        "department_id": department.id if department else None,
        "department_kh": department.name_kh if department else None,
        "email": user.email,
        "phone": user.phone,
    }


def _participant_emails(
    current: CurrentUser, attendees: int, emails: list[str], settings: Settings
) -> list[str]:
    """BR-FRM-03, BR-FRM-05, B-23. Emails are lowercase already; repeats and the booker's
    own email are dropped."""
    if not 1 <= attendees <= settings.booking_max_attendees:
        raise _invalid("attendees", f"Must be 1 to {settings.booking_max_attendees}.")
    own = current.user.email.lower()
    kept = [email for email in dict.fromkeys(emails) if email != own]
    if len(kept) > settings.booking_max_participants:
        raise _invalid("participant_emails", f"At most {settings.booking_max_participants} emails.")
    if attendees < len(kept) + 1:
        raise _invalid("attendees", "Attendees must be at least the participants plus you.")
    return kept


def _catalog_copy(
    session: Session, model, ids: list[int], field: str, label: str, name: str
) -> list[dict[str, Any]]:
    """Each id must exist (422 "<label> not found.") and be active (409 "This <name> is
    inactive."). Repeats are dropped. Returns the `[{id, name}]` copy saved on the booking."""
    copies = []
    for record_id in dict.fromkeys(ids):
        record = session.get(model, record_id)
        if record is None:
            raise _invalid(field, f"{label} not found.")
        if not record.is_active:
            message = f"This {name} is inactive."
            raise AppError(ErrorCode.INACTIVE_REFERENCE, 409, message, {field: message})
        copies.append({"id": record.id, "name": record.name})
    return copies


def _new_booking(
    current: CurrentUser,
    room: Room,
    body: BookingCreate,
    route: BookingRoute,
    emails: list[str],
    packages: list[dict] | None,
    services: list[dict] | None,
    reference_code: str,
) -> Booking:
    """The booking and its child rows, not yet saved."""
    created_at = now_utc()
    booking = Booking(
        reference_code=reference_code,
        requester_id=current.id,
        room_id=room.id,
        requester_info=requester_info(current.user),
        meeting_title=body.meeting_title,
        meeting_type=body.meeting_type,
        meeting_purpose=body.meeting_purpose,
        attendees=body.attendees,
        private_justification=body.private_justification,
        route=route,
        status=scheduling.first_status(route),
        # T2: an R3 booking is confirmed at send, so it keeps its confirm time like any other.
        confirmed_at=created_at if route == BookingRoute.R3 else None,
        version=1,
        # From the app clock like every other time, so "newest first" follows it.
        created_at=created_at,
        updated_at=created_at,
    )
    booking.sessions = [
        BookingSession(
            room_id=room.id,
            date=item.date,
            start_time=item.start_time,
            end_time=item.end_time,
            is_blocking=True,
        )
        for item in sorted(body.sessions, key=_session_key)
    ]
    booking.participants = [BookingParticipant(email=email) for email in emails]
    if packages is not None:
        booking.catering_order = CateringOrder(packages=packages, remarks=body.catering.remarks)
    if services is not None:
        booking.it_ticket = ITTicket(
            requested_items=services,
            special_requirements=body.it.special_requirements,
            status=ITStatus.RECEIVED,
        )
    if route == BookingRoute.R3:
        # T2: the owner books their own room; no review is needed.
        booking.reviews = [
            BookingReview(
                stage=ReviewStage.PROTOCOL,
                decision=ReviewDecision.NOT_REQUIRED,
                reviewer_id=None,
                reviewed_at=now_utc(),
            )
        ]
    return booking


def _insert_booking(session: Session, now: datetime, make) -> Booking:
    """Save `make(reference_code)`. When the unique key says the code was taken meanwhile,
    draw a new one; at most REFERENCE_TRIES tries."""
    attempt = 1
    while True:
        booking = make(booking_codes.new_reference_code(session, now))
        try:
            with session.begin_nested():
                session.add(booking)
                session.flush()
            return booking
        except IntegrityError as exc:
            if attempt >= REFERENCE_TRIES or _duplicate_field(exc) != "reference_code":
                raise
            attempt += 1


def create_booking(
    session: Session, current: CurrentUser, body: BookingCreate, settings: Settings
) -> tuple[Booking, list[dict]]:
    """Spec 9.4: checks in order, then check clashes and save it all in one transaction.
    Returns the booking and its warnings."""
    now = now_local()
    scheduling.check_session_shapes(body.sessions, settings, now.date())
    emails = _participant_emails(current, body.attendees, body.participant_emails, settings)

    # BR-SCH-08: one booking at a time per room, so two requests cannot both pass the
    # clash check, and a room change (turned off, made shared) cannot pass a new booking.
    # The room is read FOR UPDATE with fresh values at the room step; the lock is held
    # until the commit.
    room = session.get(Room, body.room_id, with_for_update=True, populate_existing=True)
    if room is None or not can_see_room(current, room):  # another province (owner, 7 Dec 2026)
        raise _room_not_found()
    scheduling.check_room_bookable(room)
    scheduling.check_room_hours(body.sessions, room)
    scheduling.check_not_past(body.sessions, now)

    route = scheduling.pick_route(room, current.id, body.catering is not None, body.it is not None)
    scheduling.check_reviewer(session, room, route)
    if route == BookingRoute.R2 and not body.private_justification:
        raise _invalid("private_justification", "Explain why you need this private room.")

    packages = services = None
    if body.catering is not None:
        packages = _catalog_copy(
            session,
            CateringPackage,
            body.catering.package_ids,
            "catering.package_ids",
            "Package",
            "package",
        )
    if body.it is not None:
        services = _catalog_copy(
            session, ITService, body.it.service_ids, "it.service_ids", "IT service", "IT service"
        )

    # The clash check is a locking read: a plain SELECT would read this transaction's old
    # snapshot (REPEATABLE READ) and miss a booking the other request committed while we
    # waited for the room lock.
    scheduling.check_clashes(session, current, room, body.sessions, locking=True)

    booking = _insert_booking(
        session,
        now,
        lambda code: _new_booking(current, room, body, route, emails, packages, services, code),
    )
    if route == BookingRoute.R3:
        # Confirmed at send (T2): the door pass and the request slip's signers, as at any confirm.
        transitions.add_door_pass(session, booking)
        booking_signers.record_signers(session, booking)
    session.commit()
    warnings = scheduling.warnings_for(session, room, body.sessions, body.attendees)
    return booking, warnings


# --- Edit and cancel (spec 9.7, 9.8: T13, T12) -------------------------------------------

EDIT_FIELDS = ("meeting_title", "meeting_type", "meeting_purpose", "attendees")
NOT_EDITABLE_MESSAGE = "To change the room, date or time, cancel and book again."
STARTED_MESSAGE = "The meeting has started. It cannot be changed."
ENDED_MESSAGE = "This booking has ended."


def _only_booker(current: CurrentUser, booking: Booking, message: str) -> None:
    if booking.requester_id != current.id:
        raise AppError(ErrorCode.FORBIDDEN, 403, message)


def _check_editable_fields(booking: Booking, body: BookingUpdate) -> None:
    """BR-EDT-03, B-15: 422 FIELD_NOT_EDITABLE when a refused field was sent, even as null.
    `catering: null` or `it: null` would remove the food or IT part: refused too."""
    sent = body.model_fields_set
    refused = bool(sent & {"room_id", "sessions", "private_justification"})
    if "catering" in sent:
        refused = refused or body.catering is None or booking.catering_order is None
        refused = refused or "package_ids" in body.catering.model_fields_set
    if "it" in sent:
        refused = refused or body.it is None or booking.it_ticket is None
        refused = refused or "service_ids" in body.it.model_fields_set
    if refused:
        raise AppError(ErrorCode.FIELD_NOT_EDITABLE, 422, NOT_EDITABLE_MESSAGE)


def _check_open(booking: Booking) -> None:
    """Not final and not completed (INVALID_TRANSITION)."""
    if booking.status in FINAL or transitions.display_status(booking) == DisplayStatus.COMPLETED:
        raise transitions.invalid_transition(booking)


def _apply_participants(session: Session, booking: Booking, emails: list[str]) -> None:
    """Replace the participants: delete those no longer listed, add the new ones."""
    wanted = set(emails)
    current = {row.email: row for row in booking.participants}
    for email, row in current.items():
        if email not in wanted:
            session.delete(row)
    for email in emails:
        if email not in current:
            session.add(BookingParticipant(booking_id=booking.id, email=email))


def update_booking(
    session: Session,
    current: CurrentUser,
    booking_id: int,
    body: BookingUpdate,
    settings: Settings,
) -> tuple[Booking, list[dict]]:
    """Spec 9.7: small edits by the booker. The status never changes. A body with only the
    version writes nothing and keeps the version (B-24). Returns the booking and warnings."""
    booking = booking_access.load_visible_booking(session, current, booking_id, for_write=True)
    _only_booker(current, booking, "Only the booker can change this booking.")
    _check_editable_fields(booking, body)
    transitions.check_version(booking, body.version)
    _check_open(booking)
    if transitions.has_started(booking):
        raise AppError(ErrorCode.TIME_PASSED, 409, STARTED_MESSAGE)

    sent = body.model_fields_set
    emails = None
    if "attendees" in sent or "participant_emails" in sent:
        attendees = body.attendees if "attendees" in sent else booking.attendees
        wanted = (
            body.participant_emails
            if "participant_emails" in sent
            else [row.email for row in booking.participants]
        )
        emails = _participant_emails(current, attendees, wanted, settings)

    changed = False
    for name in EDIT_FIELDS:
        if name in sent:
            setattr(booking, name, getattr(body, name))
            changed = True
    if "catering" in sent and "remarks" in body.catering.model_fields_set:
        booking.catering_order.remarks = body.catering.remarks
        changed = True
    if "it" in sent and "special_requirements" in body.it.model_fields_set:
        booking.it_ticket.special_requirements = body.it.special_requirements
        changed = True
    if "participant_emails" in sent:
        _apply_participants(session, booking, emails)
        changed = True

    if changed:
        transitions.advance(session, booking, body.version)
        session.commit()
    warnings = scheduling.warnings_for(session, booking.room, booking.sessions, booking.attendees)
    return booking, warnings


def cancel_booking(
    session: Session,
    current: CurrentUser,
    booking_id: int,
    reason: str | None,
    version: int,
) -> Booking:
    """Spec 9.8, T12: the booker cancels any booking that is not final and has not ended.
    The sessions stop blocking the room; food and IT rows stay (B-11)."""
    booking = booking_access.load_visible_booking(session, current, booking_id, for_write=True)
    _only_booker(current, booking, "Only the booker can cancel. Reject it instead.")
    transitions.check_version(booking, version)
    if booking.status in FINAL:
        raise transitions.invalid_transition(booking)
    if transitions.has_ended(booking):
        raise transitions.invalid_transition(booking, ENDED_MESSAGE)
    transitions.cancel(session, booking, version, reason, current.id)
    session.commit()
    return booking


# --- Read (spec 9.5, 9.6) --------------------------------------------------------------


def get_booking(session: Session, current: CurrentUser, booking_id: int) -> Booking:
    """404 when missing or not visible to this user (B-08)."""
    return booking_access.load_visible_booking(session, current, booking_id)


def get_door_pass(session: Session, current: CurrentUser, booking_id: int) -> BookingDoorPass:
    """Spec 9.9: not visible 404; visible but not CONFIRMED 404 ("No door pass yet.", or
    "This booking has no door pass." once REJECTED or CANCELLED); the booker, Admin, room
    owner and the Protocol of the province see it, others 403."""
    booking = booking_access.load_visible_booking(session, current, booking_id)
    door_pass = booking.door_pass
    if booking.status in FINAL:
        raise AppError(ErrorCode.NOT_FOUND, 404, "This booking has no door pass.")
    if booking.status != BookingStatus.CONFIRMED or door_pass is None:
        raise AppError(ErrorCode.NOT_FOUND, 404, "No door pass yet.")
    if not booking_access.is_door_pass_viewer(current, booking):
        raise AppError(ErrorCode.FORBIDDEN, 403, "You are not allowed.")
    return door_pass


def list_my_bookings(
    session: Session,
    current: CurrentUser,
    page: int,
    size: int,
    status: str | None,
    q: str | None,
) -> dict:
    """The user's own bookings, newest first. `q` matches the title or reference code."""
    query = (
        select(Booking).where(Booking.requester_id == current.id).options(*booking_load_options())
    )
    query = transitions.filter_display_status(query, status)
    query = apply_search(query, q, [Booking.meeting_title, Booking.reference_code])
    query = query.order_by(Booking.created_at.desc(), Booking.id.desc())
    return paginate(session, query, page, size)
