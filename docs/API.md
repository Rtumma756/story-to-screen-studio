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

## Implemented (Weeks 2–4 — writing + Gates 1–2)

Mock generation is canned, deterministic content ($0, no real LLM). Import
keeps the creator's structure and only adds genre notes. Scene review and
gate approval are enforced server-side: gates cannot be approved until every
scene is accepted, and approval re-verifies completeness (a gate that was
approved goes back to unapproved if its contents change afterwards).

| Endpoint | Purpose |
|---|---|
| `POST /projects/{id}/screenplay:generate` | Mode A: mock screenplay + timed storyboard from idea/genre/tone/runtime/audience. |
| `POST /projects/{id}/screenplay:import` | Mode B: parse pasted/uploaded screenplay or storyboard into scenes/shots; adds genre depth/pacing notes. |
| `GET /projects/{id}/review` | Review summary: accepted/pending scene orders, `can_advance`. |
| `POST /projects/{id}/scenes/{order}:accept` | Accept one scene. |
| `PATCH /projects/{id}/scenes/{order}` | Inline edit (title, visual, location, emotion, camera, music, lines). An edited scene must be accepted again. |
| `POST /projects/{id}/scenes/{order}:regenerate` | Regenerate one scene only — accepted scenes elsewhere are untouched. |
| `GET /libraries/locations` | Scene/Location Library: 5 built-in locations + 11 demo stills. |
| `GET /projects/{id}/characters` | Project characters with locked-look state. |
| `POST /projects/{id}/characters` | Add a character (custom or from the Bible). |
| `PATCH /projects/{id}/characters/{key}` | Edit a character. Editing a locked character unlocks the look. |
| `POST /projects/{id}/characters/{key}:lock-look` | Lock a character's look (requires a look first). |
| `POST /projects/{id}/shots/{shot_id}:link-still` | Link a shot to a library still or an upload (`{still_id}`). |
| `POST /projects/{id}/assets:upload` | Demo upload (JSON `data_url`, ≤ 2 MB, still/video/voice/music). |
| `GET /projects/{id}/gates` | Full gate report: Gates 1–2 completeness (missing items named), Gate 3 locked, render blocked + reason. |
| `POST /projects/{id}/gates/{gate}:approve` | Approve Gate 1 or 2 (server verifies completeness). Gate 3 is refused — it arrives in Weeks 4–6. |

Errors return a plain-language message plus the HTTP status; job failures never
surface raw provider errors.

## Not yet built (their phases — listed so nothing is silently missing)

- `GET /projects/{id}/plan`, `:render`, `/jobs`, `/jobs/{id}:retry` (Weeks 6–8)
- `POST /projects/{id}/stills:generate` — regenerate a still (Weeks 8–10, with real image generation; plan §5 lists it alongside link-still and upload, which are built)
- Edits / undo / versions, prompt bar (Weeks 9–12)
- Memory endpoints (Weeks 4–6), settings/providers keys (Weeks 8–10)
- Exports (Weeks 9–12)
- SSE progress at `GET /projects/{id}/events` (Weeks 6–8)
