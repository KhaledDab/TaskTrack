from datetime import datetime, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.errors import InvalidInputError, NotFoundError
from app.models import Shift
from app.schemas.shift import ShiftCreate, ShiftUpdate

# 24 hours of wall-clock time, which is 25 real hours on the night the clocks go back.
MAX_SHIFT_LENGTH = timedelta(hours=25)


def get_shift(db: Session, shift_id: int) -> Shift:
    shift = db.get(Shift, shift_id)
    if shift is None:
        raise NotFoundError("Shift", shift_id)
    return shift


def list_shifts(
    db: Session, start: datetime | None = None, end: datetime | None = None
) -> list[Shift]:
    """Shifts overlapping [start, end), earliest first. A shift in progress at `start` counts."""
    query = select(Shift).order_by(Shift.starts_at)
    if start is not None:
        query = query.where(Shift.ends_at > start)
    if end is not None:
        query = query.where(Shift.starts_at < end)
    return list(db.scalars(query))


def _check_times(starts_at: datetime, ends_at: datetime) -> None:
    if ends_at <= starts_at:
        raise InvalidInputError("A shift must end after it starts")
    if ends_at - starts_at > MAX_SHIFT_LENGTH:
        raise InvalidInputError("A shift can be at most 24 hours long")


def _clean_note(note: str | None) -> str | None:
    return (note or "").strip() or None


def create_shift(db: Session, data: ShiftCreate) -> Shift:
    _check_times(data.starts_at, data.ends_at)
    shift = Shift(starts_at=data.starts_at, ends_at=data.ends_at, note=_clean_note(data.note))
    db.add(shift)
    db.commit()
    return shift


def update_shift(db: Session, shift_id: int, data: ShiftUpdate) -> Shift:
    """Times sent as null are ignored; a null note clears it."""
    shift = get_shift(db, shift_id)
    changes = data.model_dump(exclude_unset=True)
    starts_at = changes.get("starts_at") or shift.starts_at
    ends_at = changes.get("ends_at") or shift.ends_at
    _check_times(starts_at, ends_at)

    shift.starts_at = starts_at
    shift.ends_at = ends_at
    if "note" in changes:
        shift.note = _clean_note(changes["note"])
    db.commit()
    return shift


def delete_shift(db: Session, shift_id: int) -> None:
    db.delete(get_shift(db, shift_id))
    db.commit()
