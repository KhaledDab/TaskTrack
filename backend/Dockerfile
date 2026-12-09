# Production image for Railway (or any Docker host).
FROM ghcr.io/astral-sh/uv:python3.12-bookworm-slim

WORKDIR /app
ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    PATH="/app/.venv/bin:$PATH" \
    # The server refuses to start without API_TOKEN.
    REQUIRE_AUTH=true \
    # SQLite lives on the mounted volume so it survives redeploys.
    DATABASE_URL=sqlite:////data/lifeos.db

# Dependencies first (cached between deploys), then the app code.
COPY pyproject.toml uv.lock .python-version ./
RUN uv sync --frozen --no-dev --no-install-project
COPY alembic.ini ./
COPY migrations ./migrations
COPY app ./app

# Apply migrations, then serve on the port the platform assigns.
CMD ["sh", "-c", "alembic upgrade head && exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
