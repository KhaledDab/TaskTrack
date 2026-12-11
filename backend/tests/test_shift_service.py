from datetime import UTC, datetime, timedelta
from zoneinfo import ZoneInfo

import pytest

from app.ai.shift_parser import ParsedShifts, to_drafts
from app.errors import InvalidInputError, NotFoundError
from app.schemas.shift import ShiftCreate, ShiftUpdate
from app.services import shifts

DAY = datetime(2026, 12, 8, tzinfo=UTC)


def make_shift(db, start_hour=6, hours=8, note=None):
    starts_at = DAY + timedelta(hours=start_hour)
    return shifts.create_shift(
        db, ShiftCreate(starts_at=starts_at, ends_at=starts_at + timedelta(hours=hours), note=note)
    )


def test_create_trims_note_and_empty_note_becomes_none(db):
    assert make_shift(db, note="  Café  ").note == "Café"
    assert make_shift(db, note="   ").note is None


@pytest.mark.parametrize("hours", [0, -2, 26])
def test_create_rejects_bad_times(db, hours):
    with pytest.raises(InvalidInputError):
        make_shift(db, hours=hours)


def test_a_24_hour_shift_is_allowed(db):
    assert make_shift(db, hours=24).ends_at == DAY + timedelta(hours=30)


def test_a_full_day_shift_saves_on_the_night_the_clocks_go_back(db):
    # Jerusalem leaves summer time on 2027-10-31: 09:00 to 09:00 next day is 25 real hours.
    parsed = ParsedShifts.model_validate(
        {
            "shifts": [
                {"date": "2027-10-30", "start_time": "09:00", "end_time": "09:00", "note": None}
            ]
        }
    )
    [draft] = to_drafts(parsed, ZoneInfo("Asia/Jerusalem"))
    assert draft.ends_at - draft.starts_at == timedelta(hours=25)
    shift = shifts.create_shift(db, ShiftCreate(**draft.model_dump()))
    assert shift.id is not None


def test_list_is_time_ordered_and_filters_by_overlap(db):
    late = make_shift(db, start_hour=40)  # Dec 9, 16:00 UTC
    early = make_shift(db, start_hour=6)  # Dec 8, 06:00-14:00 UTC
    assert [s.id for s in shifts.list_shifts(db)] == [early.id, late.id]

    # A shift still in progress at `start` is included; one ending exactly then is not.
    assert shifts.list_shifts(db, start=DAY + timedelta(hours=13)) == [early, late]
    assert shifts.list_shifts(db, start=DAY + timedelta(hours=14)) == [late]
    assert shifts.list_shifts(db, end=DAY + timedelta(hours=40)) == [early]


def test_update_checks_times_against_the_stored_values(db):
    shift = make_shift(db, start_hour=6, hours=8)
    with pytest.raises(InvalidInputError):
        shifts.update_shift(db, shift.id, ShiftUpdate(starts_at=DAY + timedelta(hours=15)))

    later_end = DAY + timedelta(hours=16)
    shifts.update_shift(db, shift.id, ShiftUpdate(ends_at=later_end))
    assert shift.ends_at == later_end


def test_update_note_and_null_times_are_ignored(db):
    shift = make_shift(db, note="Bar")
    original_start = shift.starts_at
    shifts.update_shift(db, shift.id, ShiftUpdate.model_validate({"starts_at": None}))
    assert shift.starts_at == original_start
    assert shift.note == "Bar"

    shifts.update_shift(db, shift.id, ShiftUpdate.model_validate({"note": None}))
    assert shift.note is None


def test_missing_shift(db):
    with pytest.raises(NotFoundError):
        shifts.get_shift(db, 1)
    with pytest.raises(NotFoundError):
        shifts.update_shift(db, 1, ShiftUpdate(note="x"))
    with pytest.raises(NotFoundError):
        shifts.delete_shift(db, 1)


def test_delete(db):
    shift = make_shift(db)
    shifts.delete_shift(db, shift.id)
    assert shifts.list_shifts(db) == []
