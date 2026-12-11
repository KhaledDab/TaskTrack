from datetime import UTC, datetime
from zoneinfo import ZoneInfo

import pytest
from google.genai import types

from app.ai.shift_parser import ParsedShifts, ShiftParser
from app.errors import AIRefusedError, AIUnavailableError, InvalidInputError
from tests.fakes import FakeModels, fake_client, shift, shifts

TZ = ZoneInfo("Asia/Jerusalem")
# Monday 2026-12-07 19:30 UTC = 21:30 in Jerusalem (UTC+2 in winter)
NOW = datetime(2026, 12, 7, 19, 30, tzinfo=UTC)


def run(output, text="shift tomorrow 8-16", now=NOW):
    models = FakeModels(output=output)
    drafts = ShiftParser(fake_client(models), "test-model").parse(text, now, TZ)
    return drafts, models


def test_request_uses_the_shift_schema_prompt_and_local_time():
    _, models = run(shifts(shift()), text="משמרת מחר 8-16")
    config = models.last_config
    assert config.response_schema is ParsedShifts
    assert "Arabic, Hebrew, English" in config.system_instruction
    assert "2026-12-07 21:30 (Monday)" in models.last_contents
    assert "<note>\nמשמרת מחר 8-16\n</note>" in models.last_contents


@pytest.mark.parametrize(
    "text, note",
    [
        ("shift at the café tomorrow 8-16", "café"),
        ("משמרת בבר מחר 8-16", "בר"),
        ("شفت بالمطعم بكرة 8-16", "المطعم"),
        ("شفت ב-café بكرة 8-16", "café"),
    ],
    ids=["english", "hebrew", "arabic", "mixed"],
)
def test_multilingual_notes_are_kept(text, note):
    drafts, models = run(shifts(shift(note=f" {note} ")), text=text)
    assert f"<note>\n{text}\n</note>" in models.last_contents
    assert drafts[0].note == note


def test_winter_times_convert_from_jerusalem_to_utc():
    [draft], _ = run(shifts(shift(date="2026-12-08", start_time="08:00", end_time="16:00")))
    assert draft.starts_at == datetime(2026, 12, 8, 6, 0, tzinfo=UTC)
    assert draft.ends_at == datetime(2026, 12, 8, 14, 0, tzinfo=UTC)


def test_summer_time_offset_is_respected():
    [draft], _ = run(shifts(shift(date="2027-07-01", start_time="08:00", end_time="16:00")))
    assert draft.starts_at == datetime(2027, 7, 1, 5, 0, tzinfo=UTC)


@pytest.mark.parametrize(
    "start, end, ends_at",
    [
        ("22:00", "06:00", datetime(2026, 12, 9, 4, 0, tzinfo=UTC)),
        ("16:00", "00:00", datetime(2026, 12, 8, 22, 0, tzinfo=UTC)),
        ("09:00", "09:00", datetime(2026, 12, 9, 7, 0, tzinfo=UTC)),
    ],
    ids=["overnight", "until-midnight", "full-day"],
)
def test_end_at_or_before_start_is_the_next_day(start, end, ends_at):
    [draft], _ = run(shifts(shift(start_time=start, end_time=end)))
    assert draft.ends_at == ends_at


def test_several_shifts_come_back_in_time_order_and_unreadable_ones_are_dropped():
    drafts, _ = run(
        shifts(
            shift(date="2026-12-10"),
            shift(date="2026-12-08", note="Bar"),
            shift(date="someday"),
            shift(date="2026-12-09", start_time="morning"),
        )
    )
    assert [d.starts_at.date().isoformat() for d in drafts] == ["2026-12-08", "2026-12-10"]
    assert drafts[0].note == "Bar"
    assert drafts[1].note is None


@pytest.mark.parametrize("output", [shifts(), shifts(shift(end_time="late"))])
def test_no_readable_shift_raises(output):
    with pytest.raises(InvalidInputError, match="No shift found"):
        run(output)


def test_gemini_errors_are_shared_with_the_task_parser():
    parser = ShiftParser(fake_client(FakeModels(raw_text='{"shifts": [{"date": 1}]}')), "m")
    with pytest.raises(AIUnavailableError, match="invalid shift data"):
        parser.parse("x", NOW, TZ)

    blocked = FakeModels(output=shifts(), finish_reason=types.FinishReason.SAFETY)
    with pytest.raises(AIRefusedError):
        ShiftParser(fake_client(blocked), "m").parse("x", NOW, TZ)
