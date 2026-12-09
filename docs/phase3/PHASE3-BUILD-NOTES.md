# Phase 3 Build Notes — Production workspace (rebuild-premium)

**HEAD:** `9cce5fe` · **Preview:** https://story-to-screen-studio-kyskmtrb7-rtumma756.vercel.app
**Deployment:** `dpl_GhZYeYB32mV7asWzGtTVUH5TBxG8` (READY) · **Production untouched** (main / `dpl_8AJf1ASrY2PLDwowzgwv8e4iE78n`).

## What was built (all on real data, no new backend)

1. **Project dashboard** (`/movies/[id]`) — resume-where-you-left-off (next step computed
   from real review/gate state), production journey checklist, storyboard progress
   (accepted/total) and audio progress (scenes with shipped narration / total scenes),
   render status, latest output (demo: 5 hero clips + 11 stills).
2. **Story & Screenplay Studio** (`/movies/[id]/story`, new) — concept/premise, story
   structure (acts are a reading aid from scene position, labelled as such), scene
   breakdown with full dialogue/narration, character voice/personality, version
   history honestly marked "not recorded yet".
3. **Storyboard Studio** (`/movies/[id]/storyboard`, upgraded) — visual timeline (segments
   sized by scene duration, tap to jump), per-scene detail (camera, lighting/atmosphere,
   action, characters present, lines), scene reorder (persisted via new `moveScene` in
   lib/writing.ts — swaps order, remaps shots, recomputes timeline), shot inspector.
   Stills labelled 2D references; 3D preview is Phase 4.
4. **Character Studio** (`/movies/[id]/characters`, new) — full workspace on the Gate 1
   flows (edit / lock / add / add-from-Bible), real scene appearances from dialogue
   lines (narrator 37 lines/7 scenes, krishna 5/4, arjuna 2/2, uddhava 2/2, bhikshu 8/1).
   Animation refs + 3D viewer honestly marked Phase 4 / not built.
5. **Scene Library** (`/movies/[id]/library`, new) — 5 locations, 11 library stills with
   per-shot reuse listed, uploads; shared DB-backed library honestly not built.
6. **Voice & Music** (`/movies/[id]/voices`, upgraded) — per-scene audio timeline (EN/HI
   narration timings from voice-options.json, music assignment from music.json roles:
   S1–3+S7 Krishna Flute, S4–5 Inspiring Krishna Light, S6 near-silence), real volume
   sliders, voice-consistency cast table. Gate 3 picks stay disabled (Weeks 4–6).
   Narration audio ships for scenes 1–4 only (EN+HI); scenes 5–7 show timings + honest
   "no audio file yet".
7. **Production** (`/movies/[id]/production`, upgraded) — production timeline, per-shot
   generation status, warnings with next-step links, jobs/failed-jobs honestly none,
   export-readiness checklist. Render stays locked; no fake progress or estimate.
8. **Final Films** (`/movies/films`, upgraded) — cinema-style cards, per-film next step,
   demo-preview card; honestly empty (no film rendered yet).

Nav: AppShell "Story & Screenplay" → `/story`, "Characters" → `/characters`,
"Scene Library" → `/library`; gates wizard still the approval path, and a gates page
on step 1/2 still lights the matching nav item. Deploy script FILES extended for the
3 new pages. No changes to hero/landing 3D code, main, production, DB schema, or media.

## Self-test evidence (builder — NOT a QA verdict)

- `npm run build`: green; 16 routes (3 new: story, characters, library).
- `pytest apps/api/tests` (venv): **52 passed** — matches the Phase 2 baseline, no regression.
- Local `next start`: all 16 routes **200**.
- Preview live: `/` + all 8 Phase 3 workspaces **200**; pages serve real Next.js
  shell + JS chunks. Client-rendered content (behind demo sign-in) was NOT verified
  by curl — needs the live-browser pass.
- One build failure found and fixed by the builder: AppShell header comment orphaned
  by the nav edit (commit `f13c048`).

## Known limitations / honest gates

- Version history (screenplay + characters): not recorded anywhere yet; edits
  overwrite the working copy. The DB `versions` table exists but has no API/UI.
- Gate 3 approval, render pipeline, jobs/retries, export, sound effects, voice
  mixer/cloning, shared cross-project library: not built (Weeks 4–8 / Post Studio).
- Acts in the Story hub are derived by position, not stored story structure.
- Audio progress counts shipped narration files only; scenes 5–7 have no audio yet.
- Scene reorder is web-local (localStorage); it does not touch the hosted DB.

## What independent QA should focus on

- Sign in as demo, open each of the 8 workspaces on the Preview: real data renders,
  no dead links, 390px zero overflow, tablet + desktop clean.
- Storyboard reorder: move a scene, reload — order, timeline and shot times persist;
  shot inspector opens/closes; Gate 2 links still work.
- Character Studio: edit a locked character (unlocks), re-lock, add a character,
  add from Bible; Gate 1 approval still verifies correctly.
- Voices: play EN/HI narration (S1–4), move a volume slider (real volume change),
  one-track-at-a-time pause; Gate 3 buttons remain disabled with the real reason.
- Production warnings + export checklist match the film's actual state; render stays locked.
- Regression: hero/landing unchanged; `/movies`, `/new`, `/settings`, `/signin`,
  write/review/gates flows untouched and working.
