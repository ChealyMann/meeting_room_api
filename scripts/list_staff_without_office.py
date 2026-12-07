"""List the Staff users who have no office (owner, 7 Dec 2026). Since then a user sees and books
only the rooms of their own office's province, and Staff must have an office (rule R6). A Staff
user with no office sees no rooms: run this before the change goes live, and give each one an
office on the People page. It only reads.

Usage (from the project folder):  python -m scripts.list_staff_without_office
"""

import sys

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.constants.roles import RoleCode
from app.db import SessionLocal
from app.models import Role, User, user_roles


def staff_without_office(session: Session) -> list[User]:
    """Staff users with no division, active or not, by staff id."""
    return list(
        session.scalars(
            select(User)
            .join(user_roles, user_roles.c.user_id == User.id)
            .join(Role, Role.id == user_roles.c.role_id)
            .where(Role.code == RoleCode.STAFF, User.division_id.is_(None))
            .order_by(User.staff_id)
        ).all()
    )


def main() -> int:
    with SessionLocal() as session:
        users = staff_without_office(session)
    for user in users:
        state = "" if user.is_active else "  (turned off)"
        print(f"{user.staff_id}  {user.name_en}  {user.email}{state}")
    print(f"Staff with no office: {len(users)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
