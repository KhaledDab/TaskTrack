"""Natural-language task parsing with Gemini. The only module that talks to the Gemini SDK."""

from datetime import UTC, date, datetime, time, tzinfo
from functools import lru_cache
from typing import Protocol

import httpx2
from google import genai
from google.genai import errors, types
from pydantic import BaseModel, ValidationError

from app.ai.prompts import PARSE_TASK_SYSTEM, parse_task_user_message
from app.config import settings
from app.errors import AIRefusedError, AIUnavailableError
from app.models.enums import Area, Priority
from app.models.task import DEFAULT_ESTIMATED_MINUTES
from app.schemas.task import MAX_ESTIMATED_MINUTES, MIN_ESTIMATED_MINUTES, TaskDraft

END_OF_DAY = time(23, 59)

# Finish reasons meaning Gemini blocked its own answer.
BLOCKED_FINISH_REASONS = {
    types.FinishReason.SAFETY,
    types.FinishReason.PROHIBITED_CONTENT,
    types.FinishReason.BLOCKLIST,
    types.FinishReason.SPII,
    types.FinishReason.RECITATION,
}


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
        try:
            response = self.client.models.generate_content(
                model=self.model,
                contents=parse_task_user_message(text, now_local, project_names),
                config=types.GenerateContentConfig(
                    system_instruction=PARSE_TASK_SYSTEM,
                    response_mime_type="application/json",
                    response_schema=ParsedTask,
                    # Short extraction task: low thinking keeps latency down.
                    thinking_config=types.ThinkingConfig(thinking_level=types.ThinkingLevel.LOW),
                ),
            )
        except httpx2.TimeoutException as e:
            raise AIUnavailableError("Gemini is taking too long, try again in a moment") from e
        except httpx2.TransportError as e:
            raise AIUnavailableError("Could not reach Gemini") from e
        except errors.APIError as e:
            if e.code == 429:
                raise AIUnavailableError("Gemini rate limit reached, try again shortly") from e
            if e.code == 503:
                raise AIUnavailableError("Gemini is overloaded, try again in a moment") from e
            detail = f": {e.message}" if e.message else ""
            raise AIUnavailableError(f"Gemini API error ({e.code} {e.status}){detail}") from e

        return _read_response(response)


def _read_response(response: types.GenerateContentResponse) -> ParsedTask:
    """Checks for blocks, then validates the JSON against ParsedTask ourselves."""
    feedback = response.prompt_feedback
    if feedback is not None and feedback.block_reason is not None:
        raise AIRefusedError(f"Gemini blocked this text ({feedback.block_reason.name})")

    finish = response.candidates[0].finish_reason if response.candidates else None
    if finish in BLOCKED_FINISH_REASONS:
        raise AIRefusedError(f"Gemini declined to parse this text ({finish.name})")

    finish_name = finish.name if finish else "none"
    if not response.text:
        raise AIUnavailableError(f"Gemini returned no output (finish reason: {finish_name})")
    try:
        return ParsedTask.model_validate_json(response.text)
    except ValidationError as e:
        raise AIUnavailableError(
            f"Gemini returned invalid task data (finish reason: {finish_name})"
        ) from e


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
    if not settings.gemini_api_key:
        raise AIUnavailableError("GEMINI_API_KEY is not set")
    client = genai.Client(
        api_key=settings.gemini_api_key,
        http_options=types.HttpOptions(timeout=int(settings.gemini_timeout_seconds * 1000)),
    )
    return TaskParser(client, settings.gemini_model)
