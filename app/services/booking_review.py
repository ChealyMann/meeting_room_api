"""Review of bookings by Protocol (spec 9.11: T3, T4, T5, T6) and by the room owner
(spec 9.13: T7, T8, T9): list, approve and reject. Also the Admin's read-only list of
every booking (B-32), which shares the list query."""

from datetime import date, datetime, time, timedelta

from sqlalchemy import Select, and_, exists, func, select
from sqlalchemy.orm import Session, selectinload

from app.constants.booking import (
    BookingRoute,
    BookingStatus,
    RejectedBy,
    ReviewDecision,
    ReviewStage,
)
from app.errors import AppError, ErrorCode
from app.models import Booking, BookingReview, BookingSession, Room, User
from app.security import CurrentUser
from app.services import booking_access
from app.services import booking_transitions as transitions
from app.services.booking_view import booking_load_options
from app.services.clock import local_to_utc, now_local, now_utc
from app.services.listing import apply_search, paginate
from app.services.province import check_province_code
from app.services.records import not_found

STARTED_MESSAGE = "The meeting has started. It cannot be approved."


def _list_in_rooms(
    session: Session,
    room_ids,
    page: int,
    size: int,
    status: str | None,
    date_from: date | None,
    date_to: date | None,
    room_id: int | None,
    q: str | None,
) -> dict:
    """Bookings of the rooms in the `room_ids` subquery, earliest first start first."""
    query = (
        select(Booking)
        .join(User, Booking.requester_id == User.id)
        .where(Booking.room_id.in_(room_ids))
        .options(*booking_load_options())
    )
    query = transitions.filter_display_status(query, status)
    query = _apply_list_filters(query, date_from, date_to, room_id, q)
    query = query.order_by(transitions.first_start_sql(), Booking.id)
    return paginate(session, query, page, size)


def _apply_list_filters(
    query: Select, date_from: date | None, date_to: date | None, room_id: int | None, q: str | None
) -> Select:
    """The room, day range and search filters of the booking lists (query joins `User`).
    `date_from` / `date_to` keep bookings with any session in the range; `to` before `from`
    is 422, like the room schedule (spec 9.2)."""
    if date_from is not None and date_to is not None and date_to < date_from:
        message = "Must be on or after from."
        raise AppError(ErrorCode.VALIDATION_ERROR, 422, "Invalid request.", {"to": message})
    if room_id is not None:
        query = query.where(Booking.room_id == room_id)
    if date_from is not None or date_to is not None:
        in_range = select(BookingSession.id).where(BookingSession.booking_id == Booking.id)
        if date_from is not None:
            in_range = in_range.where(BookingSession.date >= date_from)
        if date_to is not None:
            in_range = in_range.where(BookingSession.date <= date_to)
        query = query.where(exists(in_range))
    return apply_search(
        query, q, [Booking.meeting_title, Booking.reference_code, User.name_en, User.name_kh]
    )


def _check_waiting(booking: Booking, version: int, status: BookingStatus) -> None:
    """Spec 8.5 steps 4 and 5: the version, then the status."""
    transitions.check_version(booking, version)
    if booking.status != status:
        raise transitions.invalid_transition(booking)


def _check_not_started(booking: Booking) -> None:
    """BR-APR-03, B-09: nobody approves after the first session started."""
    if transitions.has_started(booking):
        raise AppError(ErrorCode.TIME_PASSED, 409, STARTED_MESSAGE)


def _add_review(
    booking: Booking,
    stage: ReviewStage,
    current: CurrentUser,
    notes: str | None,
    now,
    *,
    by_admin: bool = False,
) -> None:
    booking.reviews.append(
        BookingReview(
            stage=stage,
            decision=ReviewDecision.APPROVED,
            reviewer_id=current.id,
            notes=notes,
            reviewed_at=now,
            by_admin=by_admin,
        )
    )


def approve_protocol_stage(
    session: Session,
    booking: Booking,
    version: int,
    actor: CurrentUser,
    notes: str | None,
    *,
    by_admin: bool = False,
) -> None:
    """The write of a Protocol approval (T3, T4, T5), checks done by the caller: R2 goes on to the
    owner, any other route to IT setup or confirmed; the food order is decided too (BR-APR-06)."""
    if booking.route == BookingRoute.R2:
        transitions.advance(session, booking, version, status=BookingStatus.PENDING_OWNER)
    else:
        transitions.after_last_review(session, booking, version)
    now = now_utc()
    _add_review(booking, ReviewStage.PROTOCOL, actor, notes, now, by_admin=by_admin)
    order = booking.catering_order
    if order is not None:
        order.decided_by = actor.id
        order.decided_at = now
        order.approver_notes = notes


def approve_owner_stage(
    session: Session,
    booking: Booking,
    version: int,
    actor: CurrentUser,
    notes: str | None,
    *,
    by_admin: bool = False,
) -> None:
    """The write of an owner approval (T7, T8), checks done by the caller."""
    transitions.after_last_review(session, booking, version)
    _add_review(booking, ReviewStage.OWNER, actor, notes, now_utc(), by_admin=by_admin)


# --- Protocol ----------------------------------------------------------------------------


def list_protocol_bookings(
    session: Session,
    current: CurrentUser,
    page: int,
    size: int,
    status: str | None,
    date_from: date | None,
    date_to: date | None,
    room_id: int | None,
    q: str | None,
) -> dict:
    """Bookings of rooms in the Protocol's province. No province means an empty list."""
    province = booking_access.protocol_province(current)
    rooms = booking_access.room_ids_in_province(province)
    return _list_in_rooms(session, rooms, page, size, status, date_from, date_to, room_id, q)


def _my_review(current: CurrentUser, stage: ReviewStage):
    """The join condition for this user's own review at `stage` (not an Admin backup, B-34)."""
    return and_(
        BookingReview.booking_id == Booking.id,
        BookingReview.stage == stage,
        BookingReview.reviewer_id == current.id,
        BookingReview.by_admin.is_(False),
    )


def _stage_review(stage: ReviewStage):
    """The join condition for anyone's review at `stage`: every Protocol of the province, and an
    Admin deciding as a backup (owner, 17 Nov 2026: Protocols see each other's decisions)."""
    return and_(BookingReview.booking_id == Booking.id, BookingReview.stage == stage)


def _list_decided(
    session: Session,
    current: CurrentUser,
    stage: ReviewStage,
    rooms,
    page: int,
    size: int,
    decision: ReviewDecision,
    date_from: date | None,
    date_to: date | None,
    room_id: int | None,
    q: str | None,
    mine: bool = True,
) -> dict:
    """Bookings in `rooms` approved or rejected (`decision`) at `stage`, newest decision first:
    by this user (`mine`), or by anyone (the Protocol's province)."""
    joined = _my_review(current, stage) if mine else _stage_review(stage)
    query = (
        select(Booking)
        .join(User, Booking.requester_id == User.id)
        .join(BookingReview, joined)
        .where(Booking.room_id.in_(rooms), BookingReview.decision == decision)
        .options(
            *booking_load_options(),
            selectinload(Booking.reviews),
            selectinload(Booking.rejection),
        )
    )
    query = _apply_list_filters(query, date_from, date_to, room_id, q)
    query = query.order_by(BookingReview.reviewed_at.desc(), Booking.id.desc())
    return paginate(session, query, page, size)


def _decided_summary(
    session: Session,
    current: CurrentUser,
    stage: ReviewStage,
    rooms,
    waiting_status: BookingStatus,
    mine: bool = True,
) -> dict[str, int]:
    """Bookings in `rooms` waiting at `waiting_status` now, and the approvals and rejections at
    `stage` today (the Phnom Penh day): this user's own (`mine`, Admin backups not counted), or
    everyone's (the Protocol's province, Admin backups counted)."""
    waiting = session.scalar(
        select(func.count(Booking.id)).where(
            Booking.room_id.in_(rooms), Booking.status == waiting_status
        )
    )
    start = local_to_utc(datetime.combine(now_local().date(), time()))
    rows = session.execute(
        select(BookingReview.decision, func.count(BookingReview.id))
        .join(Booking, _my_review(current, stage) if mine else _stage_review(stage))
        .where(
            Booking.room_id.in_(rooms),
            BookingReview.reviewed_at >= start,
            BookingReview.reviewed_at < start + timedelta(days=1),
        )
        .group_by(BookingReview.decision)
    ).all()
    counts = dict(rows)
    return {
        "waiting": waiting or 0,
        "approved_today": counts.get(ReviewDecision.APPROVED, 0),
        "rejected_today": counts.get(ReviewDecision.REJECTED, 0),
    }


def list_protocol_decided(
    session: Session,
    current: CurrentUser,
    page: int,
    size: int,
    decision: ReviewDecision,
    date_from: date | None,
    date_to: date | None,
    room_id: int | None,
    q: str | None,
) -> dict:
    """Bookings any Protocol of the province (or an Admin as a backup) approved or rejected
    (`decision`) in rooms of this Protocol's current province, newest decision first. No province
    means an empty list."""
    rooms = booking_access.room_ids_in_province(booking_access.protocol_province(current))
    return _list_decided(
        session, current, ReviewStage.PROTOCOL, rooms, page, size, decision, date_from, date_to,
        room_id, q, mine=False,
    )  # fmt: skip


def protocol_summary(session: Session, current: CurrentUser) -> dict[str, int]:
    """Waiting bookings in the Protocol's province now, and the province's approvals and
    rejections at the Protocol stage today (every Protocol, and Admin backups; the Phnom Penh day).
    No province: all 0."""
    rooms = booking_access.room_ids_in_province(booking_access.protocol_province(current))
    return _decided_summary(
        session, current, ReviewStage.PROTOCOL, rooms, BookingStatus.PENDING_PROTOCOL, mine=False
    )


def _load_in_province(session: Session, current: CurrentUser, booking_id: int) -> Booking:
    """404 when the booking is missing or its room is outside the Protocol's province (B-08).
    The booking is read for a write (B-31)."""
    booking = booking_access.load_booking_for_write(session, booking_id)
    province = booking_access.protocol_province(current)
    if province is None or booking_access.room_province(booking.room) != province:
        raise not_found()
    return booking


def protocol_approve(
    session: Session, current: CurrentUser, booking_id: int, notes: str | None, version: int
) -> Booking:
    """T3 (R2: on to the owner), T4 (IT setup) or T5 (confirmed). BR-APR-03: not after the
    first session started."""
    booking = _load_in_province(session, current, booking_id)
    _check_waiting(booking, version, BookingStatus.PENDING_PROTOCOL)
    _check_not_started(booking)
    approve_protocol_stage(session, booking, version, current, notes)
    session.commit()
    return booking


def protocol_reject(
    session: Session, current: CurrentUser, booking_id: int, reason: str, version: int
) -> Booking:
    """T6. Allowed at any time while the booking waits for Protocol."""
    booking = _load_in_province(session, current, booking_id)
    _check_waiting(booking, version, BookingStatus.PENDING_PROTOCOL)
    transitions.reject(
        session, booking, version, RejectedBy.PROTOCOL, current.id, reason, ReviewStage.PROTOCOL
    )
    session.commit()
    return booking


# --- Room owner ------------------------------------------------------------------------


def _owned_rooms(current: CurrentUser):
    """The private rooms the user owns now (BR-OWN-05: the queue follows the room)."""
    return select(Room.id).where(Room.is_private, Room.room_owner_id == current.id)


def list_owner_bookings(
    session: Session,
    current: CurrentUser,
    page: int,
    size: int,
    status: str | None,
    date_from: date | None,
    date_to: date | None,
    room_id: int | None,
    q: str | None,
) -> dict:
    """Bookings of the private rooms the user owns now."""
    rooms = _owned_rooms(current)
    return _list_in_rooms(session, rooms, page, size, status, date_from, date_to, room_id, q)


def list_owner_decided(
    session: Session,
    current: CurrentUser,
    page: int,
    size: int,
    decision: ReviewDecision,
    date_from: date | None,
    date_to: date | None,
    room_id: int | None,
    q: str | None,
) -> dict:
    """Bookings this owner approved or rejected (`decision`) in the rooms they own now,
    newest decision first."""
    return _list_decided(
        session, current, ReviewStage.OWNER, _owned_rooms(current), page, size, decision,
        date_from, date_to, room_id, q,
    )  # fmt: skip


def owner_summary(session: Session, current: CurrentUser) -> dict[str, int]:
    """Bookings waiting for this owner now, and their own approvals and rejections today."""
    return _decided_summary(
        session, current, ReviewStage.OWNER, _owned_rooms(current), BookingStatus.PENDING_OWNER
    )


def _load_owned(session: Session, current: CurrentUser, booking_id: int) -> Booking:
    """404 when the booking is missing or not in a private room the user owns now (B-08).
    The booking is read for a write (B-31)."""
    booking = booking_access.load_booking_for_write(session, booking_id)
    if not (booking.room.is_private and booking.room.room_owner_id == current.id):
        raise not_found()
    return booking


def owner_approve(
    session: Session, current: CurrentUser, booking_id: int, notes: str | None, version: int
) -> Booking:
    """T7 (IT setup) or T8 (confirmed). B-09: not after the first session started."""
    booking = _load_owned(session, current, booking_id)
    _check_waiting(booking, version, BookingStatus.PENDING_OWNER)
    _check_not_started(booking)
    approve_owner_stage(session, booking, version, current, notes)
    session.commit()
    return booking


def owner_reject(
    session: Session, current: CurrentUser, booking_id: int, reason: str, version: int
) -> Booking:
    """T9. Allowed at any time while the booking waits for the room owner."""
    booking = _load_owned(session, current, booking_id)
    _check_waiting(booking, version, BookingStatus.PENDING_OWNER)
    transitions.reject(
        session, booking, version, RejectedBy.OWNER, current.id, reason, ReviewStage.OWNER
    )
    session.commit()
    return booking


# --- Admin -------------------------------------------------------------------------------


def list_admin_bookings(
    session: Session,
    page: int,
    size: int,
    status: str | None,
    province: str | None,
    date_from: date | None,
    date_to: date | None,
    room_id: int | None,
    q: str | None,
) -> dict:
    """Every booking (B-32), or those of one province. Read only: the Admin still cannot act."""
    if province is None or not province.strip():
        rooms = select(Room.id)
    else:
        check_province_code(province.strip())  # rule R1: a code from GET /provinces
        rooms = booking_access.room_ids_in_province(province.strip())
    return _list_in_rooms(session, rooms, page, size, status, date_from, date_to, room_id, q)
