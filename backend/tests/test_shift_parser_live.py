"""Calls the real Gemini API. Run with: uv run pytest -m live"""

from datetime import UTC, datetime
from zoneinfo import ZoneInfo

import pytest

from app.ai.shift_parser import get_shift_parser
from app.config import settings

pytestmark = [
    pytest.mark.live,
    pytest.mark.skipif(not settings.gemini_api_key, reason="GEMINI_API_KEY not set"),
]

TZ = ZoneInfo("Asia/Jerusalem")
NOW = datetime(2026, 12, 7, 19, 30, tzinfo=UTC)  # Monday 21:30 in Jerusalem


def local(draft_time: datetime) -> str:
    return draft_time.astimezone(TZ).strftime("%Y-%m-%d %H:%M")


@pytest.mark.parametrize(
    "text",
    [
        "shift tomorrow 8-16",
        "משמרת מחר 8-16",
        "شفت بكرة من 8 لـ 16",
        "عندي משמרת بكرة 8-16",
    ],
    ids=["english", "hebrew", "arabic", "mixed"],
)
def test_live_single_shift(text):
    [draft] = get_shift_parser().parse(text, NOW, TZ)
    assert local(draft.starts_at) == "2026-12-08 08:00"
    assert local(draft.ends_at) == "2026-12-08 16:00"


def test_live_several_shifts_and_overnight():
    drafts = get_shift_parser().parse(
        "shifts at the bar on Wednesday 18-23 and Thursday night 22-06", NOW, TZ
    )
    assert [(local(d.starts_at), local(d.ends_at)) for d in drafts] == [
        ("2026-12-09 18:00", "2026-12-09 23:00"),
        ("2026-12-10 22:00", "2026-12-11 06:00"),
    ]
