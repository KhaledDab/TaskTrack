from pydantic import AwareDatetime, BaseModel, ConfigDict, Field

from app.schemas.common import UTCDatetime


class ShiftCreate(BaseModel):
    starts_at: UTCDatetime
    ends_at: UTCDatetime
    note: str | None = Field(default=None, max_length=200)


class ShiftUpdate(BaseModel):
    starts_at: UTCDatetime | None = None
    ends_at: UTCDatetime | None = None
    note: str | None = Field(default=None, max_length=200)


class ShiftOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    starts_at: AwareDatetime
    ends_at: AwareDatetime
    note: str | None
    created_at: AwareDatetime


class ShiftParseRequest(BaseModel):
    text: str = Field(min_length=1, max_length=1000)


class ShiftDraft(BaseModel):
    """A parsed, unsaved shift. The app POSTs it to /shifts."""

    starts_at: AwareDatetime
    ends_at: AwareDatetime
    note: str | None
