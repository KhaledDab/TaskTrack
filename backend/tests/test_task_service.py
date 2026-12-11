from datetime import UTC, datetime

import pytest

from app.errors import InvalidReferenceError, NotFoundError
from app.models.enums import Area, Priority, TaskStatus
from app.schemas.project import ProjectCreate
from app.schemas.task import TaskCreate, TaskUpdate
from app.services import projects, tasks


def make_task(db, title="Task", area=Area.study, **kwargs):
    return tasks.create_task(db, TaskCreate(title=title, area=area, **kwargs))


def test_create_task_with_project(db):
    project = projects.create_project(db, ProjectCreate(name="Thesis", area=Area.study))
    task = make_task(db, project_id=project.id, priority=Priority.high)
    assert task.id is not None
    assert task.project_id == project.id
    assert task.priority == Priority.high


def test_create_task_with_missing_project_fails(db):
    with pytest.raises(InvalidReferenceError):
        make_task(db, project_id=999)


def test_list_orders_dated_tasks_first_soonest_first(db):
    make_task(db, title="undated")
    make_task(db, title="later", due_at=datetime(2026, 12, 20, tzinfo=UTC))
    make_task(db, title="sooner", due_at=datetime(2026, 12, 10, tzinfo=UTC))
    assert [t.title for t in tasks.list_tasks(db)] == ["sooner", "later", "undated"]


def test_list_filters(db):
    project = projects.create_project(db, ProjectCreate(name="App", area=Area.projects))
    make_task(db, title="study", area=Area.study)
    make_task(db, title="work", area=Area.work)
    make_task(db, title="app", area=Area.projects, project_id=project.id)
    done = make_task(db, title="done", area=Area.work)
    tasks.update_task(db, done.id, TaskUpdate(status=TaskStatus.done))

    assert {t.title for t in tasks.list_tasks(db, area=Area.work)} == {"work", "done"}
    assert {t.title for t in tasks.list_tasks(db, status=TaskStatus.todo)} == {
        "study",
        "work",
        "app",
    }
    assert [t.title for t in tasks.list_tasks(db, project_id=project.id)] == ["app"]


def test_completing_and_reopening_sets_completed_at(db):
    task = make_task(db)
    tasks.update_task(db, task.id, TaskUpdate(status=TaskStatus.done))
    assert task.completed_at is not None

    tasks.update_task(db, task.id, TaskUpdate(status=TaskStatus.todo))
    assert task.completed_at is None


def test_update_can_clear_due_date_but_ignores_null_title(db):
    task = make_task(db, title="Keep me", due_at=datetime(2026, 12, 10, tzinfo=UTC))
    tasks.update_task(db, task.id, TaskUpdate.model_validate({"due_at": None, "title": None}))
    assert task.due_at is None
    assert task.title == "Keep me"


def test_estimated_minutes_default_update_and_null_is_ignored(db):
    task = make_task(db)
    assert task.estimated_minutes == 30

    tasks.update_task(db, task.id, TaskUpdate(estimated_minutes=75))
    assert task.estimated_minutes == 75

    tasks.update_task(db, task.id, TaskUpdate.model_validate({"estimated_minutes": None}))
    assert task.estimated_minutes == 75


def test_update_with_missing_project_fails(db):
    task = make_task(db)
    with pytest.raises(InvalidReferenceError):
        tasks.update_task(db, task.id, TaskUpdate(project_id=42))


def test_get_update_delete_missing_task(db):
    with pytest.raises(NotFoundError):
        tasks.get_task(db, 1)
    with pytest.raises(NotFoundError):
        tasks.update_task(db, 1, TaskUpdate(title="x"))
    with pytest.raises(NotFoundError):
        tasks.delete_task(db, 1)


def test_delete_task(db):
    task = make_task(db)
    tasks.delete_task(db, task.id)
    assert tasks.list_tasks(db) == []
