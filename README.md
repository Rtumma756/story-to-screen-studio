# Story-to-Screen Studio

A production and post-production studio for animated shorts — simple enough
for a 5-year-old to make a movie. The frontend only collects choices and shows
progress. The backend does all the heavy work.

**Status: Weeks 1–2 Foundation** (see `docs/QUALITY-BAR.md` and
`docs/QA-REPORT-WEEKS1-2.md`). Plan: `~/workspace/your_files/story-to-screen-studio-plan/story-to-screen-studio-plan.pdf`.

## What works now (Weeks 1–2)

- **Web app (Next.js PWA)** — sign-in (demo mode), My Movies home
  (Drafting / Rendering / Ready), 3-step New Movie wizard, project detail with
  the seeded demo, Settings with the mock provider list.
- **API (FastAPI)** — projects CRUD, auth check, health route, mock Model
  Router (image / video / voice / music / llm). In-memory store until the
  Supabase project exists.
- **Demo seed v1** — "The Many Gitas": the finished 667-word screenplay,
  7 scenes, 64 shots (33 approved Part 1 shots + 31 planned), 11 approved
  stills, 5 hero videos, Kokoro EN/HI narration references with timings,
  3 voice-over options, licensed music with rights on file.
- **Supabase-ready** — full §4 migration (`infra/supabase/migrations/001_init.sql`)
  + seed script (`scripts/apply_seed_to_supabase.py`). Project creation is the
  one browser step left — see `docs/SUPABASE-SETUP.md`.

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
