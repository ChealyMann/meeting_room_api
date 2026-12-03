"""review_messages: messages a Protocol saves for approve notes and reject reasons

Revision ID: bd18243cd7f2
Revises: d8d03ca089fb
Create Date: 2026-12-03 14:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import mysql

# revision identifiers, used by Alembic.
revision: str = "bd18243cd7f2"
down_revision: str | Sequence[str] | None = "d8d03ca089fb"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

UINT = mysql.INTEGER(unsigned=True)


def upgrade() -> None:
    op.create_table(
        "review_messages",
        sa.Column("id", UINT, autoincrement=True, nullable=False),
        sa.Column("user_id", UINT, nullable=False),
        sa.Column("kind", sa.String(length=10), nullable=False),
        sa.Column("label", sa.String(length=60), nullable=False),
        sa.Column("text", sa.String(length=1000), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.CheckConstraint(
            "kind IN ('APPROVE', 'REJECT')", name=op.f("ck_review_messages_kind_values")
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            name=op.f("fk_review_messages_user_id_users"),
            ondelete="RESTRICT",
            onupdate="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_review_messages")),
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_0900_ai_ci",
        mysql_engine="InnoDB",
    )
    op.create_index(op.f("ix_review_messages_user_id"), "review_messages", ["user_id"])


def downgrade() -> None:
    op.drop_table("review_messages")
