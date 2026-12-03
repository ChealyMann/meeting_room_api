"""A Protocol's saved messages for approve notes and reject reasons (owner, 3 Dec 2026)."""

from app.constants.booking import ReviewMessageKind
from app.schemas.booking import PersonRef
from app.schemas.common import BookingText, RequestModel, ResponseModel


class ReviewMessageCreate(RequestModel):
    """`kind`: APPROVE (a note) or REJECT (a reason: at least 5 characters, like a reason).
    `label` is the short name shown in the list; `text` is what goes into the note."""

    kind: ReviewMessageKind
    label: BookingText(60)
    text: BookingText(1000)


class ReviewMessageOut(ResponseModel):
    """`mine`: saved by me, so I may delete it. Otherwise another Protocol of my province/city
    saved it (`author`)."""

    id: int
    kind: ReviewMessageKind
    label: str
    text: str
    mine: bool
    author: PersonRef
