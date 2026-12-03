"""rename the Pitika role and stage to Protocol (owner, 3 Dec 2026)

PITIKA -> PROTOCOL (role code, review stage, rejected by) and PENDING_PITIKA -> PENDING_PROTOCOL
(booking status). The CHECK rules list the allowed values, so each one is dropped, the rows are
changed, and the rule is made again with the new value. The role's names become "Protocol" only
when they still say "Pitika" (an Admin may have renamed them).

Revision ID: d8d03ca089fb
Revises: a7c2e9f4b1d3
Create Date: 2026-12-03 09:00:00.000000

"""

from collections.abc import Sequence

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "d8d03ca089fb"
down_revision: str | Sequence[str] | None = "a7c2e9f4b1d3"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

STATUSES = ["PENDING_OWNER", "SETUP_IN_PROGRESS", "CONFIRMED", "REJECTED", "CANCELLED"]
# (table, column, the old value, the new value, the other allowed values)
CHANGES = [
    ("bookings", "status", "PENDING_PITIKA", "PENDING_PROTOCOL", STATUSES),
    ("booking_reviews", "stage", "PITIKA", "PROTOCOL", ["OWNER"]),
    ("booking_rejections", "rejected_by", "PITIKA", "PROTOCOL", ["OWNER", "SYSTEM"]),
]


def _swap(to_protocol: bool) -> None:
    for table, column, pitika, protocol, others in CHANGES:
        old, new = (pitika, protocol) if to_protocol else (protocol, pitika)
        name = op.f(f"ck_{table}_{column}_values")
        op.drop_constraint(name, table, type_="check")
        op.execute(f"UPDATE {table} SET {column} = '{new}' WHERE {column} = '{old}'")
        listed = ", ".join(f"'{value}'" for value in [new, *others])
        op.create_check_constraint(name, table, f"{column} IN ({listed})")
    old, new = ("PITIKA", "PROTOCOL") if to_protocol else ("PROTOCOL", "PITIKA")
    old_name, new_name = old.title(), new.title()
    op.execute(f"UPDATE roles SET code = '{new}' WHERE code = '{old}'")
    for column in ("name_en", "name_kh"):
        op.execute(
            f"UPDATE roles SET {column} = '{new_name}' "
            f"WHERE code = '{new}' AND {column} = '{old_name}'"
        )


def upgrade() -> None:
    _swap(to_protocol=True)


def downgrade() -> None:
    _swap(to_protocol=False)
