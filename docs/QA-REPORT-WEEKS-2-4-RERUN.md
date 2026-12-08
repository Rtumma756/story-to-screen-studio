# QA Report — Story-to-Screen Studio, Weeks 2–4 Fix Round (Re-QA)

**Date:** Dec 8, 2026 · **Scope:** branch `weeks-2-4-writing-gates` (fix-round commits
`5ace724` + `6772401`, on top of build commits `cdefeba` + `0163cf9`, off `main`
b842ecc), new preview deployment `dpl_HwX8PNN9DpvxZ8VKrGvsZNdZaFHQ`
(https://story-to-screen-studio-d7nief9ph-rtumma756.vercel.app). Production is still
`main` b842ecc / deployment `dpl_DTURXMipGCrPz14Hx24TZgE5nvi9`.

**Verdict: SHIP** — the fix round closes the original report's condition in full:
B1 (the blocking defect) is fixed in both engines with a regression test, the suite
is green at 42 passed / 1 skipped, B2 is fixed in both engines, and B3–B9 are all
fixed as claimed. The branch may merge. One low-severity residual from B3's edge
(R1, below) is disclosed, degenerate-input only, and does not block the merge.
**Handover still requires the already-owed live-browser UAT tap-through and the
user's phone test** — those were never part of this branch verdict and remain open.

> **Independence note (read first):** this is an **independent re-QA pass** by an
> agent that did not build or fix this work. Every check below was re-run cold from
> my own evidence: the pytest suite, direct Python runs of the service/store
> (including my own B1 repro, B2 sweep, B3 repro + edge, B4 checks), a compiled-TS
> harness of `mockgen.ts` + `writing.ts` (full demo-mode E2E: generate → review →
> Gate 1 → Gate 2, plus B1/B2/B3/B4/B6 in the web engine), a fresh `npm run build`,
> a local production smoke test, and live curls against the new preview and
> production (including the served JS chunks). The fixer's claims in
> `docs/WEEKS-2-4-NOTES.md` ("Fix round" section) were used only as expected
> values to check against. Nothing was taken from the fixer's notes as proof.

## Per-bug re-verification

| Bug | Claim | My result | My evidence |
|-----|-------|-----------|-------------|
| B1 (MEDIUM, blocking) | `approve_gate` checks review for BOTH gates + Gate 1 before Gate 2, both engines; regression test reproduces QA's exact proof | **PASS — fixed, both engines** | Python, my own run: generate 300 s → link all 60 shots → `approve_gate(2)` refuses ("Every scene must be accepted…", 0 accepted); accept all 7 → `approve_gate(2)` refuses ("Gate 1 … must be approved before Gate 2"); lock looks → approve Gate 1 → approve Gate 2 succeeds; Gate 1 alone also refuses pre-review. TS harness, same flow: identical refusals and approvals (`linkMatchingStills` → 60 linked → refuse → accept all → refuse on ordering → approve 1 → approve 2). Regression test `test_gates.py::test_gate2_approval_requires_review_and_gate1` exists and passes in the suite. |
| B2 (LOW) | Min runtime 30 s → 60 s, both engines; degenerate `[15,15,0]` unreachable | **PASS — fixed, both engines** | Python sweep 60–600 s (every integer): no scene/shot ≤ 0 s, every total matches the target, every shot inside its scene window. 30/44/45/59 s rejected at API validation ("Length must be between 60 seconds and 60 minutes"). TS sweep identical: 60–600 pass, 30/45/59 rejected with the same message. |
| B3 (LOW) | Imported SHOT durations scaled down proportionally (min 1 s, half-up rounding, both engines); QA repro now `[14,1]`, total 15 | **PASS for the QA repro; residual edge R1 remains** | Python + TS, QA repro (60 s + 5 s in a 15 s scene): both give `[(S1-01, 0, 14), (S1-02, 14, 1)]`, total 15. Test `test_writing.py::test_import_shot_durations_never_overflow_scene` asserts exactly this. See R1 for the disclosed edge case. |
| B4 (LOW) | No-op / same-value character update keeps a locked look; only a real change unlocks | **PASS — fixed, both engines** | Python: lock look → `update_character(key, {})` keeps `locked=True`; same-value look keeps `locked=True`; changed look sets `locked=False`. TS `updateCharacter`: identical three outcomes. Test `test_gates.py::test_noop_character_update_keeps_locked_look` passes. |
| B5 (LOW, cosmetic) | Dead `review_state === "regenerated"` pill branch removed | **PASS** | Grepped `apps/web/app/movies/[id]/review/page.tsx`: no `regenerated` pill remains (only remaining occurrence is the error string "That scene could not be regenerated."). Diff confirms the one-line removal. |
| B6 (LOW) | Web `linkShotStill` validates the still exists (library `stillById` or project uploads) | **PASS — fixed in the web engine** | TS harness: `linkShotStill(data, shot, 'no-such-still')` throws "Still 'no-such-still' was not found in the library or your uploads."; linking `lib-still-s1-1` succeeds. Mirrors the Python check (which was already correct). |
| B7 (LOW) | Write wizard save-and-resume (`s2s.write-draft.v1.<project-id>`, empty-draft guard, "Your earlier draft was restored" notice, cleared once written) | **PASS in code; live round-trip NOT tested** | Read the diff + full page: `draftHasContent` guard (idea/text non-empty or step > 1), save-on-change effect, restore-on-mount with `resumed` notice, `removeItem` on successful write. Served write-page chunk on the new preview contains both "Your earlier draft was restored" and "s2s.write-draft.v1". A real leave-and-return round-trip needs a browser — see Blocked items. |
| B8 (LOW, display) | My Movies merges on-device mirror counts into Supabase-mode rows | **PASS in code; live Supabase behaviour NOT verified** | Diff read: `movies/page.tsx` merges `readProjects()` mirror `scene_count`/`shot_count`/`word_count` into remote rows by id, with the full-remote-persistence caveat still stated in the comment. Live check needs a Supabase account + seed — see Blocked items. |
| B9 (LOW, docs) | `POST /stills:generate` added to `docs/API.md` "Not yet built" list | **PASS** | `docs/API.md:54`: "`POST /projects/{id}/stills:generate` — regenerate a still (Weeks 8–10, with real image generation; plan §5 lists it alongside link-still and upload, which are built)". |
| — | Regression: pytest 42 passed / 1 skipped; npm build clean, 10 routes; TS/Python agreement re-verified | **PASS** | My own runs: `PYTHONPATH=$HOME/.local/lib/python3.12/site-packages:apps/api python3 -m pytest apps/api/tests -q` → **42 passed, 1 skipped in 0.50 s** (skip is still `test_api_http.py`, fastapi absent here). Fresh `npm run build`: clean, **10 routes** (`/`, `/signin`, `/movies`, `/movies/[id]`, `/movies/[id]/write`, `/movies/[id]/review`, `/movies/[id]/gates`, `/new`, `/settings`, `/_not-found`). TS/Python 300 s Spiritual case: identical durations `[39,39,43,47,47,43,42]`, 7 scenes / 60 shots. |

## New findings

### R1 — LOW (residual from B3) — a scene with more explicit SHOT lines than its duration in seconds still totals over the window (both engines)
- **Location:** `apps/api/app/services/writing.py::_shots_for_scene` and
  `apps/web/lib/mockgen.ts::shotsForScene` (the B3 scaling code).
- **Repro (my run, both engines):** import a 15 s scene with 20 explicit shots of
  5 s each → every shot is floored at 1 s, total **20 s**, last shot ends at 20 s
  against a scene end of 15 s — the same overflow class B3 fixed, narrowed to
  this degenerate input. The fixer disclosed this edge in `WEEKS-2-4-NOTES.md`
  ("the 1 s floor wins over the window there"); I verified it exists exactly as
  described. The regression test covers only the 2-shot QA repro, not this edge.
- **Judgment:** not blocking. The input is absurd on its face (20 shots in 15 s
  cannot each be ≥ 1 s and fit), and the 1 s floor is a deliberate choice. The
  honest completion would be to grow the scene duration to fit the stated shots
  (the alternative fix the original report suggested) or to document this edge
  as accepted. Recommend either before the import path is ever user-facing at
  scale; do not hold the merge for it.

### N1 — Nit — `docs/QUALITY-BAR.md` regression-suite note still says 38 passed
- The suite is now **42 passed, 1 skipped**; the note at `QUALITY-BAR.md:65`
  ("38 passed, 1 skipped") was not updated by the fix round. One-line staleness;
  fix on merge.

## Other checks (my own runs)

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | Plan §10 done-when still met | **PASS** | Plan §10 (Weeks 2–4): "A project can be written or imported, fully reviewed, and passed through Gates 1–2 with no rendering possible before acceptance." My TS E2E harness ran exactly that flow (generate → review → Gate 1 → Gate 2 approved, render still blocked by Gate 3 per the green suite's `render_blocked` assertions). |
| 2 | Demo-mode E2E shape (TS engine) | **PASS** | Full flow in my harness: 7 scenes / 60 shots, 60 linked by `linkMatchingStills`, 3 mock-cast characters, Gates 1+2 approved in order. Demo seed gate state (31 missing, S5-01…S7-09) still asserted by the green suite (`test_demo_seed_gate_state`). |
| 3 | Live media (regression vs original QA) | **PASS** | `raw.githubusercontent.com/…/apps/web/public/demo/stills/s1-3.png` → **200, 904,539 bytes**; `demo/audio/narration-en-s1.mp3` → **200, 583,245 bytes**; `demo/videos/hero-1-opening.mp4` → **200, 5,091,921 bytes**; `demo/videos/hero-5-hermitage.mp4` → **200, 12,670,323 bytes** — all exact matches to the original QA report. |
| 4 | Weeks 1–2 regressions | **PASS (code-level)** | `pauseOtherMedia` still present in `movies/[id]/page.tsx`; New Movie wizard `draftHasContent` guard intact (`new/page.tsx:36,100-112`); suite green including seed/store/router tests. |
| 5 | New preview serves the fix-round code | **PASS** | New preview `https://story-to-screen-studio-d7nief9ph-rtumma756.vercel.app`: all 10 routes 200. Served JS chunks contain the fix strings: gates chunk has "Gate 1 (character stills) must be approved" and "Length must be between 60 seconds"; write chunk has "Your earlier draft was restored" and "s2s.write-draft.v1". |
| 6 | Production unchanged | **PASS** | Production `https://story-to-screen-studio-rtumma756.vercel.app`: the 3 new routes **404**, all old routes 200 — still the b842ecc build. |
| 7 | No merge to main, no production deploy | **PASS** | `git branch --merged main` lists only `main`; `main` is at b842ecc. No deploy touched production. |
| 8 | Diff scope (fix round only) | **PASS** | `git show 5ace724 --stat`: 11 files, +295/−21, all within the QA list (B1–B9 code + tests + API.md + notes). `6772401` touches only `.deploy-refs-preview.json` (file-hash manifest; write page 10,560 → 13,172 bytes, movies 5,813 → 6,565, review 10,073 → 10,001 — consistent with the fixes). Nothing outside the QA list changed. |
| 9 | Secrets / paid code | **PASS** | Grepped the fix-round diff for `sk-…`, `ghp_…`, `AKIA…`, `postgres://…:…@`, JWT-shaped tokens: **no hits**. Grepped for stripe/openai/anthropic/replicate/runway/elevenlabs/gpu/cuda: **no hits**. No new dependencies. |
| 10 | Seed-track files stay out of the branch | **PASS** | `git status`: `M docs/SUPABASE-SETUP.md`, `?? docs/ASSET-UPLOAD-MANIFEST.md`, `?? scripts/generate_seed_sql.py`, `?? scripts/seed.sql` — all uncommitted, none in `git diff main...weeks-2-4-writing-gates --name-only`. (Note: `docs/QA-REPORT-WEEKS-2-4.md` — the original QA report — is likewise untracked in the working tree, not part of the branch.) |
| 11 | Local smoke | **PASS** | `next start` on the fresh build: **12/12 → 200** (all 10 routes + `/demo/screenplay.json` + `/demo/stills/s1-3.png` + `/manifest.json`). |

## Regression counts

- **pytest: 42 passed, 1 skipped in 0.50 s** (re-run by me; the skip is
  `test_api_http.py`, fastapi absent in this shell — same as every prior report).
  Was 38 passed, 1 skipped; +4 new tests
  (`test_gate2_approval_requires_review_and_gate1`,
  `test_noop_character_update_keeps_locked_look`,
  `test_mock_generation_never_produces_zero_duration_scenes`,
  `test_import_shot_durations_never_overflow_scene`).
- **npm build: clean, 10 routes.** Local smoke: **12/12 → 200**.
- TS/Python engine agreement: re-verified on the 300 s Spiritual case (identical
  durations, counts) plus B1/B2/B3/B4/B6 in both engines — no divergence found.
- No regressions found against the original QA report's verified items.

## Blocked / not tested

- **Live-browser UAT and the user's phone test: NOT TESTED.** This subagent has no
  live browser. The 390 px fit of the write/review/gates pages and the tap-through
  behaviours (write → review → gates on a real device, file upload, select-driven
  still linking, step navigation, B7 leave-and-return round-trip) are unobserved.
- **FastAPI HTTP suite: BLOCKED (environment, not code).** `tests/test_api_http.py`
  (including the 4 new endpoint tests) skips here — no PyPI access, fastapi cannot
  be installed. It must run green in CI or on a machine with the API deps before
  the API is called fully verified. The business logic it covers is stdlib-only
  and was verified directly.
- **Supabase-mode live behaviour: NOT VERIFIED.** I verified the B8 merge code and
  that the preview serves Supabase-mode copy, but sign-up/sign-in, remote
  create/list, and the demo project appearing after the seed are untested live —
  no account, no seed in the DB. The seed application is a separate browser task,
  not done. Demo-mode flow was verified end to end from my own TS harness instead.
- **Full remote persistence of writing/gates data: OWED (later step).** Needs the
  API live (`NEXT_PUBLIC_API_URL` is still absent); writing/gates data lives
  on-device in this phase, by design. B8 fixes only the card display.

## Condition for ship (precise) — MET

The original report's condition was: (1) fix B1 (refuse Gate 2 — and Gate 1 —
while review is incomplete; refuse Gate 2 before Gate 1), (2) add a regression
test asserting both refusals, (3) re-run the pytest suite green, (4) fix B2 in
the same round; B3–B9 fix-or-defer with a note. All four are met, and B3–B9 are
all fixed with no defers. **Verdict: SHIP — the branch may merge.** The
remaining gates to handover are the ones that were already owed: live-browser
UAT tap-through and the user's phone test.
