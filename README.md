# Story-to-Screen Studio

A production and post-production studio for animated shorts — simple enough
for a 5-year-old to make a movie. The frontend only collects choices and shows
progress. The backend does all the heavy work.

**Status: Weeks 2–4 Writing + Gates** (see `docs/QUALITY-BAR.md` and
`docs/WEEKS-2-4-NOTES.md`). Plan: `~/workspace/your_files/story-to-screen-studio-plan/story-to-screen-studio-plan.pdf`.

## What works now (Weeks 1–2 + 2–4)

- **Web app (Next.js PWA)** — sign-in (demo mode; Supabase Auth takes over
  when `NEXT_PUBLIC_SUPABASE_URL` is set), My Movies home
  (Drafting / Rendering / Ready), 3-step New Movie wizard, project detail with
  the seeded demo, Settings with the mock provider list.
- **Writing (Weeks 2–4)** — Mode A mock generation (canned, $0, no real LLM)
  and Mode B import (paste/upload; structure preserved, genre notes added);
  scene review (Accept / Edit inline / Regenerate — nothing advances until
  every scene is accepted); Gates 1–2 (Character Bible + locked looks,
  Scene Library + shot-to-still linking with missing shots named); rendering
  stays locked until all three gates pass (Gate 3 arrives in Weeks 4–6).
- **API (FastAPI)** — projects CRUD, auth check, health route, mock Model
  Router (image / video / voice / music / llm), writing + gates routers with
  server-side review/gate enforcement. In-memory store until the Supabase
  project exists.
- **Demo seed v1** — "The Many Gitas": the finished 667-word screenplay,
  7 scenes, 64 shots (33 approved Part 1 shots + 31 planned), 11 approved
  stills, 5 hero videos, Kokoro EN/HI narration references with timings,
  3 voice-over options, licensed music with rights on file.
- **Supabase-ready — project exists** — `story-to-screen-studio`
  (`vsagjeusteqjjdovhlji`), migration applied (`infra/supabase/migrations/001_init.sql`),
  private `assets` bucket. The demo seed is not applied yet (browser task —
  see `docs/SUPABASE-SETUP.md`). The web app switches to Supabase Auth +
  REST when `NEXT_PUBLIC_SUPABASE_URL` is set (`apps/web/lib/supabase.ts`); local
  dev without env vars stays in demo mode.

## Layout (plan §6)

```
story-to-screen-studio/
  apps/web/      Next.js PWA (Vercel)
  apps/api/      FastAPI service + workers
  packages/shared/  shared types (shot, scene, edit actions)
  seed/demo-four-gitas/  demo project — DATA, not code
  libraries/     Character Bible, locations, voices, music defaults
  infra/docker/  API + worker images
  infra/supabase/migrations/  Postgres + pgvector + RLS
  docs/          QUALITY-BAR.md, QA reports, runbooks
```

## Run it

```sh
# Web (needs node; deps install offline from the npm cache where PyPI/npm are blocked)
cd apps/web && npm install --prefer-offline && npm run dev

# API (needs network for pip the first time)
cd apps/api && python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
PYTHONPATH=. .venv/bin/uvicorn app.main:app --reload

# Regression suite (stdlib core — runs without third-party installs)
PYTHONPATH=$HOME/.local/lib/python3.12/site-packages:apps/api python3 -m pytest apps/api/tests -q
```

## Standing rules

- **Always free** — free tiers only, no paid keys, no spending, no paywall.
- Every screen matches `~/workspace/design-templates/TEMPLATES.md`.
- Simple 3-step UI, one question per screen, big cards, single Next button.
- Mobile-fit 390px, no overflow.
- No Stripe, GPU workers, premium video models, voice cloning, or generative
  music — all post-MVP, each needs separate approval.
