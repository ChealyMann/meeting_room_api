from fastapi import APIRouter

from app.routers.common import DbSession, IdPath
from app.schemas.common import ItemList
from app.schemas.review_message import ReviewMessageCreate, ReviewMessageOut
from app.security import ProtocolUser
from app.services import review_message as message_service

router = APIRouter(prefix="/protocol/messages", tags=["Protocol"])


@router.get("", response_model=ItemList[ReviewMessageOut], summary="List saved messages")
def list_messages(current: ProtocolUser, session: DbSession) -> ItemList[ReviewMessageOut]:
    """Mine first, then the ones the other Protocols of my province/city saved (`mine: false`,
    read only), each newest first. Not paged."""
    items = message_service.list_messages(session, current)
    return ItemList[ReviewMessageOut](items=items, total=len(items))


@router.post("", response_model=ReviewMessageOut, status_code=201, summary="Save a message")
def create_message(
    body: ReviewMessageCreate, current: ProtocolUser, session: DbSession
) -> ReviewMessageOut:
    """409 DUPLICATE when I already saved the same text for the same kind. 422 when I have 100."""
    return ReviewMessageOut(**message_service.create_message(session, current, body.model_dump()))


@router.delete("/{message_id}", status_code=204, summary="Delete my saved message")
def delete_message(message_id: IdPath, current: ProtocolUser, session: DbSession) -> None:
    """Only my own; another Protocol's message is 404."""
    message_service.delete_message(session, current, message_id)
