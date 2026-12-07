from datetime import UTC, datetime, timedelta, timezone

import pytest
from sqlalchemy import select
from sqlalchemy.exc import StatementError

from app.models import Project, Task
from app.models.enums import Area, Priority, TaskStatus


def test_task_defaults(db):
    task = Task(title="Read chapter 3", area=Area.study)
    db.add(task)
    db.commit()

    loaded = db.scalars(select(Task)).one()
    assert loaded.status == TaskStatus.todo
    assert loaded.priority == Priority.medium
    assert loaded.due_at is None
    assert loaded.created_at.tzinfo == UTC


def test_due_at_is_stored_as_utc_and_returned_aware(db):
    jerusalem_evening = datetime(2026, 12, 10, 20, 0, tzinfo=timezone(timedelta(hours=2)))
    db.add(Task(title="Shift", area=Area.work, due_at=jerusalem_evening))
    db.commit()
    db.expire_all()

    loaded = db.scalars(select(Task)).one()
    assert loaded.due_at == datetime(2026, 12, 10, 18, 0, tzinfo=UTC)
    assert loaded.due_at.tzinfo == UTC


def test_naive_datetime_is_rejected(db):
    db.add(Task(title="Bad", area=Area.personal, due_at=datetime(2026, 12, 10, 18, 0)))
    with pytest.raises(StatementError):
        db.commit()


def test_task_links_to_project_and_unicode_title_round_trips(db):
    project = Project(name="مشروع التخرج", area=Area.projects)
    db.add(project)
    db.add(Task(title="לסיים את הפרק", area=Area.projects, project=project))
    db.commit()
    db.expire_all()

    loaded = db.scalars(select(Project)).one()
    assert loaded.name == "مشروع التخرج"
    assert [t.title for t in loaded.tasks] == ["לסיים את הפרק"]
    assert loaded.archived is False


def test_ensure_sqlite_dir_creates_missing_folder(tmp_path):
    from app.db import ensure_sqlite_dir

    target = tmp_path / "nested" / "data"
    ensure_sqlite_dir(f"sqlite:///{target / 'lifeos.db'}")
    assert target.is_dir()
    ensure_sqlite_dir("sqlite://")  # in-memory: nothing to create
    ensure_sqlite_dir("postgresql://user@host/db")  # not SQLite: ignored
