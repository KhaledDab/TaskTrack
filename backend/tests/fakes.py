from dataclasses import dataclass, field
from types import SimpleNamespace
from typing import Any

from google.genai import types
from pydantic import BaseModel

from app.ai.shift_parser import ParsedShift, ParsedShifts
from app.ai.task_parser import ParsedTask
from app.models.enums import Area


@dataclass
class FakeProject:
    id: int
    name: str
    area: Area


@dataclass
class FakeModels:
    """Stands in for client.models: records calls and returns a canned Gemini response.

    `output` is serialized to JSON text the way Gemini returns structured output; set
    `raw_text` instead to return arbitrary (e.g. invalid) text.
    """

    output: BaseModel | None = None
    raw_text: str | None = None
    finish_reason: types.FinishReason = types.FinishReason.STOP
    block_reason: types.BlockedReason | None = None
    error: Exception | None = None
    calls: list[dict[str, Any]] = field(default_factory=list)

    def generate_content(self, **kwargs: Any) -> types.GenerateContentResponse:
        self.calls.append(kwargs)
        if self.error is not None:
            raise self.error
        if self.block_reason is not None:
            return types.GenerateContentResponse(
                prompt_feedback=types.GenerateContentResponsePromptFeedback(
                    block_reason=self.block_reason
                )
            )
        text = self.raw_text
        if text is None and self.output is not None:
            text = self.output.model_dump_json()
        parts = [types.Part(text=text)] if text is not None else []
        return types.GenerateContentResponse(
            candidates=[
                types.Candidate(
                    content=types.Content(role="model", parts=parts),
                    finish_reason=self.finish_reason,
                )
            ]
        )

    @property
    def last_contents(self) -> str:
        return self.calls[-1]["contents"]

    @property
    def last_config(self) -> types.GenerateContentConfig:
        return self.calls[-1]["config"]


def fake_client(models: FakeModels) -> Any:
    return SimpleNamespace(models=models)


def parsed(**overrides: Any) -> ParsedTask:
    values: dict[str, Any] = {
        "title": "Task",
        "area": Area.personal,
        "priority": "medium",
        "due_date": None,
        "due_time": None,
        "estimated_minutes": None,
        "project_name": None,
    }
    values.update(overrides)
    return ParsedTask(**values)


def shift(**overrides: Any) -> ParsedShift:
    values: dict[str, Any] = {
        "date": "2026-12-08",
        "start_time": "08:00",
        "end_time": "16:00",
        "note": None,
    }
    values.update(overrides)
    return ParsedShift(**values)


def shifts(*items: ParsedShift) -> ParsedShifts:
    return ParsedShifts(shifts=list(items))
