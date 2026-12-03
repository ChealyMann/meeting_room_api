"""IT tickets (spec 9.14): the IT Lead's queue, assigning IT Staff (T10) and Ready (T11).

A ticket is visible once it was forwarded and its booking is not REJECTED or CANCELLED
(BR-IT-01). The IT Lead sees the tickets of rooms in their own province (the province of their
office; none without an office), and picks and assigns IT Staff of that province only (owner,
17 Nov 2026); a user with only IT_STAFF sees the tickets they are assigned to. The `version` in
a request is the booking's (B-19).
"""

from datetime import date, datetime, time, timedelta

from sqlalchemy import Select, and_, func, literal_column, or_, select
from sqlalchemy.orm import Session, aliased, selectinload

from app.config import Settings
from app.constants.booking import (
    BookingStatus,
    ITStatus,
    ReviewDecision,
)
from app.constants.roles import RoleCode
from app.errors import AppError, ErrorCode
from app.models import (
    Booking,
    BookingSession,
    Department,
    Division,
    ITTicket,
    Location,
    Role,
    User,
    it_ticket_staff,
    user_roles,
)
from app.schemas.it_ticket import ITBusy, ITSetup, ITStaffOut, ITStaffPick, ITTicketItem
from app.security import CurrentUser, load_role_codes
from app.services import booking_access, booking_view, clock
from app.services import booking_transitions as transitions
from app.services.clock import local_to_utc, now_local, now_utc
from app.services.listing import apply_search, paginate
from app.services.records import not_found
from app.services.user_avatar import avatar_url

NOT_ACTIVE_STAFF = "This user is not active IT Staff."
OTHER_PROVINCE_STAFF = "Pick IT Staff who work in this booking's province/city."
NO_ACTIVE_STAFF = "Assign active IT Staff first."
_HIDDEN = (BookingStatus.REJECTED.value, BookingStatus.CANCELLED.value)


def _invalid(field: str, message: str) -> AppError:
    return AppError(ErrorCode.VALIDATION_ERROR, 422, "Invalid request.", {field: message})


def _visible(query, current: CurrentUser):
    """Keep the tickets `current` may see. The query must join `Booking`."""
    query = query.where(ITTicket.forwarded_at.is_not(None), Booking.status.not_in(_HIDDEN))
    if current.has_role(RoleCode.IT_LEAD):
        province = booking_access.user_province_sql(current.id)
        query = query.where(Booking.room_id.in_(booking_access.room_ids_in_province(province)))
    else:
        assigned = select(it_ticket_staff.c.ticket_id).where(
            it_ticket_staff.c.user_id == current.id
        )
        query = query.where(ITTicket.id.in_(assigned))
    return query


def _load_visible(session: Session, current: CurrentUser, ticket_id: int) -> ITTicket:
    """404 when the ticket is missing, not forwarded yet, hidden, or not the user's."""
    query = select(ITTicket).join(Booking, ITTicket.booking_id == Booking.id)
    ticket = session.scalars(_visible(query, current).where(ITTicket.id == ticket_id)).first()
    if ticket is None:
        raise not_found()
    return ticket


# --- Read ------------------------------------------------------------------------------


STATES = ("to_assign", "in_progress", "done")


def _missed_sql():
    """Not Ready and the meeting has started (spec Part B, "Missed setup"): the ticket can no
    longer change (T17 confirms the booking at the start)."""
    return and_(
        ITTicket.status != ITStatus.READY.value,
        transitions.first_start_sql() <= now_local(),
    )


def _last_start_sql():
    """The local start of a booking's last session, in SQL."""
    return (
        select(func.max(func.timestamp(BookingSession.date, BookingSession.start_time)))
        .where(BookingSession.booking_id == Booking.id)
        .scalar_subquery()
    )


def _sessions_between(date_from: date | None, date_to: date | None):
    """Bookings with a session on a day in the range (IT sets up before every session)."""
    query = select(BookingSession.booking_id)
    if date_from is not None:
        query = query.where(BookingSession.date >= date_from)
    if date_to is not None:
        query = query.where(BookingSession.date <= date_to)
    return query


def _later_sessions_left_sql():
    """A booking with several sessions whose last one has not started."""
    return and_(
        _last_start_sql() > now_local(),
        _last_start_sql() > transitions.first_start_sql(),
    )


def _in_state(query: Select, state: str) -> Select:
    """The dashboard tabs. IT sets up before every session, so later sessions keep a setup on
    these tabs: to assign: nobody assigned, and it is not missed or later sessions remain; in
    progress: staff assigned, and it is not missed or later sessions remain (even when made
    ready); done: Ready or missed."""
    if state == "to_assign":
        return query.where(
            ITTicket.status == ITStatus.RECEIVED.value,
            or_(~_missed_sql(), _later_sessions_left_sql()),
        )
    if state == "in_progress":
        assigned_open = and_(ITTicket.status == ITStatus.ASSIGNED.value, ~_missed_sql())
        with_staff = ITTicket.status.in_([ITStatus.ASSIGNED.value, ITStatus.READY.value])
        return query.where(or_(assigned_open, and_(with_staff, _later_sessions_left_sql())))
    return query.where(or_(ITTicket.status == ITStatus.READY.value, _missed_sql()))


def _mine(query: Select, current: CurrentUser) -> Select:
    assigned = select(it_ticket_staff.c.ticket_id).where(it_ticket_staff.c.user_id == current.id)
    return query.where(ITTicket.id.in_(assigned))


def list_tickets(
    session: Session,
    current: CurrentUser,
    page: int,
    size: int,
    status: str | None,
    q: str | None,
    state: str | None = None,
    mine: bool = False,
    date_from: date | None = None,
    date_to: date | None = None,
) -> dict:
    """Visible tickets, earliest first start first; `state="done"` newest first (made ready,
    or the meeting start of a missed one). `date_from` / `date_to`: the first session's day
    (the setup day). `mine`: only tickets assigned to me."""
    if date_from is not None and date_to is not None and date_to < date_from:
        raise _invalid("to", "Must be on or after from.")
    query = (
        select(ITTicket)
        .join(Booking, ITTicket.booking_id == Booking.id)
        .join(User, Booking.requester_id == User.id)
        .options(
            selectinload(ITTicket.staff),
            selectinload(ITTicket.ready_user),
            selectinload(ITTicket.booking).options(
                *booking_view.booking_load_options(), selectinload(Booking.reviews)
            ),
        )
    )
    query = _visible(query, current)
    status = (status or "").strip()
    if status:
        try:
            query = query.where(ITTicket.status == ITStatus(status).value)
        except ValueError:
            choices = ", ".join(ITStatus)
            raise _invalid("status", f"Must be one of {choices}.") from None
    if state is not None:
        if state not in STATES:
            raise _invalid("state", f"Must be one of {', '.join(STATES)}.")
        query = _in_state(query, state)
    if mine:
        query = _mine(query, current)
    if date_from is not None or date_to is not None:
        query = query.where(Booking.id.in_(_sessions_between(date_from, date_to)))
    query = apply_search(query, q, [Booking.meeting_title, Booking.reference_code])
    if state == "done":
        # Newest first: when it was made ready, or (missed) when the meeting started, both as
        # Phnom Penh time (ready_at is UTC).
        ready_local = func.timestampadd(literal_column("HOUR"), 7, ITTicket.ready_at)
        moment = func.coalesce(ready_local, transitions.first_start_sql())
        query = query.order_by(moment.desc(), ITTicket.id.desc())
    else:
        query = query.order_by(transitions.first_start_sql(), ITTicket.id)
    return paginate(session, query, page, size)


def ticket_summary(session: Session, current: CurrentUser) -> dict[str, int]:
    """The IT Lead's day: to assign and in progress now (missed left out), made ready today,
    today's setups (first session today, Phnom Penh) with how many are ready, and later sessions
    today (they have no Ready check)."""
    base = select(func.count(ITTicket.id)).join(Booking, ITTicket.booking_id == Booking.id)
    base = _visible(base, current)

    def count(query) -> int:
        return session.scalar(query) or 0

    today = now_local().date()
    start = local_to_utc(datetime.combine(today, time()))
    first_day = transitions.first_day_sql()
    # An alias: first_start_sql's own subquery must still see its sessions, not correlate them.
    today_session = aliased(BookingSession)
    repeats = (
        select(func.count(today_session.id))
        .select_from(ITTicket)
        .join(Booking, ITTicket.booking_id == Booking.id)
        .join(today_session, today_session.booking_id == Booking.id)
    )
    repeats = _visible(repeats, current).where(
        today_session.date == today,
        func.timestamp(today_session.date, today_session.start_time)
        > transitions.first_start_sql(),
    )
    return {
        "to_assign": count(_in_state(base, "to_assign")),
        "in_progress": count(_in_state(base, "in_progress")),
        "ready_today": count(
            base.where(ITTicket.ready_at >= start, ITTicket.ready_at < start + timedelta(days=1))
        ),
        "due_today": count(base.where(first_day == today)),
        "due_today_ready": count(
            base.where(first_day == today, ITTicket.status == ITStatus.READY.value)
        ),
        "repeat_today": count(repeats),
    }


def list_it_staff(session: Session, province: str | None) -> list[User]:
    """Active users with the IT_STAFF role whose office is in `province`, by English name (the
    assign picker). No province: nobody."""
    if province is None:
        return []
    query = (
        select(User)
        .join(user_roles, user_roles.c.user_id == User.id)
        .join(Role, Role.id == user_roles.c.role_id)
        .join(Division, User.division_id == Division.id)
        .join(Department, Division.department_id == Department.id)
        .join(Location, Department.location_id == Location.id)
        .where(User.is_active, Role.code == RoleCode.IT_STAFF.value, Location.province == province)
        .order_by(User.name_en, User.id)
    )
    return list(session.scalars(query).unique())


def staff_out(user: User) -> ITStaffOut:
    return ITStaffOut(
        id=user.id,
        name_en=user.name_en,
        name_kh=user.name_kh,
        is_active=user.is_active,
        avatar_url=avatar_url(user),
    )


def _starts(booking: Booking) -> list[datetime]:
    """The local start of every session, in order."""
    return sorted(clock.session_start(s) for s in booking.sessions)


def _busy_at_the_same_time(
    session: Session, settings: Settings, target: ITTicket, user_ids: list[int]
) -> dict[int, list[ITBusy]]:
    """Per user: their other visible setups whose time (set-up to meeting start) overlaps one of
    the target's. IT sets up before every session; every setup lasts `it_setup_lead_minutes`,
    so two overlap when their sessions start less than that apart."""
    lead = timedelta(minutes=settings.it_setup_lead_minutes)
    starts = _starts(target.booking)
    near = {start.date() + timedelta(days=k) for start in starts for k in (-1, 0, 1)}
    query = (
        select(ITTicket)
        .join(Booking, ITTicket.booking_id == Booking.id)
        .where(
            ITTicket.id != target.id,
            ITTicket.forwarded_at.is_not(None),
            Booking.status.not_in(_HIDDEN),
            Booking.id.in_(select(BookingSession.booking_id).where(BookingSession.date.in_(near))),
            ITTicket.id.in_(
                select(it_ticket_staff.c.ticket_id).where(it_ticket_staff.c.user_id.in_(user_ids))
            ),
        )
        .options(
            selectinload(ITTicket.staff),
            selectinload(ITTicket.booking).options(
                selectinload(Booking.sessions), selectinload(Booking.room)
            ),
        )
    )
    busy: dict[int, list[ITBusy]] = {}
    for ticket in session.scalars(query).unique():
        for other in _starts(ticket.booking):
            if all(abs(other - start) >= lead for start in starts):
                continue
            entry = ITBusy(
                ticket_id=ticket.id,
                room_name_en=ticket.booking.room.name_en,
                date=(other - lead).date(),
                setup_time=(other - lead).time(),
                meeting_start=other.time(),
            )
            for user in ticket.staff:
                if user.id in user_ids:
                    busy.setdefault(user.id, []).append(entry)
    for entries in busy.values():
        entries.sort(key=lambda e: (e.date, e.meeting_start, e.ticket_id))
    return busy


def staff_picks(
    session: Session,
    settings: Settings,
    current: CurrentUser,
    day: date | None,
    ticket_id: int | None = None,
) -> list[ITStaffPick]:
    """The assign picker: active IT Staff by name; with `day`, how many setups (visible
    tickets whose first session is that day) each one already has. With `ticket_id` (404 when
    hidden): that ticket's day, and each one's other setups at the same time."""
    users = list_it_staff(session, booking_access.protocol_province(current))
    target = _load_visible(session, current, ticket_id) if ticket_id is not None else None
    if target is not None and day is None:
        day = transitions.first_start(target.booking).date()
    busy = (
        _busy_at_the_same_time(session, settings, target, [u.id for u in users])
        if target is not None and users
        else {}
    )
    counts: dict[int, int] = {}
    if day is not None and users:
        # Every session on the day is a setup (IT sets up before every session).
        query = (
            select(it_ticket_staff.c.user_id, func.count(BookingSession.id))
            .join(ITTicket, ITTicket.id == it_ticket_staff.c.ticket_id)
            .join(Booking, ITTicket.booking_id == Booking.id)
            .join(BookingSession, BookingSession.booking_id == Booking.id)
            .where(
                ITTicket.forwarded_at.is_not(None),
                Booking.status.not_in(_HIDDEN),
                BookingSession.date == day,
                it_ticket_staff.c.user_id.in_([u.id for u in users]),
            )
            .group_by(it_ticket_staff.c.user_id)
        )
        counts = {user_id: n for user_id, n in session.execute(query)}
    return [
        ITStaffPick(
            **staff_out(user).model_dump(),
            setups_that_day=None if day is None else counts.get(user.id, 0),
            busy=None if target is None else busy.get(user.id, []),
        )
        for user in users
    ]


def build_ticket_items(tickets: list[ITTicket], settings: Settings) -> list[ITTicketItem]:
    """Answers for `tickets`. Their bookings, staff and reviews should be preloaded."""
    bookings = booking_view.build_booking_list_items([t.booking for t in tickets])
    items = []
    for ticket, booking_item in zip(tickets, bookings, strict=True):
        booking = ticket.booking
        setup = transitions.setup_start(booking, settings.it_setup_lead_minutes)
        lead = timedelta(minutes=settings.it_setup_lead_minutes)
        sessions = sorted(booking.sessions, key=lambda s: (s.date, s.start_time))
        setups = []
        for number, booked in enumerate(sessions, start=1):
            at = clock.session_start(booked) - lead
            setups.append(
                ITSetup(
                    session_number=number,
                    date=at.date(),
                    setup_time=at.time(),
                    start_time=booked.start_time,
                    end_time=booked.end_time,
                )
            )
        items.append(
            ITTicketItem(
                id=ticket.id,
                status=ticket.status,
                items=ticket.requested_items,
                special_requirements=ticket.special_requirements,
                technician_notes=ticket.technician_notes,
                staff=[staff_out(user) for user in ticket.staff],
                setup_date=setup.date(),
                setup_time=setup.time(),
                forwarded_at=ticket.forwarded_at,
                assigned_at=ticket.assigned_at,
                ready_at=ticket.ready_at,
                ready_by=(
                    {"id": ticket.ready_user.id, "name_en": ticket.ready_user.name_en}
                    if ticket.ready_user
                    else None
                ),
                missed=ticket.status != ITStatus.READY and transitions.has_started(booking),
                review_notes=[
                    review.notes
                    for review in booking.reviews
                    if review.decision == ReviewDecision.APPROVED and review.notes
                ],
                setups=setups,
                booking=booking_item,
            )
        )
    return items


# --- T10: assign -----------------------------------------------------------------------


def _load_for_write(
    session: Session, current: CurrentUser, ticket_id: int
) -> tuple[ITTicket, Booking]:
    """The visible ticket (else 404) and its booking, read for a write (B-31)."""
    ticket = _load_visible(session, current, ticket_id)
    return ticket, booking_access.load_booking_for_write(session, ticket.booking_id)


# IT is an add-on (owner, 19 Nov 2026): a booking with IT help is confirmed when the last reviewer
# approves, and its setup runs beside it. SETUP_IN_PROGRESS stays only for bookings sent to IT
# before that change.
_SETUP_OPEN = (BookingStatus.SETUP_IN_PROGRESS, BookingStatus.CONFIRMED)


def _check_open(booking: Booking, version: int) -> None:
    """Spec 8.5 steps 4 and 5: the booking's version, then the setup must still be open: the
    booking confirmed (or still in IT setup) and the meeting not started. After the start the
    setup is missed and cannot change."""
    transitions.check_version(booking, version)
    if booking.status not in _SETUP_OPEN or transitions.has_started(booking):
        raise transitions.invalid_transition(booking)


def _can_assign(ticket: ITTicket, booking: Booking) -> bool:
    """Before the meeting starts while the setup is not Ready; and, on a confirmed booking, while
    later sessions remain (IT sets up before every session, owner decision, 6 Nov 2026)."""
    if booking.status not in _SETUP_OPEN:
        return False
    if ticket.status != ITStatus.READY and not transitions.has_started(booking):
        return True
    if booking.status != BookingStatus.CONFIRMED:
        return False
    starts = _starts(booking)
    return len(starts) > 1 and starts[-1] > now_local()


def _is_active_it_staff(session: Session, user: User) -> bool:
    """Active and still holding the IT_STAFF role."""
    return user.is_active and RoleCode.IT_STAFF in load_role_codes(session, user.id)


def _active_it_staff(session: Session, user_ids: list[int]) -> list[User]:
    """Every id must be a user (422 `user_ids`) who is active with the IT_STAFF role (409)."""
    users = []
    for user_id in dict.fromkeys(user_ids):
        user = session.get(User, user_id)
        if user is None:
            raise _invalid("user_ids", "User not found.")
        users.append(user)
    for user in users:
        if not _is_active_it_staff(session, user):
            raise AppError(
                ErrorCode.INACTIVE_REFERENCE, 409, NOT_ACTIVE_STAFF, {"user_ids": NOT_ACTIVE_STAFF}
            )
    return users


def assign_staff(
    session: Session,
    current: CurrentUser,
    ticket_id: int,
    user_ids: list[int],
    technician_notes: str | None,
    version: int,
) -> ITTicket:
    """T10 (BR-IT-02). The new list replaces the old one; the booking version goes up by 1.
    Also while a confirmed booking has later sessions to come: IT sets up before every session,
    so staff can still be assigned or changed for them (owner decision, 6 Nov 2026). This does
    not change the booking's status or door pass, and a setup made ready stays Ready."""
    ticket, booking = _load_for_write(session, current, ticket_id)
    transitions.check_version(booking, version)
    if not _can_assign(ticket, booking):
        raise transitions.invalid_transition(booking)
    users = _active_it_staff(session, user_ids)
    province = booking_access.room_province(booking.room)
    if any(booking_access.user_province(user) != province for user in users):
        raise _invalid("user_ids", OTHER_PROVINCE_STAFF)

    ticket.staff = sorted(users, key=lambda user: user.name_en)
    if ticket.status != ITStatus.READY:
        ticket.status = ITStatus.ASSIGNED.value
    ticket.assigned_at = now_utc()
    ticket.technician_notes = technician_notes
    transitions.advance(session, booking, version)
    session.commit()
    return ticket


# --- T11: ready ------------------------------------------------------------------------


def mark_ready(session: Session, current: CurrentUser, ticket_id: int, version: int) -> ITTicket:
    """T11 (BR-IT-03, B-22): needs at least one assigned user who is active and still holds
    IT_STAFF. An assigned IT Staff presses it, or the IT Lead as a backup (owner, 3 Dec 2026); IT
    Staff not on the setup do not see it (404). `ready_by` keeps who pressed it. Marks only the
    setup: the booking is already confirmed (owner, 19 Nov 2026), so its version moves on and its
    status and door pass stay. A booking still in IT setup from before
    that change is confirmed, as it was."""
    ticket, booking = _load_for_write(session, current, ticket_id)
    _check_open(booking, version)
    staff_ready = any(_is_active_it_staff(session, user) for user in ticket.staff)
    if ticket.status != ITStatus.ASSIGNED or not staff_ready:
        raise transitions.invalid_transition(booking, NO_ACTIVE_STAFF)

    ticket.status = ITStatus.READY.value
    ticket.ready_at = now_utc()
    ticket.ready_by = current.id
    if booking.status == BookingStatus.SETUP_IN_PROGRESS:
        transitions.make_confirmed(session, booking, version)
    else:
        transitions.advance(session, booking, version)
    session.commit()
    return ticket
