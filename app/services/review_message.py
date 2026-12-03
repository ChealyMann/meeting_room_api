"""A Protocol's saved messages (owner, 3 Dec 2026, look C): their own, plus read-only ones from
the other Protocols of their own province/city, like the shared queue (owner, 3 Dec 2026: "scope to
the Phnom Penh or province, not all")."""

from sqlalchemy import exists, select
from sqlalchemy.orm import Session

from app.constants.booking import ReviewMessageKind
from app.constants.roles import RoleCode
from app.errors import AppError, ErrorCode
from app.models import Department, Division, Location, ReviewMessage, Role, User, user_roles
from app.security import CurrentUser
from app.services import booking_access
from app.services.records import not_found, save

MAX_MESSAGES = 100
REASON_MIN = 5  # a reject reason's shortest length (RejectBody)


def _is_protocol(user_id):
    return exists().where(
        user_roles.c.user_id == user_id,
        user_roles.c.role_id == Role.id,
        Role.code == RoleCode.PROTOCOL,
    )


def list_messages(session: Session, current: CurrentUser) -> list[dict]:
    """Mine first, then the team's, each newest first. The team: active users who are a Protocol
    now and work in my province/city. Without a province, only mine."""
    mine = session.scalars(
        select(ReviewMessage)
        .where(ReviewMessage.user_id == current.id)
        .order_by(ReviewMessage.created_at.desc(), ReviewMessage.id.desc())
    ).all()
    rows = [_out(m, current.user, mine=True) for m in mine]

    province = booking_access.protocol_province(current)
    if province is None:
        return rows
    team = session.execute(
        select(ReviewMessage, User)
        .join(User, User.id == ReviewMessage.user_id)
        .join(Division, Division.id == User.division_id)
        .join(Department, Department.id == Division.department_id)
        .join(Location, Location.id == Department.location_id)
        .where(
            ReviewMessage.user_id != current.id,
            User.is_active.is_(True),
            _is_protocol(User.id),
            Location.province == province,
        )
        .order_by(ReviewMessage.created_at.desc(), ReviewMessage.id.desc())
    ).all()
    return rows + [_out(m, author, mine=False) for m, author in team]


def create_message(session: Session, current: CurrentUser, data: dict) -> dict:
    kind, text = data["kind"], data["text"]
    if kind == ReviewMessageKind.REJECT and len(text) < REASON_MIN:
        raise AppError(
            ErrorCode.VALIDATION_ERROR, 422, "Invalid request.",
            {"text": f"A reason needs at least {REASON_MIN} characters."},
        )  # fmt: skip
    mine = select(ReviewMessage.id).where(ReviewMessage.user_id == current.id)
    if len(session.scalars(mine).all()) >= MAX_MESSAGES:
        raise AppError(
            ErrorCode.VALIDATION_ERROR, 422,
            f"You can keep up to {MAX_MESSAGES} messages. Delete one first.",
        )  # fmt: skip
    same = mine.where(ReviewMessage.kind == kind, ReviewMessage.text == text)
    if session.scalar(same) is not None:
        raise AppError(
            ErrorCode.DUPLICATE, 409, "You already saved this message.",
            {"text": "You already saved this message."},
        )  # fmt: skip
    message = ReviewMessage(user_id=current.id, kind=kind, label=data["label"], text=text)
    session.add(message)
    save(session)
    return _out(message, current.user, mine=True)


def delete_message(session: Session, current: CurrentUser, message_id: int) -> None:
    """Only my own: a teammate's message is 404, as if it were not there."""
    message = session.get(ReviewMessage, message_id)
    if message is None or message.user_id != current.id:
        raise not_found()
    session.delete(message)
    save(session)


def _out(message: ReviewMessage, author: User, mine: bool) -> dict:
    return {
        "id": message.id,
        "kind": message.kind,
        "label": message.label,
        "text": message.text,
        "mine": mine,
        "author": {"id": author.id, "name_en": author.name_en},
    }
