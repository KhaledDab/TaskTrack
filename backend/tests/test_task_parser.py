from datetime import UTC, datetime
from zoneinfo import ZoneInfo

import httpx2
import pytest
from google.genai import errors, types

from app.ai.task_parser import ParsedTask, TaskParser
from app.errors import AIRefusedError, AIUnavailableError
from app.models.enums import Area, Priority
from tests.fakes import FakeModels, FakeProject, fake_client, parsed

TZ = ZoneInfo("Asia/Jerusalem")
# Monday 2026-12-07 19:30 UTC = 21:30 in Jerusalem (UTC+2 in winter)
NOW = datetime(2026, 12, 7, 19, 30, tzinfo=UTC)
PROJECTS = [
    FakeProject(id=1, name="Graduation Project", area=Area.projects),
    FakeProject(id=2, name="مشروع التطبيق", area=Area.projects),
]


def run(output, text="note", projects=PROJECTS, now=NOW):
    messages = FakeModels(output=output)
    draft = TaskParser(fake_client(messages), "test-model").parse(text, now, TZ, projects)
    return draft, messages


def test_request_uses_model_json_schema_system_prompt_and_low_thinking():
    _, messages = run(parsed())
    config = messages.last_config
    assert messages.calls[0]["model"] == "test-model"
    assert config.response_mime_type == "application/json"
    assert config.response_schema is ParsedTask
    assert "Arabic, Hebrew, English" in config.system_instruction
    assert config.thinking_config.thinking_level == types.ThinkingLevel.LOW


def test_prompt_includes_local_time_and_project_names():
    _, messages = run(parsed(), text="finish slides")
    msg = messages.last_contents
    assert "2026-12-07 21:30 (Monday)" in msg
    assert "- Graduation Project" in msg
    assert "- مشروع التطبيق" in msg
    assert "<note>\nfinish slides\n</note>" in msg


def test_prompt_without_projects():
    _, messages = run(parsed(), projects=[])
    assert "(none)" in messages.last_contents


@pytest.mark.parametrize(
    "text, title",
    [
        ("submit OS assignment by Friday 14:00", "Submit OS assignment"),
        ("לסיים את העבודה באלגוריתמים עד יום שישי", "לסיים את העבודה באלגוריתמים"),
        ("تحضير درس الرياضيات ليوم الجمعة", "تحضير درس الرياضيات"),
        ("لازم أخلص ה-assignment ב-Linear Algebra", "أخلص ה-assignment ב-Linear Algebra"),
    ],
    ids=["english", "hebrew", "arabic", "mixed"],
)
def test_multilingual_text_is_sent_unchanged_and_title_kept(text, title):
    draft, messages = run(parsed(title=f"  {title} "), text=text)
    assert f"<note>\n{text}\n</note>" in messages.last_contents
    assert draft.title == title


def test_date_and_time_converted_from_jerusalem_to_utc():
    draft, _ = run(parsed(due_date="2026-12-11", due_time="14:00"))
    assert draft.due_at == datetime(2026, 12, 11, 12, 0, tzinfo=UTC)


def test_summer_time_offset_is_respected():
    draft, _ = run(parsed(due_date="2027-07-01", due_time="09:30"))
    assert draft.due_at == datetime(2027, 7, 1, 6, 30, tzinfo=UTC)


def test_date_without_time_is_end_of_local_day():
    draft, _ = run(parsed(due_date="2026-12-11"))
    assert draft.due_at == datetime(2026, 12, 11, 21, 59, tzinfo=UTC)


def test_no_date_means_no_deadline():
    draft, _ = run(parsed(due_time="10:00"))
    assert draft.due_at is None


def test_invalid_date_is_dropped_and_invalid_time_falls_back():
    assert run(parsed(due_date="next friday"))[0].due_at is None
    draft, _ = run(parsed(due_date="2026-12-11", due_time="afternoon"))
    assert draft.due_at == datetime(2026, 12, 11, 21, 59, tzinfo=UTC)


def test_estimated_minutes_from_gemini():
    assert run(parsed(estimated_minutes=120))[0].estimated_minutes == 120


def test_missing_estimate_defaults_to_30_minutes():
    assert run(parsed())[0].estimated_minutes == 30


@pytest.mark.parametrize("minutes, expected", [(0, 1), (-20, 1), (5000, 1440)])
def test_estimate_outside_the_allowed_range_is_clamped(minutes, expected):
    assert run(parsed(estimated_minutes=minutes))[0].estimated_minutes == expected


def test_prompt_asks_for_an_estimate():
    _, messages = run(parsed())
    assert "estimated_minutes" in messages.last_config.system_instruction


def test_project_matched_case_insensitively_and_area_follows_project():
    draft, _ = run(parsed(area=Area.study, project_name=" graduation project "))
    assert draft.project_id == 1
    assert draft.area == Area.projects


def test_arabic_project_name_matches():
    draft, _ = run(parsed(project_name="مشروع التطبيق"))
    assert draft.project_id == 2


def test_unknown_project_is_ignored():
    draft, _ = run(parsed(area=Area.work, project_name="Nonexistent", priority="high"))
    assert draft.project_id is None
    assert draft.area == Area.work
    assert draft.priority == Priority.high


def make_parser(**fake_kwargs):
    return TaskParser(fake_client(FakeModels(**fake_kwargs)), "test-model")


def test_blocked_prompt_raises_refused():
    parser = make_parser(block_reason=types.BlockedReason.SAFETY)
    with pytest.raises(AIRefusedError, match="SAFETY"):
        parser.parse("x", NOW, TZ, [])


@pytest.mark.parametrize(
    "reason",
    [types.FinishReason.SAFETY, types.FinishReason.PROHIBITED_CONTENT, types.FinishReason.SPII],
)
def test_blocked_answer_raises_refused(reason):
    with pytest.raises(AIRefusedError, match=reason.name):
        make_parser(output=parsed(), finish_reason=reason).parse("x", NOW, TZ, [])


def test_empty_output_raises_unavailable():
    parser = make_parser(output=None, finish_reason=types.FinishReason.MAX_TOKENS)
    with pytest.raises(AIUnavailableError, match="MAX_TOKENS"):
        parser.parse("x", NOW, TZ, [])


@pytest.mark.parametrize(
    "raw_text",
    [
        '{"title": "x"',  # truncated JSON
        '{"title": "x", "area": "gym", "priority": "medium", "due_date": null, '
        '"due_time": null, "project_name": null}',  # area outside the enum
        '{"title": "x"}',  # missing fields
    ],
    ids=["truncated", "bad-enum", "missing-fields"],
)
def test_output_failing_pydantic_validation_raises_unavailable(raw_text):
    with pytest.raises(AIUnavailableError, match="invalid task data"):
        make_parser(raw_text=raw_text).parse("x", NOW, TZ, [])


def api_error(cls, code, status):
    return cls(code, {"error": {"code": code, "message": "nope", "status": status}})


@pytest.mark.parametrize(
    "error, message",
    [
        (httpx2.ConnectError("no network"), "Could not reach Gemini"),
        (httpx2.ReadTimeout("slow"), "taking too long"),
        (api_error(errors.ClientError, 429, "RESOURCE_EXHAUSTED"), "rate limit"),
        (api_error(errors.ClientError, 400, "INVALID_ARGUMENT"), r"400 INVALID_ARGUMENT\): nope"),
        (api_error(errors.ServerError, 503, "UNAVAILABLE"), "overloaded, try again"),
        (api_error(errors.ServerError, 500, "INTERNAL"), "500 INTERNAL"),
    ],
    ids=["connection", "timeout", "rate-limit", "bad-key", "overloaded", "server-error"],
)
def test_sdk_errors_become_unavailable(error, message):
    with pytest.raises(AIUnavailableError, match=message):
        make_parser(error=error).parse("x", NOW, TZ, [])


def test_client_is_built_with_the_configured_timeout(monkeypatch):
    from app.ai import task_parser
    from app.config import settings

    captured = {}
    monkeypatch.setattr(task_parser.genai, "Client", lambda **kwargs: captured.update(kwargs))
    monkeypatch.setattr(settings, "gemini_api_key", "test-key")
    monkeypatch.setattr(settings, "gemini_timeout_seconds", 7.5)
    task_parser.get_task_parser.cache_clear()
    try:
        task_parser.get_task_parser()
    finally:
        task_parser.get_task_parser.cache_clear()

    assert captured["http_options"].timeout == 7500
