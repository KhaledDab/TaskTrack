from pydantic import AwareDatetime, BaseModel, ConfigDict, Field

from app.models.enums import Area


class ProjectCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    area: Area


class ProjectUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    area: Area | None = None
    archived: bool | None = None


class ProjectOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    area: Area
    archived: bool
    created_at: AwareDatetime
    open_task_count: int = 0
