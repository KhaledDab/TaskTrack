# Task Track

A personal, AI-powered task manager for university, shift work, tutoring, side projects and personal goals. One Expo app (iOS, Android, web) with a Python API; Google Gemini turns free text in English, Hebrew, Arabic or a mix into tasks.

## Features (Phase 1: Core, done)
- **Natural-language input**: type "submit OS assignment by Friday 14:00" or "להכין שיעור ביום שישי" and press Enter. While you type, chips show what was understood (area, deadline, time needed, priority, project); tap one to correct it before saving. On web, press **N** to jump to the input.
- **Today screen**: a greeting, today's progress ("2 today · 1 overdue · 3 done"), and tasks grouped into Overdue, Today, Tomorrow, This week, Later, No deadline and Done today. Filter by area instantly with the chips (or the sidebar on wide screens).
- **Calendar**: a month view (weeks start on Sunday) with a colored dot per area on days that have open deadlines, overdue day numbers in red, and a green ring when everything due that day is done. Tap a day to see its tasks below the calendar and complete, open or swipe them as on Today. Move between months with ‹ ›, jump back with **Today**, and filter by area with the chips.
- **Tasks**: title, area (study, work, tutoring, projects, personal), priority, deadline, notes. Tap the circle to complete (with a short animation); on a phone, swipe right to complete or left to delete. Add, complete and delete all show a toast with **Undo**.
- **Projects**: create, archive, delete; each shows its open task count. Tasks mentioning a project name are linked to it.
- **Deadlines** are stored in UTC and shown in Jerusalem time ("in 2h", "Fri 14:00").
- **Design**: light and dark mode follow the device setting; bottom tabs on phones, a sidebar and centered column on wide screens; right-to-left text, screen readers and reduced motion are supported. Design rules live in `.claude/skills/ui-design/SKILL.md` and tokens in `mobile/theme/`.

## Features (Phase 2: Planner, in progress)
- **Time estimates**: every task has a "time needed" in minutes, which the planner will use to fit tasks into your free time. Gemini suggests one when it reads your note ("study for the exam 2 hours" becomes 2h); with no clue it uses 30 minutes. The quick-add preview shows it as a chip ("~45m") you can tap to change, task rows show it next to the deadline, and the edit screen has quick choices (15m to 3h) plus a box for any value from 1 to 1440 minutes.
- **Shifts**: a **Shifts** tab lists your upcoming shifts by day, with a summary of the next 7 days ("3 shifts · 24h"). Type them in one line, in any language: "shift tomorrow 8-16", "משמרת מחר 8-16", "shifts Sunday and Tuesday 18-23 at the bar". Enter saves them all, with **Undo**. A shift whose end is before its start (22-06) ends the next day. Tap a shift to change its date, hours or note; **Add a shift manually** opens the same form. On a phone, swipe left to delete (with undo). The planner will treat shifts as busy time.


## Local setup
Everything runs on your own machine; no account, cloud service or login is needed.

1. Install [uv](https://docs.astral.sh/uv/) and Node.js 22+ (and Docker Desktop for the one-command run).
2. Copy `.env.example` to `backend/.env` and set `GEMINI_API_KEY` (from https://aistudio.google.com/apikey). Leave `API_TOKEN` empty: auth is off locally.
3. For a phone, create `mobile/.env` with `EXPO_PUBLIC_API_URL=http://<your PC's LAN IP>:8000` (leave `EXPO_PUBLIC_API_TOKEN` empty).

```
cd backend && uv sync && uv run alembic upgrade head
cd mobile && npm install
```

## Run
### One command (Docker)
Before the first run: start Docker Desktop, finish the Setup steps above, and run `npm install` in `mobile/`.

**Start** from the repo root, the folder with `dev.cmd`, not `backend/`:
```
.\dev
```
Press `w` for web, or scan the QR code with Expo Go.

**Stop:**
```
Ctrl+C                 # stops Expo
docker compose down    # stops the backend container
```

**Other commands:**
| | |
|---|---|
| Backend only | `docker compose up -d --build` |
| Backend logs | `docker compose logs -f backend` |
| Is it running? | `docker compose ps`, or open http://localhost:8000/health |

**How it works**
- `dev.cmd` runs `docker compose up -d --build`, then `npx expo start` in `mobile/`.
- `docker-compose.yml` builds the backend from `backend/Dockerfile` and runs migrations on start. It serves on port 8000 with auth off, as long as `API_TOKEN` in `backend/.env` is empty.
- It uses your `backend/.env` and the same database file, `backend/data/lifeos.db`, so data is shared with non-Docker runs.
- `backend/app` is mounted into the container. Saving a backend file reloads the server in about 2 s. The reloader polls for changes, because Windows folders don't send file-change events into containers.
- Expo runs outside Docker on purpose: Metro can't poll for changes, so app hot reload would stop working inside a container.
- To use the app on a phone, `mobile/.env` must point at your PC's LAN IP, `EXPO_PUBLIC_API_URL=http://<your PC IP>:8000`. Run `ipconfig` and look at the Wi-Fi adapter.

### Without Docker
```
cd backend && uv run uvicorn app.main:app --reload --reload-dir app --host 0.0.0.0 --timeout-graceful-shutdown 1
cd mobile && npx expo start        # press w for web, or scan the QR code with Expo Go
```
API docs: http://localhost:8000/docs

Speed tip: keep the project out of OneDrive (e.g. `C:\dev\cla`). Syncing `node_modules` and `.venv` slows installs and reloads.

## Test
```
cd backend && uv run pytest        # unit tests only; never calls Gemini
cd mobile && npm test
```
Live tests send real requests to Gemini (they use your API quota) and are skipped by default. Run them explicitly:
```
cd backend && uv run pytest -m live
```

## CI (GitHub Actions)
Every push and pull request runs `.github/workflows/ci.yml`. A red ✗ on the commit means something broke; click it to see which step.

| Job | Checks |
|---|---|
| Backend | `ruff` lint and format, `pytest` (no Gemini calls), migrations apply to a fresh database, `alembic check` (no model change without a migration) |
| Mobile | `npm ci` from the lockfile, ESLint, `tsc --noEmit`, Jest |
| Docker | `docker-compose.yml` is valid; the deploy image builds, starts and answers `/health` |

Run the same checks locally before pushing with the Lint and Test commands in `CLAUDE.md`.

## Deploy (later: Phase 7)
Deployment is the last roadmap phase; until then the app runs only locally. The pieces are already in the repo and checked by CI.

The backend ships as a Docker image (`backend/Dockerfile`, `backend/railway.json`). It keeps SQLite on a Railway volume so data survives redeploys, runs migrations on every start, and hides `/docs`. It also requires single-user auth: it refuses to start without an `API_TOKEN` of at least 16 characters. With a token set, every request except `/health` needs `Authorization: Bearer <token>`, and the app sends it from `EXPO_PUBLIC_API_TOKEN`.

1. In Railway: **New Project → Deploy from GitHub repo** (branch `main`). In the service **Settings**, set **Root Directory** to `backend` and the config-as-code file path to `/backend/railway.json` (Railway doesn't look for it inside the Root Directory).
2. Right-click the service → **Attach volume**, mount path `/data` (the database lives at `/data/lifeos.db`).
3. **Variables**: `GEMINI_API_KEY`, `API_TOKEN` (generate with `python -c "import secrets; print(secrets.token_urlsafe(32))"`), optionally `GEMINI_MODEL`.
4. **Settings → Networking → Generate Domain**. Check `https://<domain>/health` returns `{"status":"ok"}`.
5. In `mobile/.env` set `EXPO_PUBLIC_API_URL=https://<domain>` and `EXPO_PUBLIC_API_TOKEN=<your token>`, then restart Expo.
6. Add a task, redeploy, and check the task is still there (the database survived).

`EXPO_PUBLIC_*` values are built into the app bundle, so don't publish a web build that contains your token.
