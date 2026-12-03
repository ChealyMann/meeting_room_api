"""GET /bookings/{id} and GET /bookings/mine: spec 9.5, 9.6, B-08, B-10."""

from datetime import datetime, time, timedelta

import pytest

from app.constants.booking import BookingRoute, BookingStatus
from tests.booking_helpers import DAY, NOW, URL, book, error, fields

NEXT_DAY = DAY + timedelta(days=1)


@pytest.fixture
def private_booking(make_user, make_protocol, make_bookable_room, make_booking):
    """An R2 booking with IT, in a private Phnom Penh room, waiting for the owner."""

    def build(forwarded=True):
        owner = make_user(roles=["ROOM_OWNER"])
        room = make_bookable_room(private=True, owner=owner)
        booker = make_user(roles=["STAFF"])
        booking = make_booking(
            room,
            booker,
            status=BookingStatus.PENDING_OWNER,
            route=BookingRoute.R2,
            it=True,
            forwarded=forwarded,
        )
        return booking, booker, owner

    return build


@pytest.mark.parametrize("viewer", ["booker", "admin", "owner", "protocol", "it_lead"])
def test_detail_visible_to_allowed_roles(
    client, frozen, private_booking, make_user, make_protocol, auth_headers, viewer
):
    booking, booker, owner = private_booking()
    users = {
        "booker": lambda: booker,
        "admin": lambda: make_user(roles=["ADMIN"]),
        "owner": lambda: owner,
        "protocol": lambda: make_protocol(province="PHNOM_PENH"),
        "it_lead": lambda: make_user(roles=["IT_LEAD"]),
    }
    response = client.get(f"{URL}/{booking.id}", headers=auth_headers(users[viewer]()))
    assert response.status_code == 200
    data = response.json()
    assert (data["id"], data["meeting_title"]) == (booking.id, booking.meeting_title)
    assert data["status"] == "PENDING_OWNER"


@pytest.mark.parametrize("viewer", ["staff", "other_protocol", "it_lead_before_forward"])
def test_detail_404_for_others(
    client, frozen, private_booking, make_user, make_protocol, auth_headers, viewer
):
    booking, _booker, _owner = private_booking(forwarded=viewer != "it_lead_before_forward")
    users = {
        "staff": lambda: make_user(roles=["STAFF"]),
        "other_protocol": lambda: make_protocol(province="SIEM_REAP"),
        "it_lead_before_forward": lambda: make_user(roles=["IT_LEAD"]),
    }
    response = client.get(f"{URL}/{booking.id}", headers=auth_headers(users[viewer]()))
    assert error(response) == (404, "NOT_FOUND")


def test_detail_missing_404(client, frozen, as_admin):
    assert error(client.get(f"{URL}/999999", headers=as_admin)) == (404, "NOT_FOUND")


def test_detail_shape(client, frozen, make_user, make_bookable_room, make_booking, auth_headers):
    booker = make_user(roles=["STAFF"])
    room = make_bookable_room()
    booking = make_booking(
        room,
        booker,
        status=BookingStatus.PENDING_PROTOCOL,
        sessions=((NEXT_DAY, time(9), time(10)), (DAY, time(14), time(15))),
        catering=True,
        meeting_purpose="Plan",
    )
    data = client.get(f"{URL}/{booking.id}", headers=auth_headers(booker)).json()
    assert set(data) == {
        "id", "reference_code", "room", "meeting_title", "meeting_type", "route", "status",
        "display_status", "requester", "first_session", "session_count", "next_session",
        "attendees", "has_catering", "has_it", "created_at", "version", "requester_info",
        "meeting_purpose",
        "private_justification", "participant_emails", "sessions", "last_end", "catering", "it",
        "reviews", "rejection", "confirmed_at", "cancelled_at", "cancel_reason", "cancelled_by",
        "updated_at", "attachments", "attachments_open",
    }  # fmt: skip
    assert data["confirmed_at"] is None
    building = room.floor.building
    location = building.location
    assert data["room"] == {
        "id": room.id,
        "name_en": room.name_en,
        "name_kh": room.name_kh,
        "is_private": False,
        "location": {"id": location.id, "name_en": location.name_en, "name_kh": location.name_kh},
        "province": {"code": "PHNOM_PENH", "name_en": "Phnom Penh", "name_kh": "ភ្នំពេញ"},
        "building": {
            "id": building.id,
            "name_en": building.name_en,
            "name_kh": building.name_kh,
            "short_name": building.short_name,
        },
        "floor": {"id": room.floor.id, "floor_label": room.floor.floor_label},
        "capacity": room.capacity,
        "category": {
            "id": room.category.id,
            "name_en": room.category.name_en,
            "name_kh": room.category.name_kh,
        },
        "owner": None,
        "map_query": location.map_query,
    }
    assert data["first_session"]["date"] == DAY.isoformat()
    assert data["last_end"] == {"date": NEXT_DAY.isoformat(), "time": "10:00"}
    assert data["catering"]["delivery_time"] == "14:00"
    assert data["meeting_purpose"] == "Plan"


def test_detail_room_owner(client, frozen, private_booking, auth_headers):
    """A private room names its owner (name only, no phone), for the panel's Room section."""
    booking, booker, owner = private_booking()
    data = client.get(f"{URL}/{booking.id}", headers=auth_headers(booker)).json()
    assert data["room"]["owner"] == {
        "id": owner.id,
        "name_en": owner.name_en,
        "name_kh": owner.name_kh,
    }


def test_mine_newest_first_and_q(
    client, frozen, make_user, make_bookable_room, make_booking, auth_headers
):
    booker = make_user(roles=["STAFF"])
    room = make_bookable_room()
    first = make_booking(
        room, booker, status=BookingStatus.PENDING_PROTOCOL, meeting_title="Budget"
    )
    second = make_booking(
        room,
        booker,
        status=BookingStatus.CONFIRMED,
        sessions=((NEXT_DAY, time(9), time(10)),),
        meeting_title="Weekly sync",
    )
    make_booking(room, make_user(roles=["STAFF"]), status=BookingStatus.PENDING_PROTOCOL,
                 sessions=((DAY, time(11), time(12)),))  # fmt: skip
    headers = auth_headers(booker)

    response = client.get(f"{URL}/mine", headers=headers)
    assert response.status_code == 200
    data = response.json()
    assert [item["id"] for item in data["items"]] == [second.id, first.id]
    created = [item["created_at"] for item in data["items"]]
    assert created == sorted(created, reverse=True)
    assert (data["page"], data["size"], data["total"]) == (1, 20, 2)

    data = client.get(f"{URL}/mine", params={"q": "budg"}, headers=headers).json()
    assert [item["id"] for item in data["items"]] == [first.id]

    data = client.get(f"{URL}/mine", params={"q": second.reference_code}, headers=headers).json()
    assert [item["id"] for item in data["items"]] == [second.id]


def test_mine_orders_by_created_at(
    client, freeze_now, make_protocol, make_user, make_bookable_room, auth_headers
):
    """`created_at` comes from the app clock, so the newest sent comes first even when
    its id is lower."""
    make_protocol()
    booker = make_user(roles=["STAFF"])
    room = make_bookable_room()
    headers = auth_headers(booker)
    freeze_now(NOW + timedelta(minutes=30))
    later = book(client, headers, room.id).json()
    freeze_now(NOW)
    sessions = [{"date": DAY.isoformat(), "start_time": "11:00", "end_time": "12:00"}]
    earlier = book(client, headers, room.id, sessions=sessions).json()
    assert later["id"] < earlier["id"]
    assert (later["created_at"], later["updated_at"]) == ("2026-11-09T01:30:00Z",) * 2
    assert earlier["created_at"] == "2026-11-09T01:00:00Z"

    items = client.get(f"{URL}/mine", headers=headers).json()["items"]
    assert [item["id"] for item in items] == [later["id"], earlier["id"]]
    assert [item["created_at"] for item in items] == [later["created_at"], earlier["created_at"]]


def test_mine_item_shape(client, frozen, make_user, make_bookable_room, make_booking, auth_headers):
    booker = make_user(roles=["STAFF"])
    booking = make_booking(make_bookable_room(), booker, status=BookingStatus.PENDING_PROTOCOL)
    item = client.get(f"{URL}/mine", headers=auth_headers(booker)).json()["items"][0]
    assert set(item) == {
        "id", "reference_code", "room", "meeting_title", "meeting_type", "route", "status",
        "display_status", "requester", "first_session", "session_count", "attendees",
        "has_catering", "has_it", "created_at", "version", "next_session",
    }  # fmt: skip
    assert item["id"] == booking.id


def test_mine_status_completed(
    client, freeze_now, frozen, make_user, make_bookable_room, make_booking, auth_headers
):
    booker = make_user(roles=["STAFF"])
    room = make_bookable_room()
    ended = make_booking(room, booker, status=BookingStatus.CONFIRMED)  # DAY 09:00-10:00
    later = make_booking(
        room, booker, status=BookingStatus.CONFIRMED, sessions=((NEXT_DAY, time(9), time(10)),)
    )
    pending = make_booking(
        room, booker, status=BookingStatus.PENDING_PROTOCOL, sessions=((DAY, time(11), time(12)),)
    )
    freeze_now(datetime(2026, 11, 10, 10, 0))  # the last end of `ended`
    headers = auth_headers(booker)

    def ids(status):
        response = client.get(f"{URL}/mine", params={"status": status}, headers=headers)
        assert response.status_code == 200
        return [item["id"] for item in response.json()["items"]]

    assert ids("COMPLETED") == [ended.id]
    assert ids("CONFIRMED") == [later.id]
    assert ids("PENDING_PROTOCOL") == [pending.id]
    assert ids("CANCELLED") == []
    detail = client.get(f"{URL}/{ended.id}", headers=headers).json()
    assert (detail["status"], detail["display_status"]) == ("CONFIRMED", "COMPLETED")
    item = client.get(f"{URL}/mine", headers=headers).json()["items"]
    assert {i["id"]: i["display_status"] for i in item}[later.id] == "CONFIRMED"


def test_mine_unknown_status_422(client, frozen, as_staff):
    response = client.get(f"{URL}/mine", params={"status": "DONE"}, headers=as_staff)
    assert error(response) == (422, "VALIDATION_ERROR")
    assert list(fields(response)) == ["status"]


def test_mine_paging(client, frozen, make_user, make_bookable_room, make_booking, auth_headers):
    booker = make_user(roles=["STAFF"])
    room = make_bookable_room()
    for hour in (9, 11, 13):
        make_booking(room, booker, status=BookingStatus.PENDING_PROTOCOL,
                     sessions=((DAY, time(hour), time(hour + 1)),))  # fmt: skip
    data = client.get(f"{URL}/mine", params={"size": 2, "page": 2}, headers=auth_headers(booker))
    assert (len(data.json()["items"]), data.json()["total"]) == (1, 3)


def test_mine_query_count_does_not_grow(
    client, frozen, conn, db_session, make_user, make_bookable_room, make_booking, auth_headers
):
    """The list preloads rooms, sessions, food and IT (booking_load_options): the number of
    SQL statements is the same for 2 or 6 bookings in different offices."""
    from sqlalchemy import event

    booker = make_user(roles=["STAFF"])
    headers = auth_headers(booker)

    def add(n):
        for _ in range(n):
            make_booking(
                make_bookable_room(), booker, status=BookingStatus.PENDING_PROTOCOL, catering=True,
                it=True,
            )  # fmt: skip
        db_session.expire_all()

    def statements():
        seen = []

        def remember(*_args):
            seen.append(1)

        event.listen(conn, "before_cursor_execute", remember)
        try:
            response = client.get(f"{URL}/mine", headers=headers)
        finally:
            event.remove(conn, "before_cursor_execute", remember)
        assert response.status_code == 200
        return len(seen), response.json()["total"]

    add(2)
    few = statements()
    add(4)
    many = statements()
    assert (few[1], many[1]) == (2, 6)
    assert many[0] == few[0]
    assert few[0] <= 15


def test_mine_next_session_is_the_first_one_not_ended(
    client, freeze_now, frozen, make_user, make_bookable_room, make_booking, auth_headers
):
    """The card shows the next session, not the first (owner, 16 Nov 2026): a session counts
    until it ends, and there is none once the last one ended."""
    booker = make_user(roles=["STAFF"])
    booking = make_booking(
        make_bookable_room(),
        booker,
        status=BookingStatus.CONFIRMED,
        sessions=((NEXT_DAY, time(9), time(10)), (DAY, time(9), time(10))),
    )
    headers = auth_headers(booker)

    def next_session():
        items = client.get(f"{URL}/mine", headers=headers).json()["items"]
        found = next(i for i in items if i["id"] == booking.id)["next_session"]
        return found and (found["date"], found["start_time"])

    day, next_day = DAY.isoformat(), NEXT_DAY.isoformat()
    assert next_session() == (day, "09:00")
    freeze_now(datetime.combine(DAY, time(9, 30)))  # under way: still this one
    assert next_session() == (day, "09:00")
    freeze_now(datetime.combine(DAY, time(10)))  # ended: the next day's
    assert next_session() == (next_day, "09:00")
    freeze_now(datetime.combine(NEXT_DAY, time(10)))  # all ended
    assert next_session() is None
