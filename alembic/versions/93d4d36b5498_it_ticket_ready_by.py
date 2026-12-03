"""it_tickets.ready_by: who pressed Ready (an assigned IT Staff, or the IT Lead as a backup)

Revision ID: 93d4d36b5498
Revises: bd18243cd7f2
Create Date: 2026-12-03 16:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import mysql

# revision identifiers, used by Alembic.
revision: str = "93d4d36b5498"
down_revision: str | Sequence[str] | None = "bd18243cd7f2"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("it_tickets", sa.Column("ready_by", mysql.INTEGER(unsigned=True), nullable=True))
    op.create_index(op.f("ix_it_tickets_ready_by"), "it_tickets", ["ready_by"])
    op.create_foreign_key(
        op.f("fk_it_tickets_ready_by_users"),
        "it_tickets",
        "users",
        ["ready_by"],
        ["id"],
        ondelete="RESTRICT",
        onupdate="RESTRICT",
    )


def downgrade() -> None:
    op.drop_constraint(op.f("fk_it_tickets_ready_by_users"), "it_tickets", type_="foreignkey")
    op.drop_index(op.f("ix_it_tickets_ready_by"), table_name="it_tickets")
    op.drop_column("it_tickets", "ready_by")
