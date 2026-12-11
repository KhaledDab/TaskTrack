"""Natural-language shift parsing with Gemini: "shift tomorrow 8-16" -> dated time blocks."""

from datetime import UTC, date, datetime, time, timedelta, tzinfo
from functools import lru_cache

from google import genai
from pydantic import BaseModel

from app.ai.gemini import generate, get_client
from app.ai.prompts import PARSE_SHIFTS_SYSTEM, parse_shifts_user_message
from app.config import settings
from app.errors import InvalidInputError
from app.schemas.shift import ShiftDraft


class ParsedShift(BaseModel):
    """One shift as Gemini returns it: local date and wall-clock times, resolved by us."""

    date: str
    start_time: str
    end_time: str
    note: str | None


class ParsedShifts(BaseModel):
    shifts: list[ParsedShift]


class ShiftParser:
    def __init__(self, client: genai.Client, model: str) -> None:
        self.client = client
        self.model = model

    def parse(self, text: str, now: datetime, tz: tzinfo) -> list[ShiftDraft]:
        now_local = now.astimezone(tz).strftime("%Y-%m-%d %H:%M (%A)")
        contents = parse_shifts_user_message(text, now_local)
        parsed = generate(
            self.client, self.model, PARSE_SHIFTS_SYSTEM, contents, ParsedShifts, "shift"
        )
        return to_drafts(parsed, tz)


def _to_draft(parsed: ParsedShift, tz: tzinfo) -> ShiftDraft | None:
    """None when the date or a time is unreadable."""
    try:
        day = date.fromisoformat(parsed.date)
        start = time.fromisoformat(parsed.start_time)
        end = time.fromisoformat(parsed.end_time)
    except ValueError:
        return None
    starts_local = datetime.combine(day, start, tzinfo=tz)
    # An end at or before the start is the next day (22:00-06:00, 16:00-00:00).
    end_day = day + timedelta(days=1) if end <= start else day
    ends_local = datetime.combine(end_day, end, tzinfo=tz)
    return ShiftDraft(
        starts_at=starts_local.astimezone(UTC),
        ends_at=ends_local.astimezone(UTC),
        note=(parsed.note or "").strip() or None,
    )


def to_drafts(parsed: ParsedShifts, tz: tzinfo) -> list[ShiftDraft]:
    """Readable shifts in time order. Raises if the note held none."""
    drafts = [d for d in (_to_draft(p, tz) for p in parsed.shifts) if d is not None]
    if not drafts:
        raise InvalidInputError("No shift found. Try a day and hours, like 'shift tomorrow 8-16'")
    return sorted(drafts, key=lambda d: d.starts_at)


@lru_cache
def get_shift_parser() -> ShiftParser:
    return ShiftParser(get_client(), settings.gemini_model)
