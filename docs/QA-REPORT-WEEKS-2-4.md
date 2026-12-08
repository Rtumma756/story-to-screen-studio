# QA Report — Story-to-Screen Studio, Weeks 2–4 Writing + Gates

**Date:** Dec 8, 2026 · **Scope:** branch `weeks-2-4-writing-gates` (commits `cdefeba` +
`0163cf9`, off `main` b842ecc), preview deployment `dpl_BvS4kbhikxG8o6LU8eXj3Bb9fM8x`
(https://story-to-screen-studio-d7pl3p29w-rtumma756.vercel.app). Production is still
`main` b842ecc / deployment `dpl_DTURXMipGCrPz14Hx24TZgE5nvi9`.

**Verdict: CONDITIONAL SHIP** — the Weeks 2–4 done-when is met in the only live path
(the web demo-mode engine, which is what the preview actually runs): a project can
be written or imported, fully reviewed, and passed through Gates 1–2, with rendering
locked until all three gates pass. The regression suite is green, the build is clean,
and the preview serves the new code. One real defect keeps it conditional (B1, below):
the **Python API's `approve_gate(2)` does not enforce the scene-review rule** the
builder claims is enforced "server-side too" — Gate 2 can be approved before any scene
is accepted and before Gate 1. The API is not deployed anywhere yet, so nothing live
is affected, but the branch must not merge until B1 is fixed, covered by a regression
test, and the suite re-run green. B2 (degenerate 30 s scene, both engines) should ride
the same fix round. B3–B9 are non-blocking.

> **Independence note (read first):** this report is an **independent QA pass** by an
> agent that did not build this work. Every check below was re-run cold from my own
> evidence: the pytest suite, direct Python runs of the service/store, a compiled-TS
> harness of `mockgen.ts` + `writing.ts` (including a full demo-mode end-to-end flow),
> a fresh `npm run build`, a local production smoke test, and live curls against the
> preview and production deployments (including the served JS chunks). The builder's
> claims in `docs/WEEKS-2-4-NOTES.md` were used only as expected values to check
> against; every one that I confirmed is marked with the evidence, and the two that
> failed (B1, B2) are called out. Nothing was taken from the builder's notes as proof.

## Headline findings

1. **B1 (MEDIUM) — API Gate 2 approval bypasses scene review.** `Project.approve_gate`
   (`apps/api/app/store.py`) checks `all_scenes_accepted` only when `gate == 1`. I
   verified directly: generate a screenplay, link every shot to a still, call
   `approve_gate(2)` — it returns `gate2.approved: True` with `all_scenes_accepted:
   False` and Gate 1 still unapproved. The web engine (`apps/web/lib/writing.ts`,
   `approveGate`) refuses both gates until review is complete, so the two engines
   **diverge** on the rule the builder claims is enforced server-side. The plan §5
   rule is "Project cannot advance until all scenes are accepted."
2. **B2 (LOW) — 30–44 s runtimes produce a degenerate final scene, in both engines.**
   `_scene_durations` floors every scene at 15 s, then absorbs rounding into the last
   scene: at 30 s the scenes are `[15, 15, 0]` — a 0-second scene with 3 zero-duration
   shots. Verified in Python and in the compiled TS engine. The web UI only offers
   60/180/300/600 s, so this is reachable only via direct API/engine call — latent,
   not live.
3. Everything else the builder claimed checks out, including the parts most likely to
   be hand-waved: the TS and Python engines agree **exactly** (7 scenes / 60 shots /
   125 words for the 300 s Spiritual case, identical durations, starts, cast and
   locations across all 6 genres), the demo seed's Gate 2 state is exactly 31 missing
   shots (S5-01…S7-09), and the preview serves the new code (not the old production
   build) while production is unchanged.

## Results table

| # | Check | Result | Evidence (my own run) |
|---|-------|--------|-----------------------|
| 1 | Regression suite green | **PASS** | `PYTHONPATH=$HOME/.local/lib/python3.12/site-packages:apps/api python3 -m pytest apps/api/tests -q` → **38 passed, 1 skipped in 0.39 s** (same command the builder cites; the skip is still `test_api_http.py`, fastapi absent here). Was 19 passed in Weeks 1–2; +19 new passing tests. |
| 2 | New tests assert the done-when, not just happy paths | **PASS** | Read `test_writing.py` (11 tests) + `test_gates.py` (8 tests) in full: contiguous timeline totalling the target, determinism, runtime scaling, genre cast/location change, verbatim import, edit-never-auto-accepts, regenerate scoping, gate refusal naming the missing items, demo seed gate state (31 missing), Gate 3 refusal, lock-requires-look, edit-unlocks, upload validation. The 4 new HTTP tests in `test_api_http.py` cover the same flows end to end (skipped here, fastapi absent). Gap: no test asserts Gate 2 refuses before review — that is exactly B1. |
| 3 | Mode A mock generation (Python) | **PASS** | Direct runs: 300 s → 7 scenes, 60 shots, durations `[39,39,43,47,47,43,42]`, starts contiguous from 0, total 300; 60 s → 3 scenes / 12 shots; 600 s → 8 scenes / 96 shots; all 6 genres change cast + locations (e.g. Sci-fi cast Narrator/Pilot/Scientist). Deterministic across runs. $0, no provider calls anywhere in the code. |
| 4 | Mode A mock generation (TS twin) agrees with Python | **PASS** | Compiled `apps/web/lib/mockgen.ts` with `tsc` and ran it in node: identical counts, durations, starts, word count (125), cast and locations for 300/60/600 s and all 6 genres; deterministic; review state machine identical (accept → edit → "edited", regenerate scopes to one scene, timeline stays 300). |
| 5 | Mode B import preserves structure/words | **PASS** | Both engines, same sample text: 2 scenes ("The Old House", "The Garden"), first line verbatim ("The house had been empty for years."), `SHOT 1 … (6s)` → `S1-01`, 6 s, text kept; genre notes added as notes only; `full_text` byte-identical to input; no headings → 1 scene; empty text → plain-words error. |
| 6 | Scene review state machine | **PASS** | Python + TS harness: accept one → others pending, `can_advance` false, summary names pending orders `[2..7]`; edit → `edited`, never auto-accepts; regenerate scene 2 → scenes 1 and 3 keep title + `accepted`, scene 2 returns to `pending`, timeline total still 300; accept all → `can_advance` true. |
| 7 | Gate 1 (Character Bible, locked looks) | **PASS** | 5 characters (`Narrator, Krishna, Arjuna, Uddhava, Avanti Brahmin (Bhikshu)`) in `seed/libraries/characters.json` and mirrored in `apps/web/lib/libraries.ts`; lock requires a look first; editing a locked character unlocks it (both engines); Gate 1 approval verifies all locked and refuses naming who is missing. Demo project: 5/5 locked from the start. |
| 8 | Gate 2 (Scene Library, shot→still linking) | **PASS** | 5 locations + 11 stills in `seed/libraries/locations.json`, mirrored in `lib/libraries.ts`. Demo seed: Gate 2 missing = exactly **31** shots, first `S5-01`, last `S7-09` (verified in Python and in the TS demo flow); 33 approved Part 1 shots pre-linked. `link_shot_still` validates shot + still exist (Python) and sets `source_status: approved`; uploads ≤ 2 MB, `data:`-only, rights record `creator-owned upload`. Web "Link matching stills" linked all 60 shots of a fresh project by location. |
| 9 | Gate approval refuses while review incomplete (web) | **PASS** | TS `approveGate` refuses Gates 1 and 2 pre-review; demo project Gate 1 refused pre-review, approved after all 7 scenes accepted. Review page: "Continue to Gates" is a disabled button whose title/message names the waiting scenes. |
| 10 | Gate approval refuses while review incomplete (API) | **FAIL — B1** | Gate 1 refuses correctly; **Gate 2 does not**: `approve_gate(2)` succeeded with zero scenes accepted and Gate 1 unapproved (see Headline finding 1). `apps/api/app/store.py::approve_gate` checks review only for `gate == 1`. No test covers it. |
| 11 | No rendering before acceptance | **PASS** | No render pipeline exists and none was added (diff contains no render/job code). Detail page, gates summary (step 3) and `GET /gates` all report `render_blocked: true` with the plain-words reason; `approve_gate(3)` raises "Gate 3 … arrives in Weeks 4–6" (Python test + code). Full TS E2E: after Gates 1+2 approved, `renderBlocked` still true, reason names Gate 3 only. |
| 12 | Data layer — Supabase mode vs demo mode | **PASS (code + bundle only; live NOT verified)** | Read `apps/web/lib/supabase.ts` (167 lines, plain `fetch`, no new dependency): Auth (`/token`, `/signup`, email-confirmation case in plain words), PostgREST list/create with RLS bearer token, session in localStorage; `isSupabaseConfigured()` gates it, demo localStorage mode untouched when unset. Sign-in page shows "Studio sign-in / Create an account" in Supabase mode (confirmed in the preview's served HTML). **Live Supabase behaviour (sign-up, remote create/list, seed) was NOT verified** — no account, no seed in the DB; see Blocked items. |
| 13 | 15 new API endpoints | **PASS** | Counted in the routers: `routers/writing.py` 6 (generate, import, review, accept, edit, regenerate) + `routers/gates.py` 9 (locations, characters GET/POST/PATCH/lock-look, link-still, assets upload, gates GET/approve) = 15; all listed in `docs/API.md`; both routers registered in `main.py` (version bumped 0.1.0 → 0.2.0). HTTP tests for them exist (skipped here). |
| 14 | Web build, 10 routes | **PASS** | Fresh `npm run build` in `apps/web`: compiled clean, TypeScript clean, **10 routes** (`/`, `/signin`, `/movies`, `/movies/[id]`, `/movies/[id]/write`, `/movies/[id]/review`, `/movies/[id]/gates`, `/new`, `/settings`, `/_not-found`). |
| 15 | Local smoke | **PASS** | `next start` on the fresh build: **12/12 → 200** (all 10 routes + `/demo/screenplay.json` + `/demo/stills/s1-3.png` + `/manifest.json`). |
| 16 | Preview serves the NEW code | **PASS** | Preview `https://story-to-screen-studio-d7pl3p29w-rtumma756.vercel.app`: all 10 routes 200. Served JS chunks contain the new code: "Approval gates", "Link matching stills", "Character Bible", "lib-still-s1-1". Sign-in page serves Supabase-mode copy. |
| 17 | Production unchanged | **PASS** | Production `https://story-to-screen-studio-rtumma756.vercel.app`: the 3 new routes **404** ("This page could not be found"), all old routes 200 — still the b842ecc build. No merge to `main` (`git branch --merged main` lists only `main`; `main` is at b842ecc). |
| 18 | Demo-mode E2E (TS engine, my own harness) | **PASS** | Node harness over the compiled `writing.ts` + `mockgen.ts` with stubbed localStorage/fetch: Mode A with the builder's exact inputs → 7 scenes / 60 shots / 125 words → review → Gate 1 (lock 3 looks) → Gate 2 (auto-link 60) → approved, render still blocked by Gate 3; edit-unlocks verified. Demo project: 7 scenes / 64 shots, 5/5 locked, Gate 2 names 31 missing (S5-01…S7-09), Gate 1 approvable after review, Gate 2 approvable after linking the 31. Mode B import: 2 scenes, words verbatim, 5 Bible characters. |
| 19 | Weeks 1–2 regressions | **PASS** | Seed integrity, store isolation, Mock Router $0 — all still covered by the green suite. Live media (B1 fix) still holds: the app-emitted `raw.githubusercontent.com/…/apps/web/public/demo/stills/s1-3.png` → **200, 904,539 bytes**; audio `narration-en-s1.mp3` → **200, 583,245 bytes**; hero videos `hero-1-opening.mp4` → **200, 5,091,921 bytes**, `hero-5-hermitage.mp4` → **200, 12,670,323 bytes** (exact sizes from the prior QA report). Wizard Cancel still a plain link, B6 `draftHasContent` guard intact (`new/page.tsx:36,100-112,291-294`); single-track `pauseOtherMedia` + `preload="metadata"` intact; "+ New Movie" still gated on `visible.length > 0`. (The direct Vercel paths `/demo/stills/…` 404 on both preview and production — by design; the binaries are not in the deployment, the app emits the raw.githubusercontent URLs.) |
| 20 | QA #14 (library NULL-project RLS) | **PASS (mitigation confirmed)** | Migration `001_init.sql` untouched by the branch (0 files changed under `infra/`). Libraries stay client-side constants: `apps/api/app/services/libraries.py` docstring states it, `seed/libraries/*.json` is the canonical source, web mirrors in `lib/libraries.ts`. Documented in `libraries/README.md` and `WEEKS-2-4-NOTES.md`. |
| 21 | Secrets / paid code | **PASS** | Grepped the branch diff (code only, excluding `docs/`) for `sk-…`, `ghp_…`, `AKIA…`, `postgres://…:…@`, JWT-shaped tokens: **no hits**. Grepped for stripe/openai/anthropic/replicate/runway/elevenlabs/gpu/cuda: no hits (only "Studio" false positives on `udio`). No new dependencies (`package.json`/`package-lock.json` unchanged apart from deploy-refs). No provider / Stripe / GPU / premium / cloning / generative-music code. |
| 22 | Template conformance (code-level) | **PASS with note** | Write + gates pages follow W4 (3-step wizard: step indicator with the current step named, one step per screen, primary CTA labelled with the next step, Back preserves, Cancel link). Review uses the P6 detail pattern (accordion scenes, labelled pills, progress bar) and P5 list rows; gates step 2 uses cards + selects. Touch targets: `.btn` min-height 52 px, fields 52 px. One W4 deviation: the write wizard has no save-and-resume for in-progress idea/text (B7, LOW). 390 px fit is code-level only — see Blocked items. |
| 23 | Diff scope | **PASS with note** | `git diff main...weeks-2-4-writing-gates --stat`: 39 files, +4,811/−202, all within Weeks 2–4 scope (writing/gates code, 3 new pages, Supabase layer, libraries seed + mirrors, API docs, QUALITY-BAR rows 13–21, deploy script preview support) — **except** the two prior-phase QA report files bundled into `cdefeba` (see Scope note S1). The seed-track files (`docs/SUPABASE-SETUP.md` changes, `docs/ASSET-UPLOAD-MANIFEST.md`, `scripts/generate_seed_sql.py`, `scripts/seed.sql`) are **uncommitted in the working tree and NOT part of this branch** — confirmed: they do not appear in the branch diff. |

## Bugs found

### B1 — MEDIUM — API Gate 2 approval bypasses scene review (and Gate 1)
- **Location:** `apps/api/app/store.py`, `Project.approve_gate` (~line 150). The
  `all_scenes_accepted` check is inside `if gate == 1`; Gate 2 goes straight to the
  completeness check. The web twin (`apps/web/lib/writing.ts::approveGate`) checks
  review for both gates — the engines diverge.
- **Repro (my run):** create project → `generate_screenplay` → link all 60 shots to
  `lib-still-s1-1` → `approve_gate(2)` → returns `gate2.approved: True`,
  `all_scenes_accepted: False`, `gate1.approved: False`.
- **Impact:** a project can record Gate 2 approved before its scenes are accepted
  and before Gate 1 — the "passed through Gates 1–2" claim would be false for that
  project. No rendering leak (Gate 3 still blocks render), and the API is not
  deployed anywhere yet, so nothing live is affected. But it directly contradicts the
  builder's claim of server-side enforcement.
- **Fix:** in `approve_gate`, check `all_scenes_accepted` before the gate branch (both
  gates), and require Gate 1 approved before Gate 2. Add a regression test in
  `tests/test_gates.py`: link all stills with zero scenes accepted → `approve_gate(2)`
  raises; approve Gate 2 without Gate 1 → raises. **Blocking: must be fixed + green
  re-run before merge.**

### B2 — LOW — 30–44 s runtimes produce a degenerate final scene (both engines)
- **Location:** `apps/api/app/services/writing.py::_scene_durations` and the identical
  logic in `apps/web/lib/mockgen.ts`. Every scene is floored at 15 s, then rounding is
  absorbed into the last scene: at 30 s the scenes are `[15, 15, 0]` — a 0-second
  scene with 3 zero-duration shots (verified in both engines). 31–44 s give a last
  scene shorter than the 15 s floor (e.g. 40 s → last scene 10 s).
- **Fix:** raise the minimum runtime to 60 s in validation (matching the UI's smallest
  option), or scale the weights instead of flooring when the runtime is small.
  Recommend fixing in the same round as B1 — it is a few lines in both engines, plus
  a test asserting no scene or shot is ever 0 s for any accepted runtime.

### B3 — LOW — Imported explicit SHOT durations can overflow the scene window (both engines)
- **Location:** `apps/api/app/services/writing.py::_shots_for_scene` and the TS twin.
  Stated shot durations are kept verbatim while the scene duration is derived from
  speech (15 s floor). Repro: `SHOT 1 … (60s)` + `SHOT 2 … (5s)` in a 15 s scene →
  S1-01 runs 0–60 s and S1-02 60–63 s, overlapping scene 2 (which starts at 15 s).
- **Fix:** clamp/scale stated shot durations so the shots total the scene duration, or
  grow the scene duration to fit the stated shots. Add a test asserting shot windows
  never exceed their scene's window.

### B4 — LOW — A no-op character update unlocks a locked look (both engines)
- **Location:** `apps/api/app/store.py::update_character` and
  `apps/web/lib/writing.ts::updateCharacter`. Both set `locked = False` whenever the
  update function is called, even when nothing changed. Repro (Python): lock a look,
  call `update_character(key, {})` → `locked` is now False. In the UI, clicking Save
  on a locked character with no edits unlocks it.
- **Fix:** only unlock when at least one field value actually changed.

### B5 — LOW (cosmetic) — Review page checks a `review_state` no engine ever sets
- **Location:** `apps/web/app/movies/[id]/review/page.tsx` — the pill renders
  "Regenerated — accept again" when `review_state === "regenerated"`, but both
  engines set a regenerated scene to `"pending"`. The branch is dead; a regenerated
  scene shows "Waiting". Fix: drop the `"regenerated"` case (or set that state in the
  engines — do not do both).

### B6 — LOW — Web `linkShotStill` does not validate the still exists
- **Location:** `apps/web/lib/writing.ts::linkShotStill` accepts any `stillId` string;
  the Python `Project.link_shot_still` checks the library + uploads and raises. The
  UI only offers real stills via `<select>`, so this is latent. Fix: mirror the
  Python check.

### B7 — LOW — Write wizard has no save-and-resume for in-progress inputs
- **Location:** `apps/web/app/movies/[id]/write/page.tsx`. TEMPLATES.md W4 requires
  "leaving midway must offer save-and-resume, stated explicitly". The New Movie wizard
  has it (B6 guard); the write wizard does not — Cancel (or leaving) discards the
  typed idea / pasted text. Fix: persist the wizard draft to localStorage like the
  New Movie wizard, or explicitly note the deviation.

### B8 — LOW — Supabase mode: My Movies cards show 0 scenes/shots after writing
- **Location:** `apps/web/lib/supabase.ts::rowToSummary` hard-codes `scene_count: 0,
  shot_count: 0`; the movies page lists from the remote rows, while the real counts
  live only in the localStorage mirror updated by the write page. Cosmetic; full
  remote persistence of writing/gates data is already owed as a later step (needs the
  API live).

### B9 — LOW (docs) — `POST /stills:generate` is neither built nor listed as not-yet-built
- **Location:** `docs/API.md`. Plan §5 lists `POST /stills:generate` (regenerate a
  still) alongside link-still and upload; the branch implements the other two. The
  "Not yet built" list in `docs/API.md` does not mention it, so it is silently
  missing rather than deferred. Fix: add it to the not-yet-built list (Weeks 8–10,
  with real image generation) or implement it. The §10 done-when does not require
  still regeneration, so this is documentation only.

## Scope note

**S1 — The branch bundles prior-phase QA report files.** `cdefeba` rewrites
`docs/QA-REPORT-WEEKS1-2.md` (main's builder self-verification report → the
independent QA version: NO SHIP on B1, then CONDITIONAL SHIP after the fix) and adds
`docs/QA-REPORT-UAT-FIXROUND.md`. Neither file is a Weeks 2–4 deliverable. The content
is the correct record (the independent QA reports supersede the builder's
self-verification on `main`), so merging them is not wrong — but the parent should
know the branch is not purely Weeks 2–4 code, and these files were committed by the
builder, not by the QA agents who wrote them.

## Regression counts

- **pytest: 38 passed, 1 skipped** (re-run by me; the skip is `test_api_http.py`,
  fastapi absent in this shell — same as every prior report).
- Weeks 1–2 baseline was 19 passed, 1 skipped; the suite grew by the 19 new
  passing tests (`test_writing.py` + `test_gates.py`).
- **npm build: clean, 10 routes** (was 7). Local smoke: **12/12 → 200**.
- TS/Python engine agreement: verified independently on 300/60/600 s × 6 genres +
  import + review state machine — identical counts, durations, starts, word counts,
  cast and locations.
- No regressions found against the Weeks 1–2 QA baseline (seed, router, store,
  live media, wizard Cancel/B6, single-track playback, button dedupe).

## Blocked / not tested

- **Live-browser UAT and the user's phone test: NOT TESTED.** This subagent has no
  live browser. The 390 px fit of the three new pages is code-level only (same
  `.page`/`.card`/`.btn` system as the verified Weeks 1–2 pages; touch targets
  52 px; no fixed widths in the new pages except a 72 px still thumbnail). The
  tap-through behaviours — write → review → gates on a real device, file upload,
  select-driven still linking, step navigation — are unobserved.
- **FastAPI HTTP suite: BLOCKED (environment, not code).** `tests/test_api_http.py`
  (including the 4 new endpoint tests) skips here — no PyPI access, fastapi cannot
  be installed. It must run green in CI or on a machine with the API deps before the
  API is called fully verified. The business logic it covers is stdlib-only and was
  verified directly.
- **Supabase-mode live behaviour: NOT VERIFIED.** The preview builds in Supabase
  mode (env vars set project-wide); sign-in needs a real account and My Movies lists
  from the (currently empty) database. I verified the code, the build, and that the
  preview serves Supabase-mode copy — but sign-up/sign-in, remote create/list, and
  the demo project appearing after the seed are untested live. The seed application
  is a separate browser task, not done. Demo-mode flow was verified end to end from
  my own TS harness instead.
- **Full remote persistence of writing/gates data: OWED (later step).** Needs the API
  live (`NEXT_PUBLIC_API_URL` is still absent); writing/gates data lives on-device in
  this phase, by design.

## Condition for ship (precise)

1. Fix **B1**: `apps/api/app/store.py::approve_gate` must refuse Gate 2 (and Gate 1)
   while scene review is incomplete, and refuse Gate 2 before Gate 1 is approved.
2. Add a regression test in `apps/api/tests/test_gates.py` asserting both refusals.
3. Re-run the pytest suite green (38+ passed, 1 skipped) — the HTTP suite still
   owes its CI run.
4. B2 should be fixed in the same round (both engines + a no-zero-duration test);
   B3–B9 may be fixed or explicitly deferred with a note.

After that, the remaining gates to handover are the ones that were already owed:
live-browser UAT tap-through and the user's phone test.
