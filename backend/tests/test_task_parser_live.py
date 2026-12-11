"""Calls the real Gemini API. Run with: uv run pytest -m live"""

from datetime import UTC, datetime
from zoneinfo import ZoneInfo

import pytest

from app.ai.task_parser import get_task_parser
from app.config import settings
from app.models.enums import Area
from tests.fakes import FakeProject

pytestmark = [
    pytest.mark.live,
    pytest.mark.skipif(not settings.gemini_api_key, reason="GEMINI_API_KEY not set"),
]

TZ = ZoneInfo("Asia/Jerusalem")
NOW = datetime(2026, 12, 7, 19, 30, tzinfo=UTC)  # Monday 21:30 in Jerusalem
FRIDAY = "2026-12-11"
PROJECTS = [FakeProject(id=7, name="Life OS", area=Area.projects)]


@pytest.mark.parametrize(
    "text, area, due_local_date, project_id",
    [
        ("submit the OS assignment by Friday 14:00", Area.study, FRIDAY, None),
        ("לסיים את העבודה באלגוריתמים עד יום שישי", Area.study, FRIDAY, None),
        ("تحضير درس خصوصي في الرياضيات لطالبي يوم الجمعة", Area.tutoring, FRIDAY, None),
        ("لازم أصلّح ה-login bug في Life OS", Area.projects, None, 7),
    ],
    ids=["english", "hebrew", "arabic", "mixed"],
)
def test_live_parse(text, area, due_local_date, project_id):
    draft = get_task_parser().parse(text, NOW, TZ, PROJECTS)
    assert draft.title
    assert draft.area == area
    assert draft.project_id == project_id
    if due_local_date is None:
        assert draft.due_at is None
    else:
        assert draft.due_at is not None
        assert draft.due_at.astimezone(TZ).date().isoformat() == due_local_date
    assert 1 <= draft.estimated_minutes <= 24 * 60


@pytest.mark.parametrize(
    "text",
    [
        "study for the calculus exam for 2 hours tomorrow",
        "ללמוד למבחן באינפי שעתיים מחר",
        "أدرس لامتحان التفاضل ساعتين بكرة",
        "لازم أدرس ל-Infi שעתיים بكرة",
    ],
    ids=["english", "hebrew", "arabic", "mixed"],
)
def test_live_parse_uses_the_stated_duration(text):
    draft = get_task_parser().parse(text, NOW, TZ, PROJECTS)
    assert draft.estimated_minutes == 120
