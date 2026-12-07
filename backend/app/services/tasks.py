from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import utcnow
from app.errors import InvalidReferenceError, NotFoundError
from app.models import Project, Task
from app.models.enums import Area, TaskStatus
from app.schemas.task import TaskCreate, TaskUpdate

# Fields that may be explicitly cleared by sending null.
NULLABLE_FIELDS = {"notes", "due_at", "project_id"}


def get_task(db: Session, task_id: int) -> Task:
    task = db.get(Task, task_id)
    if task is None:
        raise NotFoundError("Task", task_id)
    return task


def list_tasks(
    db: Session,
    status: TaskStatus | None = None,
    area: Area | None = None,
    project_id: int | None = None,
) -> list[Task]:
    """Tasks with a deadline first (soonest first), then undated tasks (newest first)."""
    query = select(Task).order_by(Task.due_at.is_(None), Task.due_at, Task.created_at.desc())
    if status is not None:
        query = query.where(Task.status == status)
    if area is not None:
        query = query.where(Task.area == area)
    if project_id is not None:
        query = query.where(Task.project_id == project_id)
    return list(db.scalars(query))


def _check_project(db: Session, project_id: int | None) -> None:
    if project_id is not None and db.get(Project, project_id) is None:
        raise InvalidReferenceError(f"Project {project_id} does not exist")


def create_task(db: Session, data: TaskCreate) -> Task:
    _check_project(db, data.project_id)
    task = Task(**data.model_dump())
    db.add(task)
    db.commit()
    return task


def update_task(db: Session, task_id: int, data: TaskUpdate) -> Task:
    task = get_task(db, task_id)
    changes = data.model_dump(exclude_unset=True)
    if "project_id" in changes:
        _check_project(db, changes["project_id"])

    for field, value in changes.items():
        if value is None and field not in NULLABLE_FIELDS:
            continue
        setattr(task, field, value)

    if "status" in changes:
        if task.status == TaskStatus.done and task.completed_at is None:
            task.completed_at = utcnow()
        elif task.status == TaskStatus.todo:
            task.completed_at = None

    db.commit()
    return task


def delete_task(db: Session, task_id: int) -> None:
    db.delete(get_task(db, task_id))
    db.commit()
