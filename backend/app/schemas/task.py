from typing import Annotated

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field

from app.models.enums import Area, Priority, TaskStatus
from app.models.task import DEFAULT_ESTIMATED_MINUTES
from app.schemas.common import UTCDatetime

MIN_ESTIMATED_MINUTES = 1
MAX_ESTIMATED_MINUTES = 24 * 60

# How long a task should take; the planner uses it to fit tasks into free time.
EstimatedMinutes = Annotated[int, Field(ge=MIN_ESTIMATED_MINUTES, le=MAX_ESTIMATED_MINUTES)]


class TaskCreate(BaseModel):
    title: str = Field(min_length=1, max_length=300)
    notes: str | None = None
    area: Area
    priority: Priority = Priority.medium
    due_at: UTCDatetime | None = None
    estimated_minutes: EstimatedMinutes = DEFAULT_ESTIMATED_MINUTES
    project_id: int | None = None


class TaskUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=300)
    notes: str | None = None
    area: Area | None = None
    priority: Priority | None = None
    status: TaskStatus | None = None
    due_at: UTCDatetime | None = None
    estimated_minutes: EstimatedMinutes | None = None
    project_id: int | None = None


class TaskOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    notes: str | None
    area: Area
    priority: Priority
    status: TaskStatus
    due_at: AwareDatetime | None
    estimated_minutes: int
    project_id: int | None
    created_at: AwareDatetime
    completed_at: AwareDatetime | None


class ParseRequest(BaseModel):
    text: str = Field(min_length=1, max_length=1000)


class TaskDraft(BaseModel):
    """A parsed, unsaved task. The app shows it for confirmation, then POSTs it to /tasks."""

    title: str
    area: Area
    priority: Priority
    due_at: AwareDatetime | None
    estimated_minutes: EstimatedMinutes
    project_id: int | None
