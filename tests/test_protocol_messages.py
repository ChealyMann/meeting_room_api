"""Saved messages for the Protocol's approve notes and reject reasons (owner, 3 Dec 2026, look C):
each Protocol keeps their own, and sees the ones the other Protocols of their own province/city
saved, with who saved them (owner: "scope to the Phnom Penh or province, not all"). Only the person
who saved a message can delete it."""

import pytest
from sqlalchemy import delete, select

from app.constants.roles import RoleCode
from app.models import ReviewMessage, Role, user_roles

URL = "/api/v1/protocol/messages"


@pytest.fixture
def me(make_protocol):
    return make_protocol(province="PHNOM_PENH", name_en="Sok Dara")


@pytest.fixture
def as_me(me, auth_headers):
    return auth_headers(me)


def save(
    client, headers, kind="APPROVE", label="Door pass", text="Show the door pass at the desk."
):
    return client.post(URL, json={"kind": kind, "label": label, "text": text}, headers=headers)


def listed(client, headers):
    response = client.get(URL, headers=headers)
    assert response.status_code == 200, response.json()
    return response.json()


def texts(data):
    return [item["text"] for item in data["items"]]


# --- Save --------------------------------------------------------------------------------


def test_save_returns_the_message_as_mine(client, as_me, me):
    response = save(client, as_me)
    assert response.status_code == 201, response.json()
    body = response.json()
    assert body["kind"] == "APPROVE"
    assert body["label"] == "Door pass"
    assert body["text"] == "Show the door pass at the desk."
    assert body["mine"] is True
    assert body["author"] == {"id": me.id, "name_en": "Sok Dara"}


def test_save_trims_label_and_text(client, as_me):
    body = save(client, as_me, label="  Door pass  ", text="  Show it.  ").json()
    assert (body["label"], body["text"]) == ("Door pass", "Show it.")


@pytest.mark.parametrize(
    ("values", "field"),
    [
        ({"kind": "MAYBE"}, "kind"),
        ({"label": ""}, "label"),
        ({"label": "x" * 61}, "label"),
        ({"text": "   "}, "text"),
        ({"text": "x" * 1001}, "text"),
        ({"text": "<b>Hi</b> there"}, "text"),
    ],
)
def test_save_refuses_bad_values(client, as_me, values, field):
    body = {"kind": "APPROVE", "label": "Door pass", "text": "Show the door pass.", **values}
    response = client.post(URL, json=body, headers=as_me)
    assert response.status_code == 422
    assert field in response.json()["error"]["fields"]


def test_a_reject_message_needs_five_characters_like_a_reason(client, as_me):
    response = save(client, as_me, kind="REJECT", text="No.")
    assert response.status_code == 422
    assert "text" in response.json()["error"]["fields"]
    assert save(client, as_me, kind="REJECT", text="Room needed.").status_code == 201


def test_the_same_text_twice_is_a_duplicate_for_the_same_kind_only(client, as_me):
    assert save(client, as_me, text="Same words.").status_code == 201
    again = save(client, as_me, label="Other name", text="Same words.")
    assert again.status_code == 409
    assert again.json()["error"]["code"] == "DUPLICATE"
    assert "text" in again.json()["error"]["fields"]
    assert save(client, as_me, kind="REJECT", text="Same words.").status_code == 201


def test_a_teammate_may_save_the_same_text(client, as_me, make_protocol, auth_headers):
    mate = auth_headers(make_protocol(province="PHNOM_PENH"))
    assert save(client, as_me, text="Same words.").status_code == 201
    assert save(client, mate, text="Same words.").status_code == 201


def test_at_most_100_messages_each(client, as_me, me, db_session):
    db_session.add_all(
        ReviewMessage(user_id=me.id, kind="APPROVE", label=f"M{n}", text=f"Message {n}")
        for n in range(100)
    )
    db_session.flush()
    response = save(client, as_me, text="One more.")
    assert response.status_code == 422
    assert (
        response.json()["error"]["message"] == "You can keep up to 100 messages. Delete one first."
    )


# --- List --------------------------------------------------------------------------------


def test_list_is_empty_at_first(client, as_me):
    assert listed(client, as_me) == {"items": [], "total": 0}


def test_list_shows_mine_first_then_the_team_newest_first(
    client, as_me, make_protocol, auth_headers
):
    mate = make_protocol(province="PHNOM_PENH", name_en="Chan Sophea")
    as_mate = auth_headers(mate)
    save(client, as_mate, label="Team old", text="Team old.")
    save(client, as_me, label="Mine old", text="Mine old.")
    save(client, as_mate, label="Team new", text="Team new.")
    save(client, as_me, label="Mine new", text="Mine new.")

    data = listed(client, as_me)
    assert texts(data) == ["Mine new.", "Mine old.", "Team new.", "Team old."]
    assert data["total"] == 4
    team = data["items"][2]
    assert team["mine"] is False
    assert team["author"] == {"id": mate.id, "name_en": "Chan Sophea"}


def test_list_leaves_out_other_provinces_and_people_who_are_not_protocols_now(
    client, as_me, make_protocol, auth_headers, db_session
):
    far = make_protocol(province="SIEM_REAP")
    gone = make_protocol(province="PHNOM_PENH")
    demoted = make_protocol(province="PHNOM_PENH")
    for user in (far, gone, demoted):
        assert save(client, auth_headers(user), text=f"From {user.id}.").status_code == 201
    gone.is_active = False
    protocol_role = db_session.scalar(select(Role.id).where(Role.code == RoleCode.PROTOCOL))
    db_session.execute(
        delete(user_roles).where(
            user_roles.c.user_id == demoted.id, user_roles.c.role_id == protocol_role
        )
    )
    db_session.flush()

    assert listed(client, as_me)["items"] == []


# --- Delete ------------------------------------------------------------------------------


def test_delete_my_message(client, as_me):
    message = save(client, as_me).json()
    response = client.delete(f"{URL}/{message['id']}", headers=as_me)
    assert response.status_code == 204
    assert listed(client, as_me)["items"] == []


def test_a_teammates_message_cannot_be_deleted(client, as_me, make_protocol, auth_headers):
    theirs = save(client, auth_headers(make_protocol(province="PHNOM_PENH"))).json()
    assert client.delete(f"{URL}/{theirs['id']}", headers=as_me).status_code == 404
    assert len(listed(client, as_me)["items"]) == 1


def test_delete_a_missing_message(client, as_me):
    assert client.delete(f"{URL}/999999", headers=as_me).status_code == 404


# --- Who may use it ----------------------------------------------------------------------


@pytest.mark.parametrize("role", ["STAFF", "ADMIN", "ROOM_OWNER", "IT_LEAD"])
def test_only_protocols(client, make_user, auth_headers, role):
    headers = auth_headers(make_user(roles=[role]))
    assert client.get(URL, headers=headers).status_code == 403
    assert save(client, headers).status_code == 403
    assert client.delete(f"{URL}/1", headers=headers).status_code == 403
