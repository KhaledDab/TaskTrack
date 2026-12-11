"""Natural-language task parsing with Gemini (the call itself lives in app/ai/gemini.py)."""

from datetime import UTC, date, datetime, time, tzinfo
from functools import lru_cache
from typing import Protocol

from google import genai
from pydantic import BaseModel

from app.ai.gemini import generate, get_client
from app.ai.prompts import PARSE_TASK_SYSTEM, parse_task_user_message
from app.config import settings
from app.models.enums import Area, Priority
from app.models.task import DEFAULT_ESTIMATED_MINUTES
from app.schemas.task import MAX_ESTIMATED_MINUTES, MIN_ESTIMATED_MINUTES, TaskDraft

END_OF_DAY = time(23, 59)


class ParsedTask(BaseModel):
    """What Gemini returns (structured output). Dates are local and resolved by us."""

    title: str
    area: Area
    priority: Priority
    due_date: str | None
    due_time: str | None
    estimated_minutes: int | None
    project_name: str | None


class ProjectRef(Protocol):
    id: int
    name: str
    area: Area


class TaskParser:
    def __init__(self, client: genai.Client, model: str) -> None:
        self.client = client
        self.model = model

    def parse(self, text: str, now: datetime, tz: tzinfo, projects: list[ProjectRef]) -> TaskDraft:
        now_local = now.astimezone(tz)
        parsed = self._call_gemini(
            text,
            now_local=now_local.strftime("%Y-%m-%d %H:%M (%A)"),
            project_names=[p.name for p in projects],
        )
        return to_draft(parsed, tz, projects)

    def _call_gemini(self, text: str, now_local: str, project_names: list[str]) -> ParsedTask:
        contents = parse_task_user_message(text, now_local, project_names)
        return generate(self.client, self.model, PARSE_TASK_SYSTEM, contents, ParsedTask, "task")


def _match_project(name: str | None, projects: list[ProjectRef]) -> ProjectRef | None:
    if not name:
        return None
    wanted = name.strip().casefold()
    return next((p for p in projects if p.name.strip().casefold() == wanted), None)


def _local_due(parsed: ParsedTask, tz: tzinfo) -> datetime | None:
    if not parsed.due_date:
        return None
    try:
        day = date.fromisoformat(parsed.due_date)
    except ValueError:
        return None
    try:
        at = time.fromisoformat(parsed.due_time) if parsed.due_time else END_OF_DAY
    except ValueError:
        at = END_OF_DAY
    return datetime.combine(day, at, tzinfo=tz)


def _estimate(minutes: int | None) -> int:
    """Gemini's estimate kept within the allowed range; the default when it gave none."""
    if minutes is None:
        return DEFAULT_ESTIMATED_MINUTES
    return max(MIN_ESTIMATED_MINUTES, min(MAX_ESTIMATED_MINUTES, minutes))


def to_draft(parsed: ParsedTask, tz: tzinfo, projects: list[ProjectRef]) -> TaskDraft:
    """Turns Gemini's local-time output into a draft with a UTC deadline and a real project id.

    A deadline with no time is set to 23:59 local time.
    """
    project = _match_project(parsed.project_name, projects)
    due_local = _local_due(parsed, tz)
    return TaskDraft(
        title=parsed.title.strip(),
        area=project.area if project else parsed.area,
        priority=parsed.priority,
        due_at=due_local.astimezone(UTC) if due_local else None,
        estimated_minutes=_estimate(parsed.estimated_minutes),
        project_id=project.id if project else None,
    )


@lru_cache
def get_task_parser() -> TaskParser:
    return TaskParser(get_client(), settings.gemini_model)
