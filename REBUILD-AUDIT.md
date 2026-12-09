# Story-to-Screen Studio — Rebuild Audit (Phase 1)

**Date:** Dec 9, 2026 · **Auditor:** Phase 1 coordinator · **Scope:** full codebase as of `main` @ `e0cb93c` (Weeks 1–4 merged, production `dpl_8AJf1ASrY2PLDwowzgwv8e4iE78n`)
**Verified against live code, not memory.** Every file cited below was read; every count was counted from the code.

## 1. Stack & layout

| Layer | What it is | Evidence |
|---|---|---|
| Web | Next.js **16.5.0**, React **19.3.1**, TypeScript 5.7.2, no Tailwind, no component libs — hand-rolled CSS in `apps/web/app/globals.css` (~600 lines, CSS variables) | `apps/web/package.json` |
| API | FastAPI 0.2.0, stdlib-only business logic, in-memory store | `apps/api/app/main.py`, `apps/api/app/store.py` |
| DB | Supabase Postgres, project `story-to-screen-studio` (`vsagjeusteqjjdovhlji`), **14 tables**, pgvector, RLS | `infra/supabase/migrations/002_reconcile_to_canonical.sql` (canonical; 001 is superseded) |
| Auth | Supabase Auth (plain `fetch`, no `@supabase/supabase-js`) when env vars set; demo localStorage session otherwise | `apps/web/lib/supabase.ts`, `apps/web/lib/store.ts` |
| Storage | Supabase `assets` bucket (private); heavy demo media (79 MB) served from GitHub raw via `NEXT_PUBLIC_MEDIA_BASE` until Storage is wired | `scripts/deploy_vercel.py` header, `apps/web/lib/seed.ts:mediaBase()` |
| Deploy | Vercel, project `story-to-screen-studio`, `rootDirectory: apps/web`, no GitHub integration — file-upload deploy via `scripts/deploy_vercel.py` | `scripts/deploy_vercel.py` |
| Shared | `packages/shared/index.ts` (types) — mirrored by `apps/web/lib/seed.ts` | `packages/shared/` |

**Next 16.5 / React 19 note for Phase 2:** R3F v9 + Drei v10 are compatible with this stack. No 3D deps are installed in Phase 1 (per scope).

## 2. Routes (web) — 10 routes, all render

| Route | File | Purpose |
|---|---|---|
| `/` | `app/page.tsx` | Public hero landing: dark cinematic hero, demo film player (5 hero clips), storyboard strip (S1–S4 stills), feature strip, 3-step how-it-works |
| `/signin` | `app/signin/page.tsx` | Demo sign-in (any email) or Supabase Auth; `?next=` return with open-redirect hardening |
| `/movies` | `app/movies/page.tsx` | My Movies: search + status chips (All/Drafting/Rendering/Ready), project cards |
| `/movies/[id]` | `app/movies/[id]/page.tsx` | Project detail: screenplay accordions, 11 stills, 3 voice options + Kokoro audio, licensed music, 5 hero videos, gates summary, render locked |
| `/movies/[id]/write` | `app/movies/[id]/write/page.tsx` | 3-step wizard: Mode A mock generation / Mode B import, draft save-and-resume |
| `/movies/[id]/review` | `app/movies/[id]/review/page.tsx` | Scene review: Accept / Edit inline / Regenerate per scene; "Continue to Gates" gated on all-accepted |
| `/movies/[id]/gates` | `app/movies/[id]/gates/page.tsx` | Gates 1–2 wizard (characters → scene stills → summary); Gate 3 placeholder; render locked |
| `/new` | `app/new/page.tsx` | 3-step New Movie wizard (mode, details, confirm), draft save-and-resume |
| `/settings` | `app/settings/page.tsx` | Mock provider list (5 kinds, all mock, $0), account mode, always-free notice |
| — | `app/layout.tsx` | Root layout, PWA manifest, service-worker registration (`/sw.js` exists) |

**Nav today (pre-rebuild):** each signed-in page repeats a 3-item fixed bottom nav (My Movies / New Movie / Settings). The landing has its own sticky nav. There is **no project-scoped navigation** — Storyboard, Characters, Scene Library, Voice & Music, Production, Final Films have no nav entries and no dedicated routes (see §6 gaps).

## 3. API endpoints — 25 total (not 15)

The "15" in the handoff counts the Weeks 2–4 additions (6 writing + 9 gates). Full list, counted from route decorators:

**Weeks 1–2 (10):** `GET /health` · `GET /api/v1/projects` · `POST /api/v1/projects` · `GET /api/v1/projects/{id}` · `GET /api/v1/projects/{id}/screenplay` · `GET /api/v1/libraries/characters` · `GET /api/v1/libraries/voices` · `GET /api/v1/libraries/music` · `GET /api/v1/router/providers` · `POST /api/v1/router/generate`

**Weeks 2–4 writing (6):** `POST /projects/{id}/screenplay:generate` · `POST /projects/{id}/screenplay:import` · `GET /projects/{id}/review` · `POST /projects/{id}/scenes/{order}:accept` · `PATCH /projects/{id}/scenes/{order}` · `POST /projects/{id}/scenes/{order}:regenerate`

**Weeks 2–4 gates (9):** `GET /libraries/locations` · `GET /projects/{id}/characters` · `POST /projects/{id}/characters` · `PATCH /projects/{id}/characters/{key}` · `POST /projects/{id}/characters/{key}:lock-look` · `POST /projects/{id}/shots/{shot_id}:link-still` · `POST /projects/{id}/assets:upload` · `GET /projects/{id}/gates` · `POST /projects/{id}/gates/{gate}:approve`

Auth: `DEMO_AUTH=true` accepts any Bearer token in demo mode; Supabase JWT verification when configured (`apps/api/app/auth.py`, `config.py`). CORS is open to configured origins. All business logic is stdlib-only; the FastAPI layer is thin.

## 4. Database — 14 tables (migration 002, canonical)

`users`, `projects`, `screenplays`, `scenes`, `characters`, `scene_stills`, `shots`, `voice_lines`, `music_choices`, `assets`, `jobs`, `versions`, `memory_entries` (pgvector `embedding`, ivfflat index), `exports`. RLS: owner-scoped policies on all project tables (`is_my_project`), self-policy on `users`, owner-policy on `memory_entries`. Extensions: `vector`, `pgcrypto`.

**Live DB state (per handoff, verified Dec 9):** demo Four Gitas project seeded — 1 project, 1 screenplay, 7 scenes, 64 shots, 5 characters, 54 voice lines, 7 music choices; 27 bucket assets under `demo-four-gitas/`.

## 5. Web data layer (lib) — what each module does

| Module | Lines | Role |
|---|---|---|
| `lib/seed.ts` | 122 | Shared types (`SeedScreenplay/Scene/Shot`, `ProjectSummary`), `STATUS_LABELS`, `mmss`, `mediaBase/stillUrl/audioUrl/videoUrl` |
| `lib/store.ts` | 114 | Demo session + projects in localStorage; demo seeding; `loadJson` for `/demo/*.json` |
| `lib/supabase.ts` | 167 | Supabase Auth (sign-in/up, session in localStorage) + REST project list/create; no SDK |
| `lib/mockgen.ts` | 582 | In-browser twin of the Python mock engine: `generateMockScreenplay`, `importScreenplay`, `acceptScene/editScene/regenerateScene`, `reviewSummary`, genre notes |
| `lib/writing.ts` | 326 | Per-project data (localStorage): `generateForProject/importForProject`, character CRUD + lock, still linking + auto-link, uploads (≤2 MB data URLs), `gateStatus/approveGate` |
| `lib/libraries.ts` | 105 | Client constants: 5 Character Bible entries, 5 locations, 11 library stills |

**Known duplication (by design, documented in code):** mock generation exists twice — Python (`apps/api/app/services/writing.py`, 726 lines) and TypeScript (`lib/mockgen.ts`) — kept in sync by test (same inputs → same counts: 300 s → 7 scenes / 60 shots / 125 words). Libraries exist twice — `seed/libraries/*.json` and `lib/libraries.ts` constants.

## 6. Feature map — what works / incomplete / missing

### Works (verified in code)
- Mode A mock generation (deterministic, $0, labelled mock) and Mode B import (structure preserved, genre notes only).
- Scene review with accept/edit/regenerate; edit never auto-accepts; regenerate touches one scene only; advance blocked until all accepted — enforced in web UI **and** API.
- Gate 1 Character Bible: pick/edit/add/from-Bible, locked looks, edit unlocks, approval verifies all locked.
- Gate 2 Scene Library: 5 locations + 11 stills, per-shot linking, auto-link by location, ≤2 MB uploads, missing shots named (demo: 31 S5–S7 shots are the named blockers).
- Render lock: render is disabled until all three gates pass; Gate 3 approval is refused server-side.
- Demo project end-to-end content: 667-word screenplay, 7 scenes, 64 shots, 11 stills, 5 hero videos, Kokoro EN/HI narration (8 tracks), 3 voice options, 2 licensed music tracks with rights notes, per-scene music reasons.
- Supabase Auth + project list/create when env vars are set; graceful fallback to demo mode.
- PWA: manifest + service worker; 390px-first CSS, touch targets ≥44px, `prefers-reduced-motion` respected.

### Incomplete (known, documented in code/docs)
- **Gate 3 (voices & music)** is a placeholder everywhere: gates summary says "Weeks 4–6", detail page says the same, no approval path. Voice/music *display* exists (detail page audio players) but no *selection/approval* workflow.
- **Render pipeline does not exist**: no plan/render/jobs endpoints, no workers, no progress SSE, no export. The detail page says so honestly.
- **Writing/gates data is device-local** in the web app (localStorage); Supabase mode lists projects remotely but merges counts from the local mirror. Full remote persistence needs the API live.
- **Project Memory** (pgvector table exists) has no UI and no endpoints.
- **Libraries stay client-side constants**: library rows with NULL `project_id` have no RLS path yet (noted in `lib/supabase.ts`).
- **HTTP-level API tests skip in this VM** (no PyPI/fastapi); business logic is fully covered by stdlib tests. CI must run the HTTP suite.
- **No 3D / Post Studio / prompt bar / mixer / composer** — Phases 2–4 work, not Phase 1.
- **Hero landing branch is separate**: `hero-landing` (build `5ee42cc`) is merged to main at `e0cb93c`; the landing lives on `/` in main.

### Missing vs. directive §6 nav (the Phase 1 gap)
No dedicated routes or nav entries for: **Storyboard** (shot grid — data exists, no page), **Characters** (only as gates step 1), **Scene Library** (only as gates step 2), **Voice & Music** (only as detail-page display), **Production** (no render/progress page at all), **Final Films** (no Ready-films view; `/movies` filter covers it only incidentally). **Story & Screenplay** exists as two pages (write + review) with no single hub. This is exactly what Phase 1 builds.

## 7. Reusable components (for the rebuild)

- **CSS system in `globals.css`**: `.page`, `.card`, `.btn` (+`.secondary`/`.small`), `.pill` (status, text-never-colour-alone), `.choice`, `.field`, `.chips`/`.chip`, `.steps`/`.step`, `.kv`, `.bar`, `.notice`, `.empty`, `.stills`, `.hero-dark` + demo player, `.bottomnav`. All pages share these classes — re-skinning the tokens re-skins the app.
- **lib functions**: `reviewSummary`, `gateStatus`, `ensureDemoData/loadProjectData`, `stillUrl/audioUrl/videoUrl`, `mmss`, `STATUS_LABELS`.
- **Patterns**: 3-step wizards (write/new/gates), P2 login, P3 home, P4 chips, P5 cards, P6 detail — all per `~/workspace/design-templates/TEMPLATES.md`.

## 8. Risks

1. **Token re-skin blast radius.** Every page shares `globals.css` variables; changing `--accent` from `#5b4bc4` (purple) to champagne gold re-skins the landing hero gradient, pills, buttons and links at once. Must verify the landing still reads as premium after the change.
2. **Dark-only theme.** The directive (§4) is cinematic dark; current CSS ships a light default + dark media query. Moving to dark-by-default changes the signed-in pages' look wholesale — verify contrast (gold on near-black ≥ 4.5:1 for text) and the light-theme users lose nothing (there is no theme toggle today).
3. **Sidebar vs. 390px.** A desktop sidebar must collapse cleanly; the existing fixed `.bottomnav` (3 items) must be replaced, not stacked, or pages get double nav + double bottom padding.
4. **Deploy script file list is manual.** `scripts/deploy_vercel.py` `FILES` enumerates every shipped file; new pages/components **must** be added or the Preview will 404 them (and `NEXT_PUBLIC_MEDIA_BASE` must stay set on the project).
5. **Demo media is 79 MB in `public/demo`** and is *not* uploaded by the deploy script — Preview depends on the GitHub-raw media base. If that env var is ever removed, all stills/audio/video 404 (QA B1, Dec 8).
6. **localStorage is the source of truth in demo mode.** The rebuild must not change storage keys (`s2s.*`) or the demo project id (`demo-four-gitas`); existing users' projects, drafts and gate state must survive the re-skin.
7. **Gate 3 / render honesty.** New Production and Voice & Music pages must show the real state (locked / not built) and never imply rendering works.
8. **No new Many Gitas media.** Reuse only existing S1–S4 stills/videos; no renders, cuts, FLUX, or BFL credits (user stopped Dec 8).

## 9. Regression baseline (before rebuild)

- `pytest apps/api/tests`: **42 passed, 1 skipped** (Dec 9, 2026, this VM).
- `npm run build`: running at audit time; result recorded in the QA report.
- Existing routes: 10 (listed §2). All must still 200 after the rebuild.
