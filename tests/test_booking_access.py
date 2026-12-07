"""Who can see a booking and its door pass (spec 8.1)."""

from types import SimpleNamespace

import pytest

from app.constants.booking import MASKED_TITLE, BookingRoute, BookingStatus
from app.errors import AppError, ErrorCode
from app.services import booking_access as access
from app.services import clock
from tests.booking_helpers import current_for


@pytest.fixture
def world(make_bookable_room, make_user, make_protocol, make_booking, db_session):
    """A private room in Phnom Penh with a CONFIRMED booking that has an IT ticket."""
    owner = make_user(roles=["ROOM_OWNER"])
    room = make_bookable_room(private=True, owner=owner)
    booker = make_user(roles=["STAFF"])
    helper = make_user(roles=["IT_STAFF"])
    booking = make_booking(
        room,
        booker,
        status=BookingStatus.CONFIRMED,
        it=True,
        assigned_staff=[helper],
        meeting_title="Budget talk",
    )
    return SimpleNamespace(
        room=room,
        owner=owner,
        booker=booker,
        booking=booking,
        helper=helper,
        other_helper=make_user(roles=["IT_STAFF"]),
        protocol=make_protocol(province="PHNOM_PENH"),
        far_protocol=make_protocol(province="SIEM_REAP"),
        admin=make_user(roles=["ADMIN"]),
        stranger=make_user(roles=["STAFF"], division_id=None),
        lead=make_user(roles=["IT_LEAD"]),
        current=lambda user: current_for(db_session, user),
    )


def test_booker_can_view(world, db_session):
    assert access.can_view(db_session, world.current(world.booker), world.booking)


def test_admin_can_view(world, db_session):
    assert access.can_view(db_session, world.current(world.admin), world.booking)


def test_room_owner_can_view(world, db_session):
    assert access.can_view(db_session, world.current(world.owner), world.booking)


def test_another_owner_cannot_view(world, make_user, db_session):
    other = make_user(roles=["ROOM_OWNER"])
    assert not access.can_view(db_session, world.current(other), world.booking)


def test_protocol_of_same_province_can_view(world, db_session):
    assert access.can_view(db_session, world.current(world.protocol), world.booking)


def test_protocol_of_other_province_cannot_view(world, db_session):
    assert not access.can_view(db_session, world.current(world.far_protocol), world.booking)


def test_protocol_without_division_cannot_view(world, make_user, db_session):
    nobody = make_user(roles=["PROTOCOL"])
    assert not access.can_view(db_session, world.current(nobody), world.booking)


def test_stranger_cannot_view(world, db_session):
    assert not access.can_view(db_session, world.current(world.stranger), world.booking)


def test_it_lead_before_and_after_forward(world, db_session):
    current = world.current(world.lead)
    assert not access.can_view(db_session, current, world.booking)
    world.booking.it_ticket.forwarded_at = clock.now_utc()
    db_session.flush()
    assert access.can_view(db_session, current, world.booking)


def test_it_lead_of_another_province_cannot_view(
    world, make_user, make_division, make_department, make_location, db_session
):
    # Owner, 17 Nov 2026: an IT Lead works only in their own province (BR-IT-08), also when
    # they open one booking (or its files) by its id.
    world.booking.it_ticket.forwarded_at = clock.now_utc()
    db_session.flush()
    far = make_division(make_department(make_location(province="SIEM_REAP")))
    far_lead = make_user(roles=["IT_LEAD"], division=far)
    assert not access.can_view(db_session, world.current(far_lead), world.booking)


def test_it_lead_without_office_cannot_view(world, make_user, db_session):
    world.booking.it_ticket.forwarded_at = clock.now_utc()
    db_session.flush()
    nowhere = make_user(roles=["IT_LEAD"], division_id=None)
    assert not access.can_view(db_session, world.current(nowhere), world.booking)


def test_it_lead_cannot_view_a_booking_without_it(world, make_booking, db_session):
    plain = make_booking(world.room, world.booker, status=BookingStatus.CONFIRMED)
    assert not access.can_view(db_session, world.current(world.lead), plain)


def test_it_staff_assigned_can_view(world, db_session):
    assert access.can_view(db_session, world.current(world.helper), world.booking)


def test_it_staff_not_assigned_cannot_view(world, db_session):
    assert not access.can_view(db_session, world.current(world.other_helper), world.booking)


def test_province_helpers(world):
    assert access.room_province(world.room) == "PHNOM_PENH"
    assert access.protocol_province(world.current(world.far_protocol)) == "SIEM_REAP"
    assert access.protocol_province(world.current(world.stranger)) is None


# --- Door pass -------------------------------------------------------------------------


@pytest.mark.parametrize("who", ["booker", "admin", "owner", "protocol"])
def test_door_pass_viewers(world, who):
    assert access.is_door_pass_viewer(world.current(getattr(world, who)), world.booking)


@pytest.mark.parametrize("who", ["far_protocol", "lead", "helper", "stranger"])
def test_not_door_pass_viewers(world, who):
    assert not access.is_door_pass_viewer(world.current(getattr(world, who)), world.booking)


# --- Loading and masking ---------------------------------------------------------------


def test_load_visible_booking(world, db_session):
    loaded = access.load_visible_booking(db_session, world.current(world.booker), world.booking.id)
    assert loaded.id == world.booking.id


def test_load_visible_booking_hides_what_you_cannot_see(world, db_session):
    with pytest.raises(AppError) as caught:
        access.load_visible_booking(db_session, world.current(world.stranger), world.booking.id)
    assert (caught.value.status, caught.value.code) == (404, ErrorCode.NOT_FOUND)


def test_load_visible_booking_missing(world, db_session):
    with pytest.raises(AppError) as caught:
        access.load_visible_booking(db_session, world.current(world.admin), 999_999)
    assert caught.value.status == 404


def test_private_title_masked_for_others(world, db_session):
    title = access.visible_title(db_session, world.current(world.stranger), world.booking)
    assert title == MASKED_TITLE


@pytest.mark.parametrize("who", ["booker", "owner", "admin", "protocol"])
def test_private_title_shown_to_those_who_can_view(world, who, db_session):
    current = world.current(getattr(world, who))
    assert access.visible_title(db_session, current, world.booking) == "Budget talk"


def test_shared_room_title_never_masked(make_bookable_room, make_user, make_booking, db_session):
    booking = make_booking(
        make_bookable_room(), make_user(), status=BookingStatus.CONFIRMED, meeting_title="Open"
    )
    stranger = current_for(db_session, make_user(roles=["STAFF"]))
    assert access.visible_title(db_session, stranger, booking) == "Open"


@pytest.mark.parametrize(
    ("private", "route", "expected"),
    [
        (True, BookingRoute.R1, True),
        (True, BookingRoute.R2, True),
        (False, BookingRoute.R1, False),
        (False, BookingRoute.R2, True),
        (False, BookingRoute.R3, True),
        (False, BookingRoute.R4, True),
    ],
)
def test_is_private_booking(
    make_bookable_room, make_user, make_booking, db_session, private, route, expected
):
    """B-30: a booking made in a private room stays private after the room turns shared."""
    owner = make_user(roles=["ROOM_OWNER"])
    room = make_bookable_room(private=private, owner=owner)
    booking = make_booking(room, make_user(), status=BookingStatus.CONFIRMED, route=route)
    assert access.is_private_booking(booking) is expected


def test_old_private_booking_masked_after_room_turns_shared(world, db_session):
    world.room.is_private = False
    db_session.flush()
    title = access.visible_title(db_session, world.current(world.stranger), world.booking)
    assert title == MASKED_TITLE
    assert access.visible_title(db_session, world.current(world.booker), world.booking) == (
        "Budget talk"
    )
