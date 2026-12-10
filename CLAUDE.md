# Task Track

Personal AI task manager for university, shift work, tutoring, side projects and personal goals. One Expo app (iOS, Android, web) backed by a FastAPI service; Gemini parses free text (English, Hebrew, Arabic, mixed) into tasks. Built in phases; only the CURRENT phase is in scope.

## Stack
- **App:** Expo + React Native (web target), TypeScript, Expo Router, TanStack Query
- **Backend:** Python 3.12, FastAPI, SQLAlchemy 2.0, Pydantic v2, Alembic, SQLite (`backend/data/lifeos.db`)
- **AI:** Gemini via `google-genai`, structured output; `GEMINI_MODEL` in `.env` (default `gemini-3.8-flash`). Stronger models only where a later phase needs them
- **Tooling:** uv, npm, ruff, pytest, ESLint, Jest

## Commands
| | Backend (`cd backend`) | Mobile (`cd mobile`) |
|---|---|---|
| Install | `uv sync` | `npm install` |
| Run | `uv run uvicorn app.main:app --reload --reload-dir app --host 0.0.0.0 --timeout-graceful-shutdown 1` (or `.\dev` from the root: backend in Docker + Expo) | `npx expo start` (`--web` for browser) |
| Test | `uv run pytest` (`-m live` hits Gemini) | `npm test` |
| Lint | `uv run ruff check . && uv run ruff format --check .` | `npm run lint && npx tsc --noEmit` |
| Migrate | `uv run alembic upgrade head` | |

## Roadmap
- [x] **Phase 1: Core.** Tasks, projects, deadlines, areas, natural-language input, calendar view. Runs locally (no auth needed).
- [ ] **Phase 2: Planner** ← CURRENT. Daily/weekly plans around shifts and free time, automatic rescheduling.
- [ ] **Phase 3: Focus Engine.** "What should I work on now?" from free time, deadlines, neglected projects.
- [ ] **Phase 4: Goals.** Goals → milestones → weekly tasks, with progress.
- [ ] **Phase 5: Auto-Capture.** Tasks from Gmail and other sources.
- [ ] **Phase 6: Multi-Agent.** Domain agents coordinated by an orchestrator.
- [ ] **Phase 7: Deploy.** Backend on Railway (`backend/Dockerfile`, `backend/railway.json`) with a volume at `/data` so the SQLite database survives redeploys, single-user auth via `API_TOKEN` (the deploy image sets `REQUIRE_AUTH=true`). The auth code and Railway config already exist; keep them working, but don't deploy before this phase.

## Core rules
1. **One phase at a time.** Work only on the CURRENT phase; don't build later-phase features early (note future needs in the roadmap instead). Keep the MVP simple: no queues, caches or "for later" abstractions; cloud hosting and auth belong to Phase 7 (until then everything runs locally, without `API_TOKEN`). When the user confirms a phase is done, update the checkboxes and move CURRENT.
2. **Every feature ships with tests**, and is done only when tests and lint pass (details in `.claude/rules/testing.md`).
3. **Update README.md** after every feature.
4. **Explain every new dependency** before adding it.

Detailed conventions live in `.claude/rules/` (backend, mobile, testing; they load when you work in those folders). Workflows live in `.claude/skills/` (`add-feature`, `ui-design`). Use the `code-reviewer` agent to check changes.
