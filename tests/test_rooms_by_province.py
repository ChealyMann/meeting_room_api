"""Rooms by province (owner, 7 Dec 2026): only the Admin sees every room. Everyone else sees and
books only the rooms of their own province (from their office); a room owner also always sees
the rooms they own. A room of another province is "not found". Old bookings stay: the booker can
still open and cancel them."""

from datetime import date, time

import pytest

from app.constants.booking import BookingStatus
from tests.booking_helpers import DAY, book, error, fields

ROOMS = "/api/v1/rooms"


@pytest.fixture
def office_in(make_division, make_department, make_location):
    """`office_in("SIEM_REAP")` -> a division (office) in that province."""
    return lambda province: make_division(make_department(make_location(province=province)))


@pytest.fixture
def pp_room(make_bookable_room):
    return make_bookable_room(province="PHNOM_PENH")


@pytest.fixture
def sr_room(make_bookable_room):
    return make_bookable_room(province="SIEM_REAP")


@pytest.fixture
def pp_staff(make_user, office_in):
    return make_user(roles=["STAFF"], division=office_in("PHNOM_PENH"))


def listed(client, headers):
    response = client.get(f"{ROOMS}?size=100", headers=headers)
    assert response.status_code == 200
    return {item["id"] for item in response.json()["items"]}


# --- Seeing rooms ------------------------------------------------------------------------


def test_staff_sees_only_rooms_of_their_province(client, pp_room, sr_room, pp_staff, auth_headers):
    ids = listed(client, auth_headers(pp_staff))
    assert pp_room.id in ids
    assert sr_room.id not in ids


def test_province_filter_cannot_show_another_province(
    client, pp_room, sr_room, pp_staff, auth_headers
):
    response = client.get(f"{ROOMS}?province=SIEM_REAP", headers=auth_headers(pp_staff))
    assert response.json()["items"] == []


def test_admin_sees_every_room(client, pp_room, sr_room, as_admin):
    assert {pp_room.id, sr_room.id} <= listed(client, as_admin)


def test_room_owner_also_sees_their_own_rooms_elsewhere(
    client, make_user, make_bookable_room, pp_room, office_in, auth_headers
):
    owner = make_user(roles=["ROOM_OWNER", "STAFF"], division=office_in("PHNOM_PENH"))
    own_far = make_bookable_room(province="SIEM_REAP", owner=owner)
    other_far = make_bookable_room(province="SIEM_REAP")
    ids = listed(client, auth_headers(owner))
    assert {pp_room.id, own_far.id} <= ids
    assert other_far.id not in ids
    assert client.get(f"{ROOMS}/{own_far.id}", headers=auth_headers(owner)).status_code == 200


@pytest.mark.parametrize("roles", [["PROTOCOL"], ["IT_LEAD"], ["IT_STAFF"]])
def test_other_roles_see_only_their_province(
    client, make_user, office_in, pp_room, sr_room, auth_headers, roles
):
    user = make_user(roles=roles, division=office_in("SIEM_REAP"))
    ids = listed(client, auth_headers(user))
    assert sr_room.id in ids
    assert pp_room.id not in ids


def test_user_with_no_office_sees_no_rooms(client, make_user, pp_room, auth_headers):
    user = make_user(roles=["STAFF"], division_id=None)
    assert listed(client, auth_headers(user)) == set()


@pytest.mark.parametrize("tail", ["", "/photos", "/equipment", "/schedule"])
def test_one_room_of_another_province_is_not_found(
    client, frozen, sr_room, pp_staff, auth_headers, tail
):
    response = client.get(f"{ROOMS}/{sr_room.id}{tail}", headers=auth_headers(pp_staff))
    assert error(response) == (404, "NOT_FOUND")


@pytest.mark.parametrize("tail", ["", "/photos", "/equipment", "/schedule"])
def test_one_room_of_my_province_opens(client, frozen, pp_room, pp_staff, auth_headers, tail):
    assert (
        client.get(f"{ROOMS}/{pp_room.id}{tail}", headers=auth_headers(pp_staff)).status_code == 200
    )


def test_admin_opens_a_room_anywhere(client, frozen, sr_room, as_admin):
    assert client.get(f"{ROOMS}/{sr_room.id}", headers=as_admin).status_code == 200


def test_day_schedule_leaves_out_other_provinces(
    client, frozen, pp_room, sr_room, pp_staff, auth_headers
):
    headers = auth_headers(pp_staff)
    every = client.get(f"/api/v1/room-schedule?date={DAY}", headers=headers).json()["items"]
    ids = {row["room_id"] for row in every}
    assert pp_room.id in ids
    assert sr_room.id not in ids
    asked = f"/api/v1/room-schedule?date={DAY}&room_ids={pp_room.id},{sr_room.id}"
    rows = client.get(asked, headers=headers).json()["items"]
    assert [row["room_id"] for row in rows] == [pp_room.id]


# --- Booking -----------------------------------------------------------------------------


def test_booking_a_room_of_another_province_is_refused(
    client, frozen, sr_room, pp_staff, auth_headers
):
    response = book(client, auth_headers(pp_staff), sr_room.id)
    assert error(response) == (422, "VALIDATION_ERROR")
    assert fields(response) == {"room_id": "Room not found."}


def test_check_says_room_not_found_for_another_province(
    client, frozen, sr_room, pp_staff, auth_headers
):
    body = {
        "room_id": sr_room.id,
        "sessions": [{"date": DAY.isoformat(), "start_time": "09:00", "end_time": "10:00"}],
        "has_catering": False,
        "has_it": False,
    }
    result = client.post("/api/v1/bookings/check", json=body, headers=auth_headers(pp_staff)).json()
    assert result["problem"]["fields"] == {"room_id": "Room not found."}
    assert result["route"] is None


def test_booking_a_room_of_my_province_works(
    client, frozen, make_protocol, pp_room, pp_staff, auth_headers
):
    make_protocol()
    assert book(client, auth_headers(pp_staff), pp_room.id).status_code == 201


def test_old_booking_elsewhere_still_opens_and_cancels(
    client, frozen, make_booking, sr_room, pp_staff, auth_headers
):
    booking = make_booking(
        sr_room,
        pp_staff,
        status=BookingStatus.CONFIRMED,
        sessions=((date(2026, 11, 12), time(9), time(10)),),
    )
    headers = auth_headers(pp_staff)
    assert client.get(f"/api/v1/bookings/{booking.id}", headers=headers).status_code == 200
    cancelled = client.post(
        f"/api/v1/bookings/{booking.id}/cancel", json={"version": booking.version}, headers=headers
    )
    assert cancelled.status_code == 200
    assert cancelled.json()["status"] == "CANCELLED"


# --- Staff need an office (R6) -----------------------------------------------------------


def test_staff_role_needs_an_office(client, make_user, as_admin):
    user = make_user(division_id=None)
    response = client.put(
        f"/api/v1/users/{user.id}/roles", json={"role_codes": ["STAFF"]}, headers=as_admin
    )
    assert error(response) == (409, "DIVISION_REQUIRED")
