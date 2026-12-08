# Weeks 2–4 — Writing + Gates (builder notes for QA)

**Branch:** `weeks-2-4-writing-gates` (off `main` b842ecc) · **Date:** Dec 8, 2026 ·
**Scope:** plan §10 Weeks 2–4 only. Done-when: "A project can be written or
imported, fully reviewed, and passed through Gates 1–2 with no rendering
possible before acceptance."

> This is the builder's own notes, not a QA verdict. Independent QA and
> live-browser UAT follow separately. Nothing here is presented as shipped.

## What was built (per scope item)

1. **Mode A mock generation** — `apps/api/app/services/writing.py`
   (`generate_mock_screenplay`) + `apps/web/lib/mockgen.ts` (in-browser twin).
   Canned, deterministic, $0: 300 s → 7 scenes, 60 shots, contiguous timeline
   totalling the runtime target; 60 s → 3 scenes; 600 s → 8 scenes. Same
   shape as the demo seed (scenes with order/title/visual/camera/lines;
   shots with number/duration/type/speaker/text/source_status). Genre
   changes cast, locations and moods (6 genres). Verified: TS and Python
   engines agree exactly on the same inputs (7 scenes / 60 shots / 125
   words for the 300 s Spiritual test case).
2. **Mode B import** — same two engines (`import_screenplay`). Parses SCENE /
   INT. / EXT. / markdown headings, `SPEAKER:` lines and `SHOT n … (6s)`
   lines into the same scene/shot model. Scenes, order and words are kept
   verbatim; only genre depth/pacing notes are added (flagged as notes).
   No headings → one scene. Empty text → plain-words error.
3. **Scene review** — web `/movies/[id]/review`, API review endpoints.
   Every scene: Accept, Edit inline (title/visual/lines), Regenerate.
   Edit never auto-accepts; regenerate changes only that scene (accepted
   scenes elsewhere untouched, timeline stays contiguous). "Continue to
   Gates" is disabled until all scenes are accepted, and names the waiting
   scenes. The API enforces the same rule server-side (gate approval
   refuses while review is incomplete).
4. **Gate 1 — Character stills** — web `/movies/[id]/gates` step 1, API
   characters endpoints. Character Bible defaults are the 5 demo
   characters (`seed/libraries/characters.json`, mirrored in
   `apps/web/lib/libraries.ts`). Pick / edit / add custom / pick from the
   Bible; each character gets a locked look (`locked_reference` stored once,
   reused in every shot). Editing a locked character unlocks it — it must
   be locked again. Gate 1 approval verifies every character is locked.
5. **Gate 2 — Scene stills** — gates step 2, API link-still endpoint.
   Scene/Location Library: 5 built-in locations (battlefield, forest,
   palace, ashram, night sky) + 11 demo stills
   (`seed/libraries/locations.json`, mirrored in `lib/libraries.ts`).
   Every shot links to a still (library, "link matching stills" by
   location, or a ≤ 2 MB upload kept on-device in demo mode). A shot with
   no linked still blocks the gate and the UI names the missing shots.
   Demo project: the 33 approved Part 1 shots link to their stills; the
   31 planned S5–S7 shots are the named blockers.
6. **Data layer** — `apps/web/lib/supabase.ts` implements the promise in
   `lib/store.ts:6`: when `NEXT_PUBLIC_SUPABASE_URL` (+ anon key) is set,
   sign-in goes through Supabase Auth and My Movies lists from PostgREST;
   when unset, the existing demo localStorage mode works untouched. No new
   dependency (plain fetch). API: plan §5 routers for this phase
   (`routers/writing.py`, `routers/gates.py`; see `docs/API.md`). Mock
   Model Router unchanged ($0). Demo-mode labelling kept everywhere.
7. **No rendering before acceptance** — no render pipeline exists and none
   was added. The detail page, gates summary and `GET /gates` all report
   rendering locked until all three gates pass, with the plain-words
   reason. Gate 3 is refused by the API (Weeks 4–6).

## How to test it (for QA)

- **Web (demo mode, no backend needed):** sign in with any email → New
  Movie → create → the wizard now goes to **Write the screenplay**. Mode A:
  idea "A quiet monk discovers the hardest battle is inside his own mind.",
  Spiritual storytelling, Serene, 5 min → Write → review page shows 7
  scenes, 60 shots. Accept scenes one by one (Edit one, Regenerate one —
  accepted scenes must stay accepted) → Continue to Gates. Gate 1: give
  each mock character a look, lock it, approve. Gate 2: "Link matching
  stills", then link the rest by hand, approve. Step 3: render is locked
  with the reason (Gate 3, Weeks 4–6). Mode B: paste the sample in the
  write page's placeholder and import — 2 scenes, words verbatim.
  **Note:** this is the local/demo-mode path. The preview deployment runs
  in Supabase mode (env vars are set project-wide) — there, sign up first,
  then test the same flow with a freshly created movie; the demo project
  appears only after the seed is applied (separate browser task).
- **Demo project:** open The Many Gitas → Writing & gates card → Review
  (7 scenes pending) → Gates. Gate 1 is complete (looks locked) but not
  approved until the review is done. Gate 2 names exactly 31 missing
  shots (S5-01…S7-09).
- **API:** `PYTHONPATH=$HOME/.local/lib/python3.12/site-packages:apps/api
  python3 -m pytest apps/api/tests -q` → **38 passed, 1 skipped**
  (the skip is still `test_api_http.py` — fastapi absent here, runs in CI).
  New: `test_writing.py` (12), `test_gates.py` (7), HTTP tests for the new
  endpoints in `test_api_http.py` (4, skipped here).
- **Web build:** `npm run build` in `apps/web` — clean, 10 routes
  (`/movies/[id]/write`, `/review`, `/gates` added). Local smoke
  (`next start`): all 10 routes + `/demo/screenplay.json` → 200.

## Known limitations (not defects for this phase)

- **QA #14 (carried over):** library assets with NULL `project_id` have
  no RLS path in `001_init.sql` — library defaults stay client-side
  constants (`seed/libraries/` shape) rather than DB rows. The migration
  was not changed; a public-read policy for NULL-project library rows is
  still owed before libraries move to the DB.
- **Two engines, one shape:** demo mode runs the TS engine in the browser;
  the API runs the Python engine. They are verified to agree on counts
  and shape (see "What was built" §1), but they are separate
  implementations — a future change must land in both or the web must
  switch to API calls once the API is deployed (it is not deployed
  anywhere yet).
- **Supabase path — NEW REALITY (concurrent workstream, Dec 8 evening):**
  a Supabase project now EXISTS (`vsagjeusteqjjdovhlji`,
  `https://vsagjeusteqjjdovhlji.supabase.co`, migration applied, private
  `assets` bucket) and `NEXT_PUBLIC_SUPABASE_URL` +
  `NEXT_PUBLIC_SUPABASE_ANON_KEY` are set on the Vercel project for **all
  targets** (per `docs/SUPABASE-SETUP.md`, updated by that workstream —
  NOT committed in this branch). Consequences:
  - `lib/supabase.ts` is code-complete and type-checked, but was never
    exercised against a live DB from here (no anon key, no auth user, no
    seed in this shell). Demo mode is the only proven path.
  - Any deployment built from this branch (including the preview) runs in
    **Supabase mode**, because the env vars are set project-wide. Sign-in
    then needs a real account — a sign-up form was added to the sign-in
    page for Supabase mode (with the email-confirmation case handled in
    plain words) — and My Movies lists from the database, which is empty
    until the seed is applied (separate browser task). The demo project
    does not appear in the preview until the seed lands; the writing/gates
    flow is fully testable there with a freshly created movie (remote
    create + local mirror for the write/review/gates pages).
  - Full remote persistence of writing/gates data (screenplay, scenes,
    gates in the DB) is still owed — it needs the API live
    (`NEXT_PUBLIC_API_URL` is still absent) and is a later step.
- **Uploads are demo-only:** ≤ 2 MB, stored as data URLs in memory
  (API) / localStorage (web). No Storage bucket yet (Weeks 6–8).
- **No live-browser UAT and no phone test yet** — this subagent has no
  live browser. The 390px fit of the three new pages is code-level only
  (same `.page`/`.card`/`.btn` system as the verified Weeks 1–2 pages).
- **FastAPI HTTP suite still skips here** (fastapi not installed, no PyPI
  access) — must run green in CI before the API is called fully verified.

## Fix round (Dec 8, 2026) — closes the independent QA verdict (CONDITIONAL SHIP)

Independent QA (`docs/QA-REPORT-WEEKS-2-4.md`) found one blocking defect (B1)
and eight non-blocking ones (B2–B9). All nine are fixed on this branch — no
defers. Regression suite: **42 passed, 1 skipped** (was 38 + 1; +4 new tests).
Web build clean, 10 routes. TS/Python engines re-verified to agree exactly
(300 s Spiritual case still 7 scenes / 60 shots / 125 words, durations
`[39,39,43,47,47,43,42]`; B1/B3/B4/B6 checks run against the compiled TS
engine too). Nothing here is presented as shipped — independent re-QA follows.

- **B1 (MEDIUM, blocking) — FIXED.** `Project.approve_gate` (`apps/api/app/store.py`)
  now checks `all_scenes_accepted` for BOTH gates and requires Gate 1 approved
  before Gate 2. Mirrored in the web engine (`apps/web/lib/writing.ts::approveGate`,
  which already checked review for both gates but not the Gate 1 ordering).
  Regression test `test_gates.py::test_gate2_approval_requires_review_and_gate1`
  reproduces QA's exact proof (link all 60 shots, zero scenes accepted → refuse;
  all accepted, Gate 1 unapproved → refuse; approve in order → both approve).
- **B2 (LOW) — FIXED.** Minimum runtime raised 30 s → 60 s in validation in both
  engines (matching the UI's smallest option), so the degenerate `[15, 15, 0]`
  final scene is unreachable. Test `test_writing.py::test_mock_generation_never_produces_zero_duration_scenes`
  sweeps 60–600 s: every scene/shot > 0 s, totals match, shots stay inside
  their scene.
- **B3 (LOW) — FIXED.** Imported explicit SHOT durations that overflow the scene
  window are now scaled down proportionally (min 1 s each, half-up rounding in
  both engines so the twins agree) in both `writing.py::_shots_for_scene` and
  `mockgen.ts::shotsForScene`; the last shot absorbs rounding. QA repro
  (60 s + 5 s in a 15 s scene) now gives `[14, 1]`, total 15. Test added.
  Edge: a scene with more explicit shots than its duration in seconds (e.g.
  20 shots in a 15 s scene) keeps every shot ≥ 1 s but can total over the
  window — the 1 s floor wins over the window there.
- **B4 (LOW) — FIXED.** `update_character` (Python) and `updateCharacter` (TS)
  only unlock a locked look when at least one field value actually changed;
  a no-op save or a same-value save keeps the lock. Test added.
- **B5 (LOW) — FIXED.** Dropped the dead `review_state === "regenerated"` pill
  branch on the review page — neither engine ever sets that state (regenerated
  scenes return to `"pending"` and show "Waiting").
- **B6 (LOW) — FIXED.** Web `linkShotStill` now validates the still exists in
  the library (`stillById`) or the project's uploads, mirroring the Python
  check. The gates page only ever offers real stills, so no flow changes.
- **B7 (LOW) — FIXED.** The write wizard now saves its draft to localStorage
  (`s2s.write-draft.v1.<project-id>`) on every change — same pattern and
  empty-draft guard as the New Movie wizard — restores it on return with a
  "Your earlier draft was restored" notice, and clears it once the
  screenplay is written. Cancel/leaving no longer discards the typed idea
  or pasted text.
- **B8 (LOW) — FIXED (display).** My Movies now merges the on-device mirror's
  scene/shot/word counts (updated by the write page) into Supabase-mode rows
  when listing, so cards show the real numbers on the device where the
  writing happened. Full remote persistence of writing/gates data is still
  owed as a later step (needs the API live) — this fixes only the card display.
- **B9 (LOW, docs) — FIXED.** `POST /stills:generate` is now listed in
  `docs/API.md`'s "Not yet built" list (Weeks 8–10, with real image generation).

## What was NOT done

- No merge to `main`; no production deploy (production stays on b842ecc).
  A **preview** deployment was created for QA (see commit message / refs).
- No Supabase project created by this work (one was created by a
  concurrent setup workstream during this session — see "Known
  limitations"; its files, `docs/SUPABASE-SETUP.md` changes and
  `scripts/seed.sql` / `scripts/generate_seed_sql.py` /
  `docs/ASSET-UPLOAD-MANIFEST.md`, are deliberately NOT committed in this
  branch); no other project touched.
- No real LLM/provider, Stripe, GPU workers, premium video, voice cloning,
  or generative music — all post-MVP. No paid keys, no spending.
- No Gate 3 (voices/music), render pipeline, plan/cost, jobs, Post Studio,
  memory, or exports — later phases.
- No changes to the Weeks 1–2 verified behaviours except: the New Movie
  wizard now routes to `/write` after creating (was: project detail), and
  the project detail page gains the Writing & gates card. The demo
  screenplay, stills, audio, hero videos and QA-verified flows are untouched.
