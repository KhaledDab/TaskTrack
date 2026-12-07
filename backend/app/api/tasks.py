from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.ai.task_parser import TaskParser, get_task_parser
from app.api.deps import get_now
from app.config import settings
from app.db import get_db
from app.models.enums import Area, TaskStatus
from app.schemas.task import ParseRequest, TaskCreate, TaskDraft, TaskOut, TaskUpdate
from app.services import projects, tasks

router = APIRouter(prefix="/tasks", tags=["tasks"])
DB = Annotated[Session, Depends(get_db)]


@router.get("", response_model=list[TaskOut])
def list_tasks(
    db: DB,
    status: TaskStatus | None = None,
    area: Area | None = None,
    project_id: int | None = None,
):
    return tasks.list_tasks(db, status=status, area=area, project_id=project_id)


@router.post("/parse", response_model=TaskDraft)
def parse_task(
    data: ParseRequest,
    db: DB,
    parser: Annotated[TaskParser, Depends(get_task_parser)],
    now: Annotated[datetime, Depends(get_now)],
) -> TaskDraft:
    """Turns free text into an unsaved draft. The app confirms it, then POSTs it to /tasks."""
    return parser.parse(data.text, now, settings.tz, projects.list_projects(db))


@router.post("", response_model=TaskOut, status_code=status.HTTP_201_CREATED)
def create_task(data: TaskCreate, db: DB):
    return tasks.create_task(db, data)


@router.get("/{task_id}", response_model=TaskOut)
def get_task(task_id: int, db: DB):
    return tasks.get_task(db, task_id)


@router.patch("/{task_id}", response_model=TaskOut)
def update_task(task_id: int, data: TaskUpdate, db: DB):
    return tasks.update_task(db, task_id, data)


@router.delete("/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_task(task_id: int, db: DB) -> None:
    tasks.delete_task(db, task_id)
