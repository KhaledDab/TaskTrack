# Task Track

A personal, AI-powered task manager for university, shift work, tutoring, side projects and personal goals. One Expo app (iOS, Android, web) with a Python API; Google Gemini turns free text in English, Hebrew, Arabic or a mix into tasks.

## Features (Phase 1: Core)
- **Natural-language input**: type "submit OS assignment by Friday 14:00" or "להכין שיעור ביום שישי" and press Enter. While you type, chips show what was understood (area, deadline, priority, project); tap one to correct it before saving. On web, press **N** to jump to the input.
- **Today screen**: a greeting, today's progress ("2 today · 1 overdue · 3 done"), and tasks grouped into Overdue, Today, Tomorrow, This week, Later, No deadline and Done today. Filter by area instantly with the chips (or the sidebar on wide screens).
- **Tasks**: title, area (study, work, tutoring, projects, personal), priority, deadline, notes. Tap the circle to complete (with a short animation); on a phone, swipe right to complete or left to delete. Add, complete and delete all show a toast with **Undo**.
- **Projects**: create, archive, delete; each shows its open task count. Tasks mentioning a project name are linked to it.
- **Deadlines** are stored in UTC and shown in Jerusalem time ("in 2h", "Fri 14:00").
- **Single-user auth**: set `API_TOKEN` on the backend and the same value as `EXPO_PUBLIC_API_TOKEN` in `mobile/.env`; every request except `/health` then needs it. Locally, leave both empty to run without auth.
- **Design**: light and dark mode follow the device setting; bottom tabs on phones, a sidebar and centered column on wide screens; right-to-left text, screen readers and reduced motion are supported. Design rules live in `.claude/skills/ui-design/SKILL.md` and tokens in `mobile/theme/`.

## Setup
1. Install [uv](https://docs.astral.sh/uv/) and Node.js 22+.
2. Copy `.env.example` to `backend/.env` and set `GEMINI_API_KEY` (from https://aistudio.google.com/apikey).
3. For a phone, create `mobile/.env` with `EXPO_PUBLIC_API_URL=http://<your PC's LAN IP>:8000`.

```
cd backend && uv sync && uv run alembic upgrade head
cd mobile && npm install
```

## Run
```
cd backend && uv run uvicorn app.main:app --reload --host 0.0.0.0 --timeout-graceful-shutdown 5
cd mobile && npx expo start        # press w for web, or scan the QR code with Expo Go
```
API docs: http://localhost:8000/docs

## Deploy (Railway)
The backend ships as a Docker image (`backend/Dockerfile`, `backend/railway.json`). It keeps SQLite on a Railway volume so data survives redeploys, runs migrations on every start, refuses to start without an `API_TOKEN` of at least 16 characters, and hides `/docs` in production.

1. Push the repo to GitHub. In Railway: **New Project → Deploy from GitHub repo**, then in the service **Settings** set **Root Directory** to `backend`.
2. Right-click the service → **Attach volume**, mount path `/data` (the database lives at `/data/lifeos.db`).
3. **Variables**: `GEMINI_API_KEY`, `API_TOKEN` (generate with `python -c "import secrets; print(secrets.token_urlsafe(32))"`), optionally `GEMINI_MODEL`.
4. **Settings → Networking → Generate Domain**. Check `https://<domain>/health` returns `{"status":"ok"}`.
5. In `mobile/.env` set `EXPO_PUBLIC_API_URL=https://<domain>` and `EXPO_PUBLIC_API_TOKEN=<your token>`, then restart Expo.

`EXPO_PUBLIC_*` values are built into the app bundle, so don't publish a web build that contains your token.

## Test
```
cd backend && uv run pytest        # unit tests only; never calls Gemini
cd mobile && npm test
```
Live tests send real requests to Gemini (they use your API quota) and are skipped by default. Run them explicitly:
```
cd backend && uv run pytest -m live
```
