from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.ai.shift_parser import ShiftParser, get_shift_parser
from app.api.deps import get_now
from app.config import settings
from app.db import get_db
from app.schemas.common import UTCDatetime
from app.schemas.shift import ShiftCreate, ShiftDraft, ShiftOut, ShiftParseRequest, ShiftUpdate
from app.services import shifts

router = APIRouter(prefix="/shifts", tags=["shifts"])
DB = Annotated[Session, Depends(get_db)]


@router.get("", response_model=list[ShiftOut])
def list_shifts(db: DB, start: UTCDatetime | None = None, end: UTCDatetime | None = None):
    """Shifts overlapping [start, end), earliest first."""
    return shifts.list_shifts(db, start=start, end=end)


@router.post("/parse", response_model=list[ShiftDraft])
def parse_shifts(
    data: ShiftParseRequest,
    parser: Annotated[ShiftParser, Depends(get_shift_parser)],
    now: Annotated[datetime, Depends(get_now)],
) -> list[ShiftDraft]:
    """Turns free text into unsaved shifts. The app POSTs each one to /shifts."""
    return parser.parse(data.text, now, settings.tz)


@router.post("", response_model=ShiftOut, status_code=status.HTTP_201_CREATED)
def create_shift(data: ShiftCreate, db: DB):
    return shifts.create_shift(db, data)


@router.get("/{shift_id}", response_model=ShiftOut)
def get_shift(shift_id: int, db: DB):
    return shifts.get_shift(db, shift_id)


@router.patch("/{shift_id}", response_model=ShiftOut)
def update_shift(shift_id: int, data: ShiftUpdate, db: DB):
    return shifts.update_shift(db, shift_id, data)


@router.delete("/{shift_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_shift(shift_id: int, db: DB) -> None:
    shifts.delete_shift(db, shift_id)
