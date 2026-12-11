"""Shared Gemini plumbing: one structured-output call with uniform error handling."""

import httpx2
from google import genai
from google.genai import errors, types
from pydantic import BaseModel, ValidationError

from app.config import settings
from app.errors import AIRefusedError, AIUnavailableError

# Finish reasons meaning Gemini blocked its own answer.
BLOCKED_FINISH_REASONS = {
    types.FinishReason.SAFETY,
    types.FinishReason.PROHIBITED_CONTENT,
    types.FinishReason.BLOCKLIST,
    types.FinishReason.SPII,
    types.FinishReason.RECITATION,
}


def generate[T: BaseModel](
    client: genai.Client, model: str, system: str, contents: str, schema: type[T], what: str
) -> T:
    """Asks Gemini for JSON matching `schema` and validates it. `what` names it in errors."""
    try:
        response = client.models.generate_content(
            model=model,
            contents=contents,
            config=types.GenerateContentConfig(
                system_instruction=system,
                response_mime_type="application/json",
                response_schema=schema,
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

    return _read_response(response, schema, what)


def _read_response[T: BaseModel](
    response: types.GenerateContentResponse, schema: type[T], what: str
) -> T:
    """Checks for blocks, then validates the JSON against the schema ourselves."""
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
        return schema.model_validate_json(response.text)
    except ValidationError as e:
        raise AIUnavailableError(
            f"Gemini returned invalid {what} data (finish reason: {finish_name})"
        ) from e


def get_client() -> genai.Client:
    """A new client; callers cache their parser, so this runs once per parser."""
    if not settings.gemini_api_key:
        raise AIUnavailableError("GEMINI_API_KEY is not set")
    return genai.Client(
        api_key=settings.gemini_api_key,
        http_options=types.HttpOptions(timeout=int(settings.gemini_timeout_seconds * 1000)),
    )
