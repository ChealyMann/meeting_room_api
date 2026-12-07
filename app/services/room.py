"""Rooms. Rules R2 (active floor and room type), R3 (no reactivation on an inactive
floor), R4, R7 (valid owner), R8 (owners edit only their rooms and some fields), R12
(bookable), R13 (opening hours), and the booking guards of spec section 12 (a private room
needs an owner; B-14; no turning off or moving with future bookings, B-21)."""

import re
from datetime import date, time

from sqlalchemy import and_, exists, false, func, not_, or_, select
from sqlalchemy.orm import Session

from app.constants.roles import RoleCode
from app.errors import AppError, ErrorCode
from app.models import (
    BookingSession,
    Building,
    Category,
    Equipment,
    Floor,
    Location,
    Room,
    RoomPhoto,
    User,
    room_equipment,
)
from app.schemas.equipment import EquipmentOut
from app.schemas.refs import BuildingRef, FloorRef, NamedRef, ProvinceRef
from app.schemas.room import OWNER_FIELDS, RoomDetail, RoomListItem
from app.schemas.room_photo import CoverPhoto, PhotoOut
from app.security import CurrentUser, load_role_codes
from app.services.booking_access import room_ids_in_province, room_province, user_province
from app.services.listing import (
    apply_active_filter,
    apply_default_order,
    apply_search,
    paginate,
    parse_ids,
)
from app.services.province import check_province_code
from app.services.records import (
    apply_changes,
    check_parent_active,
    get_or_404,
    get_reference,
    not_found,
    save,
)
from app.services.room_bookings import check_no_future_bookings, pending_owner_count

FLOOR = "Floor"
ROOM_TYPE = "Room type"

# R12: the room, its floor, its building and its office are all active.
_BOOKABLE = and_(
    Room.is_active.is_(True),
    Floor.is_active.is_(True),
    Building.is_active.is_(True),
    Location.is_active.is_(True),
)


def _forbidden(message: str = "You are not allowed.") -> AppError:
    return AppError(ErrorCode.FORBIDDEN, 403, message)


def check_can_manage(current: CurrentUser, room: Room) -> None:
    """R8: the Admin manages every room; a room owner only the rooms they own."""
    if current.has_role(RoleCode.ADMIN):
        return
    if not (current.has_role(RoleCode.ROOM_OWNER) and room.room_owner_id == current.id):
        raise _forbidden()


def visible_rooms(current: CurrentUser):
    """Rooms by province (owner, 7 Dec 2026): a WHERE clause for the rooms the user may see, or
    None for the Admin (every room). Others see the rooms of their own office's province (none
    without an office); a room owner also always sees the rooms they own."""
    if current.has_role(RoleCode.ADMIN):
        return None
    province = user_province(current.user)
    clause = Room.id.in_(room_ids_in_province(province)) if province else false()
    if current.has_role(RoleCode.ROOM_OWNER):
        clause = or_(clause, Room.room_owner_id == current.id)
    return clause


def can_see_room(current: CurrentUser, room: Room) -> bool:
    """The same rule as `visible_rooms`, for one loaded room."""
    if current.has_role(RoleCode.ADMIN):
        return True
    if current.has_role(RoleCode.ROOM_OWNER) and room.room_owner_id == current.id:
        return True
    province = user_province(current.user)
    return province is not None and province == room_province(room)


def get_visible_room(session: Session, current: CurrentUser, room_id: int) -> Room:
    """404 when the room does not exist or is in another province (the same answer)."""
    room = get_or_404(session, Room, room_id)
    if not can_see_room(current, room):
        raise not_found()
    return room


def is_bookable(room: Room) -> bool:
    building = room.floor.building
    return all(
        (room.is_active, room.floor.is_active, building.is_active, building.location.is_active)
    )


# --- Responses -------------------------------------------------------------------------


def _cover_photos(
    session: Session, room_ids: list[int]
) -> tuple[dict[int, RoomPhoto], dict[int, int]]:
    """The photo with the lowest sort_order (then id) of each room, and how many photos each has."""
    covers: dict[int, RoomPhoto] = {}
    counts: dict[int, int] = {}
    photos = session.scalars(
        select(RoomPhoto)
        .where(RoomPhoto.room_id.in_(room_ids))
        .order_by(RoomPhoto.room_id, RoomPhoto.sort_order, RoomPhoto.id)
    )
    for photo in photos:
        covers.setdefault(photo.room_id, photo)
        counts[photo.room_id] = counts.get(photo.room_id, 0) + 1
    return covers, counts


def _list_item_fields(room: Room, cover: RoomPhoto | None, photo_count: int) -> dict:
    building = room.floor.building
    location = building.location
    return {
        "id": room.id,
        "name_en": room.name_en,
        "name_kh": room.name_kh,
        "short_desc": room.short_desc,
        "capacity": room.capacity,
        "size_sqm": room.size_sqm,
        "start_time": room.start_time,
        "end_time": room.end_time,
        "category": NamedRef.model_validate(room.category),
        "floor": FloorRef.model_validate(room.floor),
        "building": BuildingRef.model_validate(building),
        "location": NamedRef.model_validate(location),
        "province": ProvinceRef.from_code(location.province),
        "owner": NamedRef.model_validate(room.owner) if room.owner else None,
        "cover_photo": CoverPhoto.model_validate(cover) if cover else None,
        "photo_count": photo_count,
        "is_active": room.is_active,
        "is_bookable": is_bookable(room),
        "is_private": room.is_private,
    }


def build_room_list_items(session: Session, rooms: list[Room]) -> list[RoomListItem]:
    covers, counts = _cover_photos(session, [room.id for room in rooms])
    return [
        RoomListItem(**_list_item_fields(room, covers.get(room.id), counts.get(room.id, 0)))
        for room in rooms
    ]


def room_photos(session: Session, room_id: int) -> list[RoomPhoto]:
    return list(
        session.scalars(
            select(RoomPhoto)
            .where(RoomPhoto.room_id == room_id)
            .order_by(RoomPhoto.sort_order, RoomPhoto.id)
        )
    )


def room_equipment_items(session: Session, room_id: int) -> list[Equipment]:
    query = (
        select(Equipment)
        .join(room_equipment, room_equipment.c.equipment_id == Equipment.id)
        .where(room_equipment.c.room_id == room_id)
    )
    return list(session.scalars(apply_default_order(query, Equipment)))


def build_room_detail(session: Session, room: Room) -> RoomDetail:
    photos = room_photos(session, room.id)
    return RoomDetail(
        **_list_item_fields(room, photos[0] if photos else None, len(photos)),
        description=room.description,
        photos=[PhotoOut.model_validate(photo) for photo in photos],
        equipment=[
            EquipmentOut.model_validate(item) for item in room_equipment_items(session, room.id)
        ],
        created_at=room.created_at,
        updated_at=room.updated_at,
    )


# --- Reading ---------------------------------------------------------------------------


def list_rooms(
    session: Session,
    current: CurrentUser,
    page: int,
    size: int,
    province: str | None = None,
    location_id: int | None = None,
    building_id: int | None = None,
    floor_id: int | None = None,
    category_id: int | None = None,
    min_capacity: int | None = None,
    equipment_ids: str | None = None,
    owner_id: int | None = None,
    has_owner: bool | None = None,
    is_active: bool | None = None,
    bookable: bool | None = None,
    search: str | None = None,
    is_private: bool | None = None,
    free_dates: str | None = None,
    free_from: str | None = None,
    free_to: str | None = None,
) -> dict:
    """Paged rooms sorted by English name. All filters combine with AND, and only the rooms the
    user may see (`visible_rooms`) are listed."""
    check_province_code(province)
    wanted_equipment = parse_ids(equipment_ids, "equipment_ids")
    free = parse_free_window(free_dates, free_from, free_to)

    query = (
        select(Room)
        .join(Floor, Floor.id == Room.floor_id)
        .join(Building, Building.id == Floor.building_id)
        .join(Location, Location.id == Building.location_id)
    )
    exact = (
        (Location.province, province),
        (Location.id, location_id),
        (Building.id, building_id),
        (Room.floor_id, floor_id),
        (Room.category_id, category_id),
        (Room.room_owner_id, owner_id),
    )
    for column, value in exact:
        if value is not None:
            query = query.where(column == value)
    visible = visible_rooms(current)
    if visible is not None:
        query = query.where(visible)
    if min_capacity is not None:
        query = query.where(Room.capacity >= min_capacity)
    if wanted_equipment:
        # Rooms having every one of the ids.
        having_all = (
            select(room_equipment.c.room_id)
            .where(room_equipment.c.equipment_id.in_(wanted_equipment))
            .group_by(room_equipment.c.room_id)
            .having(func.count() == len(wanted_equipment))
        )
        query = query.where(Room.id.in_(having_all))
    if has_owner is not None:
        owned = Room.room_owner_id.is_not(None)
        query = query.where(owned if has_owner else not_(owned))
    query = apply_active_filter(query, Room, is_active)
    if is_private is not None:
        query = query.where(Room.is_private.is_(is_private))
    if bookable is not None:
        query = query.where(_BOOKABLE if bookable else not_(_BOOKABLE))
    query = apply_search(query, search, [Room.name_en, Room.name_kh, Room.short_desc])
    if free:
        query = _only_free(query, *free)
    return paginate(session, apply_default_order(query, Room), page, size)


# --- Free at a time on some days (Staff "Find a room") ----------------------------------

MAX_FREE_DATES = 20  # as many days as one booking may have (booking_max_sessions)
_HHMM = re.compile(r"([01]\d|2[0-3]):[0-5]\d")


def _bad(field: str, message: str) -> AppError:
    return AppError(ErrorCode.VALIDATION_ERROR, 422, "Invalid request.", {field: message})


def _parse_hhmm(raw: str, field: str) -> time:
    if not _HHMM.fullmatch(raw.strip()):
        raise _bad(field, "Use HH:MM, e.g. 09:00.")
    hours, minutes = raw.strip().split(":")
    return time(int(hours), int(minutes))


def parse_free_window(
    free_dates: str | None, free_from: str | None, free_to: str | None
) -> tuple[list[date], time, time] | None:
    """`free_dates=2026-11-16,2026-11-17&free_from=08:00&free_to=12:00`: all three or none."""
    has_dates = bool(free_dates and free_dates.strip())
    has_times = free_from is not None or free_to is not None
    if not has_dates and not has_times:
        return None
    if not has_dates:
        raise _bad("free_dates", "Give free_dates with free_from and free_to.")
    if free_from is None or free_to is None:
        missing = "free_from" if free_from is None else "free_to"
        raise _bad(missing, "Give free_from and free_to with free_dates.")
    try:
        dates = list(dict.fromkeys(date.fromisoformat(p.strip()) for p in free_dates.split(",")))
    except ValueError:
        message = "Must be a comma-separated list of dates, e.g. 2026-11-16,2026-11-17."
        raise _bad("free_dates", message) from None
    if len(dates) > MAX_FREE_DATES:
        raise _bad("free_dates", f"Give at most {MAX_FREE_DATES} dates.")
    start, end = _parse_hhmm(free_from, "free_from"), _parse_hhmm(free_to, "free_to")
    if end <= start:
        raise _bad("free_to", "Must be after free_from.")
    return dates, start, end


def _only_free(query, dates: list[date], start: time, end: time):
    """Rooms open from `start` to `end`, with no blocking session meeting that time on any of
    `dates` (the clash rule of a booking, BR-SCH-04: back-to-back is fine)."""
    clash = exists().where(
        BookingSession.room_id == Room.id,
        BookingSession.date.in_(dates),
        BookingSession.is_blocking.is_(True),
        BookingSession.start_time < end,
        BookingSession.end_time > start,
    )
    return query.where(Room.start_time <= start, Room.end_time >= end, not_(clash))


def get_door_code(session: Session, room_id: int, current: CurrentUser) -> Room:
    room = get_or_404(session, Room, room_id)
    check_can_manage(current, room)
    return room


# --- Changing --------------------------------------------------------------------------


def _check_hours(start_time: time, end_time: time) -> None:
    """R13: opening time strictly before closing time; rooms do not stay open past midnight."""
    if start_time >= end_time:
        message = "Opening time must be before closing time."
        raise AppError(ErrorCode.VALIDATION_ERROR, 422, "Invalid request.", {"end_time": message})


def _get_owner(session: Session, user_id: int) -> User:
    """R7: an existing user (else 422) who is active and has ROOM_OWNER (else 409)."""
    user = session.get(User, user_id)
    if user is None:
        raise AppError(
            ErrorCode.VALIDATION_ERROR,
            422,
            "Invalid request.",
            {"room_owner_id": "User not found."},
        )
    if not user.is_active or RoleCode.ROOM_OWNER not in load_role_codes(session, user.id):
        message = "This user cannot own rooms."
        raise AppError(ErrorCode.OWNER_INVALID, 409, message, {"room_owner_id": message})
    return user


def _check_has_owner(is_private: bool, owner: User | None) -> None:
    """A private room needs an owner (spec section 12)."""
    if is_private and owner is None:
        message = "A private room needs an owner."
        raise AppError(ErrorCode.OWNER_REQUIRED, 422, message, {"room_owner_id": message})


def _check_no_pending_owner(session: Session, room: Room) -> None:
    """B-14: a private room becomes shared only when nothing waits for its owner."""
    count = pending_owner_count(session, room.id, locking=True)
    if count:
        message = f"Resolve {count} bookings waiting for the room owner first."
        raise AppError(ErrorCode.HAS_PENDING_OWNER_BOOKINGS, 409, message, {"is_private": message})


def create_room(session: Session, data: dict) -> Room:
    _check_hours(data["start_time"], data["end_time"])
    floor = get_reference(session, Floor, data["floor_id"], "floor_id", FLOOR)
    category = get_reference(session, Category, data["category_id"], "category_id", ROOM_TYPE)
    owner = _get_owner(session, data["room_owner_id"]) if data["room_owner_id"] else None
    _check_has_owner(data["is_private"], owner)

    room = Room(**data)
    room.floor, room.category, room.owner = floor, category, owner
    session.add(room)
    save(session)
    return room


def update_room(session: Session, room_id: int, changes: dict, current: CurrentUser) -> Room:
    """PATCH /rooms/{id}. A room owner may change only OWNER_FIELDS of their own rooms (R8);
    anything else is refused before any change. The room is read FOR UPDATE and the
    booking counts are locking reads, so a new booking cannot pass the guards."""
    room = get_or_404(session, Room, room_id, lock=True)
    check_can_manage(current, room)
    if not current.has_role(RoleCode.ADMIN) and set(changes) - OWNER_FIELDS:
        raise _forbidden("Only the Admin can change the floor, owner or status of a room.")

    if "start_time" in changes or "end_time" in changes:
        _check_hours(
            changes.get("start_time", room.start_time), changes.get("end_time", room.end_time)
        )
    floor = room.floor
    moving = "floor_id" in changes and changes["floor_id"] != room.floor_id
    if moving:
        floor = get_reference(session, Floor, changes["floor_id"], "floor_id", FLOOR)
    category = room.category
    if "category_id" in changes and changes["category_id"] != room.category_id:
        category = get_reference(
            session, Category, changes["category_id"], "category_id", ROOM_TYPE
        )
    owner = room.owner
    if "room_owner_id" in changes and changes["room_owner_id"] != room.room_owner_id:
        owner_id = changes["room_owner_id"]
        owner = _get_owner(session, owner_id) if owner_id is not None else None
    if changes.get("is_active") is True and not room.is_active:
        check_parent_active(floor, FLOOR)
    _check_has_owner(changes.get("is_private", room.is_private), owner)
    if changes.get("is_private") is False and room.is_private:
        _check_no_pending_owner(session, room)
    if changes.get("is_active") is False and room.is_active:
        check_no_future_bookings(session, [room.id], "room", "is_active", locking=True)
    if moving:
        check_no_future_bookings(session, [room.id], "room", "floor_id", locking=True)

    apply_changes(room, changes)
    room.floor, room.category, room.owner = floor, category, owner
    save(session)
    return room
