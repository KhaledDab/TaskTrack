from pydantic import AwareDatetime, BaseModel, ConfigDict, Field

from app.models.enums import Area, Priority, TaskStatus
from app.schemas.common import UTCDatetime


class TaskCreate(BaseModel):
    title: str = Field(min_length=1, max_length=300)
    notes: str | None = None
    area: Area
    priority: Priority = Priority.medium
    due_at: UTCDatetime | None = None
    project_id: int | None = None


class TaskUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=300)
    notes: str | None = None
    area: Area | None = None
    priority: Priority | None = None
    status: TaskStatus | None = None
    due_at: UTCDatetime | None = None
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
    project_id: int | None
