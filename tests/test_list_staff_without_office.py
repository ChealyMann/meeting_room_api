"""The one-off list of Staff users with no office (rooms by province, owner 7 Dec 2026)."""

from scripts.list_staff_without_office import staff_without_office


def test_lists_only_staff_with_no_office(db_session, make_user):
    no_office = make_user(roles=["STAFF"], division_id=None)
    turned_off = make_user(roles=["STAFF"], division_id=None, is_active=False)
    make_user(roles=["STAFF"])  # has an office
    make_user(roles=["ADMIN"])  # no office, not Staff
    make_user(division_id=None)  # no roles

    assert {user.id for user in staff_without_office(db_session)} == {no_office.id, turned_off.id}
