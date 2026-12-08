# QA Report — UAT Fix Round, Story-to-Screen Studio Weeks 1–2

**Date:** Dec 8, 2026 (afternoon) · **Scope:** re-verification of the UAT fix
round only — commit `b842ecc` on `main` ("Fix UAT Weeks 1–2 round…"), live
production deployment `dpl_DTURXMipGCrPz14Hx24TZgE5nvi9`,
https://story-to-screen-studio-rtumma756.vercel.app.

**Verdict: CONDITIONAL SHIP** — every fix in the round is verified in source
and in the live production bundle, with byte-exact live media checks; the
regression suite and a fresh build are green; no secrets or paid-provider
code were introduced; no new bugs were found. The condition is the same one
carried by every prior report: the live-browser UAT tap-through and the
user's phone test are still **NOT TESTED** (this subagent has no live
browser), and the actual tap-through behaviours behind these fixes —
Cancel→return resume round-trip, two-track overlap, duration display,
button overlap at 390px — are therefore code-and-bundle-verified only, not
observed. The FastAPI HTTP suite and Supabase migration execution remain
**BLOCKED** as before (unchanged, not part of this round).

> **Independence note:** this pass was run cold by an agent that did not
> build or fix this work. Every claim below was re-checked by re-running the
> suite, rebuilding, re-reading the diff, and fresh curls against the live
> site and its live JS bundles. The fixer's claimed byte sizes were used only
> as expected values to check against; every one matched. Nothing was taken
> from the fixer's report as evidence.

## Per-fix verdicts

| # | Claimed fix | Re-QA result | Evidence |
|---|-------------|--------------|----------|
| 1 | Wizard Cancel preserves the draft; draft still clears on Create; B6 guard (`draftHasContent`) | **FIXED — verified in source + live bundle** | Diff `apps/web/app/new/page.tsx`: Cancel is now a plain `<a href="/movies">` with no `onClick`/`removeItem`; `create()` still calls `removeItem(DRAFT_KEY)` (`:149`). Save effect writes only when `draftHasContent(draft)` is true, otherwise `removeItem`s the key; resume effect sets `resumed` only when `draftHasContent(d)` (`:99`). Live `/new` chunk `20k_09bx47ekp.js`: `k(a)?setItem:removeItem` (the gate is in the bundle), Create path `removeItem` then push to `/movies/${id}`, Cancel anchor is a bare `href` link with no handler (the chunk's 3rd `removeItem` is a session/logout helper in `store.ts`, different key). `s2s.new-draft.v1` ×1, "Draft resumed" ×1 in the chunk. |
| 2 | Single active playback; all audio `preload="metadata"` | **FIXED — verified in source + live bundle** | Diff `apps/web/app/movies/[id]/page.tsx`: `pauseOtherMedia` queries `document.querySelectorAll("audio, video")` and pauses every element except the one that fired `onPlay`; wired on all 5 `<audio>` elements and the hero `<video>`; all 5 audio changed `preload="none"` → `preload="metadata"`. Live detail chunk `2yb_4wtjc8bwv.js`: `"audio, video"` ×1, `metadata` ×6 (5 audio + 1 video), `preload…none` ×0. |
| 3 | Button dedupe: sticky "Back to My Movies" removed; list "+ New Movie" gated on `visible.length > 0` | **FIXED — verified in source + live bundle** | Diff: sticky `btnrow` (`position: sticky, bottom: 72`) deleted from the detail page; the two remaining "Back to My Movies" buttons are in mutually exclusive branches (error state `:78`, non-demo empty state `:129`) — at most one can render. List page btnrow now renders only when `visible.length > 0`, so the empty-filter state shows exactly one New Movie button (the empty-state one). Live detail chunk: `sticky` ×0, `bottom:72` ×0, "Back to My Movies" ×2 (the two exclusive branches). Live list chunk `00u-ev_742fib.js`: "+ New Movie" ×1, "New Movie" ×3 total (empty-state button + gated btnrow + bottom-nav link). |
| 4 | Hero videos playable (5 mp4s copied byte-identical; `videoUrl()`; `<video controls preload="metadata" poster>` per hero video) | **FIXED — verified live, byte-exact** | `md5sum`: all 5 files in `apps/web/public/demo/videos/` are byte-identical to `seed/demo-four-gitas/assets/`; directory holds exactly the 5 hero files — the test clip (`test-clip-s2-2-draft.mp4`) is **not** included, and its `raw.githubusercontent…/demo/videos/` URL returns **404** as it should. Live `raw.githubusercontent.com` URLs all **200** with exact sizes: hero-1 **5,091,921** · hero-2 **10,878,900** · hero-3 **7,709,129** · hero-4 **9,595,179** · hero-5 **12,670,323**. Live detail chunk contains `` `${c()}/demo/videos/${a}` `` (`videoUrl`, same `mediaBase()` as stills/audio) and the `NEXT_PUBLIC_MEDIA_BASE` URL is in the bundle (B1 still holds). Live `/demo/stills.json` lists 5 `hero_videos`; source renders one `<video controls preload="metadata" poster={…}>` per entry with the same `onPlay` pause handler. |
| 5 | B6 re-verified: phantom "Draft resumed" | **CONFIRMED EXPLAINED + CLOSED** | The bug **did exist** in the prior build: `git show b842ecc^:apps/web/app/new/page.tsx` has the save effect writing the draft unconditionally on mount (`setItem` with default/empty values) and the resume effect calling `setResumed(true)` unconditionally — so merely visiting `/new` wrote an empty draft and the next visit showed "Draft resumed". The fix closes both halves (write gate + notice gate), and the save effect's `removeItem` branch also cleans up a phantom draft written by the old build on the next visit. The two-visit scenario itself was not observed in a browser (no live browser here), but the mechanism is fully closed in code and present in the live bundle. |

## Regression re-run (fresh, this round)

- **pytest:** `PYTHONPATH=$HOME/.local/lib/python3.12/site-packages:apps/api python3 -m pytest apps/api/tests -q` → **19 passed, 1 skipped in 1.08s**, exit 0 — identical to both prior rounds (the 1 skip is still `test_api_http.py`, fastapi absent).
- **`npm run build`** (fresh, `apps/web`): compiled clean, TypeScript clean, 7/7 static pages, same 7 routes (`/`, `/_not-found`, `/movies`, `/movies/[id]`, `/new`, `/settings`, `/signin`).
- **Local production smoke** (`next start`, port 3104, stopped afterwards): `/`, `/movies`, `/new`, `/movies/demo-four-gitas`, `/settings`, `/demo/screenplay.json` (39,355 B), `/demo/videos/hero-1-opening.mp4` (5,091,921 B), `/demo/stills/s1-3.png` (904,539 B) all **200** with exact sizes.
- **Live routes:** `/`, `/signin`, `/movies`, `/new`, `/movies/demo-four-gitas`, `/settings`, `/manifest.json` (350 B), `/demo/screenplay.json` (39,355 B) all **200**.
- **Fix-round diff scope:** `git diff b842ecc^ b842ecc --stat` — 9 files, +89/−32: `apps/web/app/movies/[id]/page.tsx`, `apps/web/app/movies/page.tsx`, `apps/web/app/new/page.tsx`, `apps/web/lib/seed.ts`, and the 5 hero mp4s. Nothing else changed. The two uncommitted modifications in the working tree (`apps/web/.deploy-refs.json`, `docs/QA-REPORT-WEEKS1-2.md`) pre-date this pass and were not touched by it; the deploy-refs SHAs match the working-tree files (this deployment's refs).
- **Secrets:** `git show b842ecc` grepped for `sk-…`, `ghp_…`, `AKIA…`, `postgres://…:…@` — no hits.
- **No real provider / Stripe / GPU / premium / cloning / generative-music code:** diff grepped for `stripe|openai|anthropic|replicate|runway|elevenlabs|gpu|cuda` — no hits. No new dependencies.
- **B1 still holds:** the live detail chunk contains the `NEXT_PUBLIC_MEDIA_BASE` value (`https://raw.githubusercontent.com/Rtumma756/story-to-screen-studio/main/apps/web/public`), and the stills/audio/video URL builders all derive from it.

## New bugs found

None. One observation, not a defect: `stills.json` marks hero-2 and
hero-3 as "kept as reference" (removed/replaced in later Part 1 rounds),
yet they are presented alongside the other three as hero videos. The detail
page is transparent about it — the figcaption appends the full role text
for those two ("Hero video — removed from Part 1 round 8… kept as
reference") — so no change is needed; it is a content choice, recorded
here only so it is not mistaken for a labelling bug later.

## Blocked / not tested (unchanged)

- **Live-browser UAT tap-through — NOT TESTED.** The behaviours this round
  fixes can only be *observed* in a real browser: Cancel → return and see
  the draft resume (and no phantom notice on a clean visit); start narration
  then a music track and confirm the first pauses; confirm durations show
  up front; confirm no button overlap at 390px; confirm a hero video
  actually plays with its poster. Curl + bundle inspection proves the code
  and the bytes serve, not that the page behaves. This is the principal
  remaining gate for this round.
- **User phone test (real Safari, 390px) — NOT TESTED.** Owed by the user;
  final check per standing rules.
- **FastAPI HTTP suite — BLOCKED.** `test_api_http.py` still skips here
  (fastapi absent, no PyPI access). Must run green in CI or a machine with
  the API deps.
- **Supabase migration execution — BLOCKED.** No Supabase project exists;
  migration reviewed only, never executed live. Untouched by this round.
- **Known limitations carried over unchanged:** RLS library NULL-project gap
  (original report #14); voice options 2–3 mock by design; demo sign-in
  accepts any email + 6+ char password by design.

## Release recommendation

**CONDITIONAL SHIP** for the UAT fix round on deployment
`dpl_DTURXMipGCrPz14Hx24TZgE5nvi9` (commit `b842ecc`). All five fixes are
verified in source and in the live production bundle, the live hero videos
serve byte-exact, the regression suite and build are green, and no secrets
or paid-provider code were introduced. Conditions before presenting the
round as finished:

1. Run the live-browser UAT tap-through covering this round's behaviours
   (wizard Cancel/resume round-trip incl. the clean-visit no-notice case,
   two-track overlap, durations, 390px button layout, hero video playback)
   — the one verification this re-QA could not perform.
2. User phone test in real Safari.
3. FastAPI HTTP suite green in CI, and the Supabase project/migration step,
   remain separate follow-ups as before.

**Counts for this round: 5 fixes verified (5) · 0 new bugs · pytest 19 passed / 1 skipped · build clean, 7 routes · live routes 8/8 200 · live hero videos 5/5 200 with exact sizes · test clip correctly 404.**
