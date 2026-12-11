from collections.abc import Iterator

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

import app.models  # noqa: F401  (registers models on Base.metadata)
from app.db import Base


@pytest.fixture
def db() -> Iterator[Session]:
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    session_factory = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
    with session_factory() as session:
        yield session
    engine.dispose()


@pytest.fixture
def fake_models():
    from tests.fakes import FakeModels, parsed

    return FakeModels(output=parsed())


@pytest.fixture
def fake_shift_models():
    from tests.fakes import FakeModels, shifts

    return FakeModels(output=shifts())


@pytest.fixture
def client(db, fake_models, fake_shift_models):
    from datetime import UTC, datetime

    from fastapi.testclient import TestClient

    from app.ai.shift_parser import ShiftParser, get_shift_parser
    from app.ai.task_parser import TaskParser, get_task_parser
    from app.api.deps import get_api_token, get_now
    from app.db import get_db
    from app.main import app
    from tests.fakes import fake_client

    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_task_parser] = lambda: TaskParser(
        fake_client(fake_models), "test-model"
    )
    app.dependency_overrides[get_shift_parser] = lambda: ShiftParser(
        fake_client(fake_shift_models), "test-model"
    )
    # Auth off by default so a local API_TOKEN in .env never leaks into tests.
    app.dependency_overrides[get_api_token] = lambda: None
    app.dependency_overrides[get_now] = lambda: datetime(2026, 12, 7, 19, 30, tzinfo=UTC)
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
