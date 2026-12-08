# API — Story-to-Screen Studio

Base: `/api/v1` (FastAPI, `apps/api/app/main.py`). Auth: `Authorization: Bearer <token>`.
Weeks 1–2 run in **demo mode** (`DEMO_AUTH=true`): any Bearer token is the demo
user. With a Supabase project, `DEMO_AUTH=false` verifies the Supabase JWT.

## Implemented (Weeks 1–2)

| Endpoint | Purpose |
|---|---|
| `GET /health` | Liveness + seed state. No auth. |
| `GET /api/v1/projects` | My Movies list (demo first, then newest). |
| `POST /api/v1/projects` | Create a project (Mode A/B). Validates title, mode, status. |
| `GET /api/v1/projects/{id}` | Full project detail (screenplay embedded when present). |
| `GET /api/v1/projects/{id}/screenplay` | Screenplay + storyboard (scenes + shots). |
| `GET /api/v1/libraries/characters` | Character Bible (seed). |
| `GET /api/v1/libraries/voices` | 3 voice-over options (seed). |
| `GET /api/v1/libraries/music` | Licensed music library (seed). |
| `GET /api/v1/router/providers` | Mock Model Router providers (5 kinds, all mock, $0). |
| `POST /api/v1/router/generate` | Mock generation — returns an asset ref, route, and $0 cost. |

Errors return a plain-language message plus the HTTP status; job failures never
surface raw provider errors.

## Not yet built (their phases — listed so nothing is silently missing)

- `POST /projects/{id}/screenplay:generate` (Weeks 2–4), `:import` (Weeks 2–4)
- `PATCH /scenes/{id}`, `:accept`, `:regenerate` (Weeks 2–4)
- Gates 1–3 approve endpoints (Weeks 2–4 / 4–6)
- `GET /projects/{id}/plan`, `:render`, `/jobs`, `/jobs/{id}:retry` (Weeks 6–8)
- Edits / undo / versions, prompt bar (Weeks 9–12)
- Memory endpoints (Weeks 4–6), settings/providers keys (Weeks 8–10)
- Exports (Weeks 9–12)
- SSE progress at `GET /projects/{id}/events` (Weeks 6–8)
