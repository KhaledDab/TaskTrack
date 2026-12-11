---
paths:
  - "backend/**"
---
# Backend conventions

## Layout
```
backend/app/
  main.py      # app, routers, error → HTTP status mapping
  api/         # route handlers (one file per resource), deps.py
  services/    # business logic
  models/      # SQLAlchemy models + enums
  schemas/     # Pydantic request/response models
  ai/          # gemini.py (client + shared call), prompts.py, task_parser.py, shift_parser.py
  config.py    # settings from .env
  db.py        # engine, session, UTCDateTime column type
  errors.py    # domain errors
backend/migrations/  # Alembic
backend/Dockerfile, railway.json  # production image (Railway, SQLite on a /data volume)
```

## Rules
- Python 3.12: type hints everywhere, snake_case, ruff-clean.
- Route handlers validate input and call a service; no business logic or queries in `api/`.
- Services raise domain errors from `app/errors.py` (never `HTTPException`); `main.py` maps them to status codes.
- Only `app/ai/` imports the Gemini SDK (`google-genai`). Prompts live in `app/ai/prompts.py`.
- Validate every AI output with a Pydantic model before using it; the database never sees unvalidated AI data.
- Every model change gets an Alembic migration (`uv run alembic revision --autogenerate -m "..."`); review the generated file before applying.
- Store datetimes as UTC with `UTCDateTime`; API inputs use the `UTCDatetime` schema type (offset required, normalized to UTC). Local-time logic uses `settings.tz` (Asia/Jerusalem).
- Every router except `/health` is registered with `Depends(require_token)` (single-user bearer token, `app/api/deps.py`). Tests run with auth off via the `get_api_token` override in `conftest.py`.
- Settings come from `.env` through `app/config.py`; never read `os.environ` directly.
