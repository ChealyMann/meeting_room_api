"""A room's blocking sessions for a date range (spec 9.2)."""

from datetime import date, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.config import Settings
from app.constants.booking import MASKED_TITLE
from app.errors import AppError, ErrorCode
from app.models import Booking, BookingSession, Room
from app.schemas.room_schedule import RoomDaySchedule, ScheduleItem
from app.security import CurrentUser
from app.services import booking_access
from app.services.clock import now_local
from app.services.room import get_visible_room, visible_rooms

DEFAULT_DAYS = 7


def _invalid_to(message: str) -> AppError:
    return AppError(ErrorCode.VALIDATION_ERROR, 422, "Invalid request.", {"to": message})


def _range(date_from: date | None, date_to: date | None, settings: Settings) -> tuple[date, date]:
    """`from` defaults to today and `to` to 6 days later; both days count."""
    first = date_from or now_local().date()
    last = date_to or first + timedelta(days=DEFAULT_DAYS - 1)
    if last < first:
        raise _invalid_to("Must not be before from.")
    if (last - first).days + 1 > settings.schedule_max_days:
        raise _invalid_to(f"At most {settings.schedule_max_days} days.")
    return first, last


def _item(session: Session, current: CurrentUser, row: BookingSession, booking: Booking):
    """Spec 8.1: `masked` is decided once; the title and the hidden fields follow from it.
    `can_open` tells the page whether a tap may open the booking (Staff see others' bookings on
    Room availability but may open only their own, owner 21 Dec 2026)."""
    can_open = booking_access.can_view(session, current, booking)
    masked = booking_access.is_private_booking(booking) and not can_open
    return ScheduleItem(
        date=row.date,
        start_time=row.start_time,
        end_time=row.end_time,
        booking_id=None if masked else booking.id,
        reference_code=None if masked else booking.reference_code,
        title=MASKED_TITLE if masked else booking.meeting_title,
        requester_name=None if masked else booking.requester_info.get("name_en"),
        status=booking.status,
        is_masked=masked,
        can_open=can_open,
        is_mine=booking.requester_id == current.id,
    )


def get_schedule(
    session: Session,
    current: CurrentUser,
    room_id: int,
    date_from: date | None,
    date_to: date | None,
    settings: Settings,
) -> list[ScheduleItem]:
    get_visible_room(session, current, room_id)
    first, last = _range(date_from, date_to, settings)
    rows = session.execute(
        select(BookingSession, Booking)
        .join(Booking, Booking.id == BookingSession.booking_id)
        .where(
            BookingSession.room_id == room_id,
            BookingSession.is_blocking.is_(True),
            BookingSession.date >= first,
            BookingSession.date <= last,
        )
        .options(selectinload(Booking.it_ticket))
        .order_by(
            BookingSession.date,
            BookingSession.start_time,
            BookingSession.end_time,
            BookingSession.id,
        )
    ).all()
    return [_item(session, current, row, booking) for row, booking in rows]


MAX_DAY_ROOMS = 200


def get_day_schedule(
    session: Session, current: CurrentUser, day: date | None, room_ids: list[int] | None
) -> list[RoomDaySchedule]:
    """Every room's blocking sessions on one day, in one query (Staff room cards). Without
    `room_ids`, every active room. Only rooms the user may see (`visible_rooms`): another
    province's room is left out, also when asked for. Masking is the same as `get_schedule`."""
    if room_ids is not None and len(room_ids) > MAX_DAY_ROOMS:
        raise AppError(
            ErrorCode.VALIDATION_ERROR,
            422,
            "Invalid request.",
            {"room_ids": f"At most {MAX_DAY_ROOMS} rooms."},
        )
    the_day = day or now_local().date()
    room_query = select(Room.id).order_by(Room.id)
    room_query = (
        room_query.where(Room.id.in_(room_ids))
        if room_ids is not None
        else room_query.where(Room.is_active.is_(True))
    )
    visible = visible_rooms(current)
    if visible is not None:
        room_query = room_query.where(visible)
    ids = list(session.scalars(room_query))
    rows = session.execute(
        select(BookingSession, Booking)
        .join(Booking, Booking.id == BookingSession.booking_id)
        .where(
            BookingSession.room_id.in_(ids),
            BookingSession.is_blocking.is_(True),
            BookingSession.date == the_day,
        )
        .options(selectinload(Booking.it_ticket))
        .order_by(BookingSession.start_time, BookingSession.end_time, BookingSession.id)
    ).all()
    by_room: dict[int, list[ScheduleItem]] = {room_id: [] for room_id in ids}
    for row, booking in rows:
        by_room[row.room_id].append(_item(session, current, row, booking))
    return [RoomDaySchedule(room_id=room_id, items=items) for room_id, items in by_room.items()]
