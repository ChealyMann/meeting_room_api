import os
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parent.parent

TEST_DATABASE_URL = os.environ.get(
    "TEST_DATABASE_URL",
    "mysql+pymysql://app:app@localhost:3307/rooms_test?charset=utf8mb4",
)
TEST_JWT_SECRET = "test-secret-" + "x" * 52

# Set before any app module is imported, so module-level settings point at the test database.
os.environ["DATABASE_URL"] = TEST_DATABASE_URL
os.environ.setdefault("JWT_SECRET", TEST_JWT_SECRET)


@pytest.fixture(scope="session", autouse=True)
def fast_password_hashing():
    """Argon2 is slow on purpose. Tests use cheap (still Argon2id) settings so the suite
    stays fast; the app itself always uses the library defaults."""
    from argon2 import PasswordHasher

    import app.security as security

    original = security._hasher
    security._hasher = PasswordHasher(time_cost=1, memory_cost=1024, parallelism=1)
    security._dummy_hash.cache_clear()
    yield
    security._hasher = original
    security._dummy_hash.cache_clear()


def alembic_config(url: str = TEST_DATABASE_URL) -> Config:
    config = Config(str(ROOT / "alembic.ini"))
    config.set_main_option("script_location", str(ROOT / "alembic"))
    config.set_main_option("sqlalchemy.url", url.replace("%", "%%"))
    return config


@pytest.fixture(scope="session")
def migrated_engine():
    """The test database, migrated to the latest schema once per test run.

    Every test's changes are rolled back, so the tables stay empty between runs and only
    new migrations need applying. (test_migrations.py tests the full down and up.)
    """
    from app.db import create_db_engine

    command.upgrade(alembic_config(), "head")
    engine = create_db_engine(TEST_DATABASE_URL)
    yield engine
    engine.dispose()


@pytest.fixture
def conn(migrated_engine):
    """A connection whose changes are rolled back after the test."""
    with migrated_engine.connect() as connection:
        transaction = connection.begin()
        yield connection
        transaction.rollback()


@pytest.fixture
def db_session(conn):
    """An ORM session inside the test's transaction. `commit()` only releases a savepoint."""
    from sqlalchemy.orm import Session

    with Session(bind=conn, join_transaction_mode="create_savepoint") as session:
        yield session


def _factory_fixture(name: str):
    """A fixture that returns `tests.factories.<name>` bound to the test's session."""

    @pytest.fixture(name=name)
    def fixture(db_session):
        from tests import factories

        factory = getattr(factories, name)
        return lambda *args, **kwargs: factory(db_session, *args, **kwargs)

    fixture.__doc__ = f"`{name}(...)` from tests/factories.py, saved in the test's session."
    return fixture


# make_user(roles=["ADMIN"]), make_room(), make_location(province="SIEM_REAP"), ...
make_location = _factory_fixture("make_location")
make_building = _factory_fixture("make_building")
make_floor = _factory_fixture("make_floor")
make_category = _factory_fixture("make_category")
make_room = _factory_fixture("make_room")
make_equipment = _factory_fixture("make_equipment")
make_catering_package = _factory_fixture("make_catering_package")
make_it_service = _factory_fixture("make_it_service")
make_holiday = _factory_fixture("make_holiday")
make_department = _factory_fixture("make_department")
make_division = _factory_fixture("make_division")
make_position = _factory_fixture("make_position")
make_user = _factory_fixture("make_user")
make_protocol = _factory_fixture("make_protocol")
make_bookable_room = _factory_fixture("make_bookable_room")
make_booking = _factory_fixture("make_booking")


@pytest.fixture
def auth_headers(settings):
    """`auth_headers(user)` -> an Authorization header with a fresh access token."""
    from app.security import create_access_token

    return lambda user: {"Authorization": f"Bearer {create_access_token(user, settings)}"}


@pytest.fixture
def as_admin(make_user, auth_headers):
    """Headers of a fresh, active Admin."""
    return auth_headers(make_user(roles=["ADMIN"]))


@pytest.fixture
def as_staff(make_user, auth_headers):
    """Headers of a fresh, active Staff user (reads only)."""
    return auth_headers(make_user(roles=["STAFF"]))


@pytest.fixture
def settings(tmp_path):
    from app.config import Settings

    return Settings(
        _env_file=None,
        database_url=TEST_DATABASE_URL,
        jwt_secret=TEST_JWT_SECRET,
        upload_dir=tmp_path / "uploads",
        signature_dir=tmp_path / "signatures",
        avatar_dir=tmp_path / "avatars",
        attachment_dir=tmp_path / "attachments",
        cors_origins="https://rooms.company.com",
        expiry_job_enabled=False,
    )


@pytest.fixture
def freeze_now(monkeypatch):
    """`freeze_now(datetime(2026, 11, 9, 8, 0))` sets the local time (UTC+7) the app sees."""
    from datetime import UTC

    from app.services import clock

    def freeze(local):
        monkeypatch.setattr(
            clock, "_source", lambda: (local - clock.LOCAL_OFFSET).replace(tzinfo=UTC)
        )

    return freeze


@pytest.fixture
def frozen(freeze_now):
    """Time frozen at tests.booking_helpers.NOW: a Monday, 08:00 local."""
    from tests.booking_helpers import NOW

    freeze_now(NOW)


@pytest.fixture
def app(settings):
    from app.main import create_app

    return create_app(settings)


@pytest.fixture
def client(app, db_session):
    """Calls the API with requests that share the test's session, so data is rolled back."""
    from app.db import get_db

    app.dependency_overrides[get_db] = lambda: db_session
    with TestClient(app, raise_server_exceptions=False) as test_client:
        yield test_client
    app.dependency_overrides.clear()


# --- Request slip: an office with its heads, and a booker in it -----------------------


@pytest.fixture
def org(make_department, make_division, make_user, db_session):
    """An office (division) in a department, each with a head; a Director of Cabinet."""
    dept_head = make_user(name_kh="ចាន់ សុភក្ត្រ", title="Mr.", user_signature="users/1/dept.png")
    office_head = make_user(name_kh="ហេង សុខលីណា", title="Ms.", user_signature="users/2/office.png")
    director = make_user(name_kh="ពេជ្រ វិសាល", title="Mr.", user_signature="users/3/dir.png")
    department = make_department(name_kh="នាយកដ្ឋានប្រព័ន្ធទូទាត់", head_user_id=dept_head.id)
    division = make_division(
        department=department, name_kh="ការិយាល័យគោលនយោបាយ", head_user_id=office_head.id
    )
    from app.services.slip_settings import get_slip_settings

    get_slip_settings(db_session).director_user_id = director.id
    db_session.flush()
    return {
        "department": department,
        "division": division,
        "dept_head": dept_head,
        "office_head": office_head,
        "director": director,
    }


@pytest.fixture
def maker(make_user, org):
    return make_user(
        name_kh="សុខ ដារ៉ា",
        title="Mr.",
        division=org["division"],
        user_signature="users/9/me.png",
    )
