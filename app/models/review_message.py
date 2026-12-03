from sqlalchemy import ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column

from app.constants.booking import ReviewMessageKind
from app.models.base import MYSQL_TABLE, Base, IdMixin, TimestampMixin, UnsignedInt, enum_check


class ReviewMessage(IdMixin, TimestampMixin, Base):
    """A message a Protocol saved to put into an approve note or a reject reason with one click
    (owner, 3 Dec 2026). The other Protocols of the same province/city see it too, read only."""

    __tablename__ = "review_messages"
    __table_args__ = (enum_check("kind", ReviewMessageKind), MYSQL_TABLE)

    user_id: Mapped[int] = mapped_column(
        UnsignedInt,
        ForeignKey("users.id", ondelete="RESTRICT", onupdate="RESTRICT"),
        index=True,
    )
    kind: Mapped[str] = mapped_column(String(10))
    label: Mapped[str] = mapped_column(String(60))
    text: Mapped[str] = mapped_column(String(1000))
