# QA Report — Story-to-Screen Studio Rebuild Phase 3 (INDEPENDENT)

**Date:** Dec 9, 2026 · **QA agent:** Independent QA subagent (did not build Phase 3; fresh pass, no code modified)
**Branch:** `rebuild-premium` @ `341f2e2` (5 Phase 3 commits on Phase 2 @ `f00d124`: `3cbc7ed`, `db5f6b5`, `f13c048`, `9cce5fe`, `341f2e2`)
**Preview:** https://story-to-screen-studio-kyskmtrb7-rtumma756.vercel.app — deployment `dpl_GhZYeYB32mV7asWzGtTVUH5TBxG8` (per build notes; see N4)
**Builder's notes re-verified:** `docs/phase3/PHASE3-BUILD-NOTES.md` — every claim below was checked independently, not taken on trust.

## Verdict: CONDITIONAL SHIP

Everything verifiable without a live browser passed on re-check, including both regression suites, which I re-ran myself. **No hard fails, no High or Critical bugs.** The condition is the same as Phase 1's: **live-browser UAT by an agent with browser control (sign-in flow, all 8 workspaces tap-through, storyboard reorder persistence across reload, character edit→unlock→re-lock, audio playback + real volume change, Gate 1 approval, 390px + desktop visual check) plus the user's phone test.** Do not merge to main or deploy to production until those are done.

This report closes the independence gap for the static/live-fetch checks only, not the live-browser UAT gap. Rendered content behind demo sign-in could not be verified by curl (see Limitations) — those checks are marked NOT TESTED, not passed.

## What was checked (independent)

### 1. Production / main untouched — PASS
- `main` HEAD is still `e0cb93c`; merge-base of `main` and `rebuild-premium` is `e0cb93c`; the branch adds only its Phase 1–3 commits.
- Production probe: `https://story-to-screen-studio-rtumma756.vercel.app/movies/demo-four-gitas/story`, `…/characters`, `…/library` all return **404** — the new routes are not on production.
- `docs/QA-REPORT-PRODUCTION-MERGE.md` is absent from the branch (`git ls-files`) and from the working tree — not re-added.

### 2. Regression suites — PASS (re-run by me, not copied)
- `apps/api/.venv/bin/python -m pytest apps/api/tests -q`: **52 passed, 1 warning** — matches the builder's claim exactly.
  - Note for the record: system `python3` (no fastapi) gives **42 passed, 1 skipped** — the 10 HTTP tests skip without fastapi, which is the same documented skip as the Phase 1 baseline. The 52 figure is only reproducible in the project venv; it is correct, not inflated.
- `npm run build` in `apps/web` on branch `rebuild-premium`: **green, 16 routes** — 3 new (`story`, `characters`, `library`) plus the 13 from Phase 2. Route table from the build output confirms all 16.
- Phase 3 diff touches **no** API code, no DB schema, no auth, no storage keys, no hero/landing code, and none of the write/review/gates pages — the only existing page changed is the project dashboard (`[id]/page.tsx`, additive cards only).

### 3. Live Preview routes — PASS (19/19, re-fetched)
All returned **200** on the Preview: `/`, `/signin`, `/movies`, `/movies/demo-four-gitas`, `…/story`, `…/storyboard`, `…/characters`, `…/library`, `…/voices`, `…/production`, `/movies/films`, `…/write`, `…/review`, `…/gates`, `/new`, `/settings`, `/demo/screenplay.json`, `/demo/voice-options.json`, `/demo/music.json`.
- The three new routes returning 200 on the Preview while 404ing on production proves the Preview deployment contains Phase 3 code.

### 4. AppShell nav re-route — PASS (code + diff)
- "Story & Screenplay" → `/movies/[id]/story` (was `/review`; `/review` and `/write` still light the item), "Characters" → `/movies/[id]/characters` (was `/gates?step=1`), "Scene Library" → `/movies/[id]/library` (was `/gates?step=2`). A gates page open on step 1/2 still lights the matching nav item (active function kept).
- All 10 nav labels intact; every film-scoped href resolves to a real route or falls back to `/movies` (the picker) when no film is in context. No dead links found in the Phase 3 pages; every `Link`/`href` target is a route that exists (verified against the build route table) or an in-page anchor (`#scene-N`, `/#demo-player`).

### 5. Project dashboard (`/movies/[id]`) — PASS (source + data)
- Resume-where-you-left-off is computed from real state (`reviewSummary` + `gateStatus` + screenplay presence) with the correct priority order (write → review → Gate 1 → Gate 2 → Gate 3). Each journey stage links to its real workspace.
- Audio progress: `narrationShipped` counts `audio_files` keys on the reference voice — verified `voice-options.json` has 4 keys (scenes 1–4) for all 3 options, so "4 of 7 scenes have narration audio" is correct.
- Latest output: "5 hero preview clips … and 11 approved scene stills" — verified against `stills.json` (`hero_videos: 5`, `stills: 11`).

### 6. Story & Screenplay (`/movies/[id]/story`) — PASS (source + data)
- Concept/premise, genre/tone/audience/runtime from the real screenplay; scene breakdown renders full dialogue/narration lines per scene; character voice/personality section uses real appearances (see §9).
- Acts are labelled as a derived reading aid ("not stored data") in both the code comment and the rendered copy — honest. Version history honestly says no versions are recorded yet and edits overwrite the working copy.
- All edit paths are links to the existing Write/Review pages; nothing here pretends to edit.

### 7. Storyboard + reorder (`/movies/[id]/storyboard`) — PASS (source; live persistence NOT TESTED)
- `lib/writing.ts` `moveScene` read in full and verified correct: the two scenes swap `order`; shots are remapped **before** the swap in a single pass over `sp.shots` (each shot visited once, `a.order`/`b.order` unchanged during the loop, so no double-remap); scenes re-sort; scene `start_s`/`end_s` and shot `start_s` are recomputed from durations. Shots carry no `end_s` field (checked in `screenplay.json`), so nothing is left stale.
- Wired to real controls: "↑ Move earlier" / "↓ Move later" buttons per scene, disabled at the ends; errors surface via the existing error slot; on success it calls `saveProjectData` → `window.localStorage.setItem` (verified at `writing.ts:62-63`) and shows a confirmation notice.
- Timeline segments sized by `duration_s` (`flexGrow`), tap-to-jump anchors `#scene-N`; shot inspector opens/closes with real shot data (type, duration, start time, camera, dialogue, still status). Stills labelled 2D references; 3D preview honestly marked Phase 4.
- Reload persistence of the reorder is code-verified only — a live reload test needs the browser (see Not tested).

### 8. Character Studio (`/movies/[id]/characters`) — PASS (source; live tap-through NOT TESTED)
- Edit → unlock → re-lock uses the pre-existing `updateCharacter` (verified `writing.ts:201-216`: only a real change unlocks a locked look, clearing `locked_reference`) and `lockCharacterLook`; add-character and add-from-Bible call the pre-existing `addCharacter` / `addBibleCharacter`. Gate 1 approval itself still lives on the gates page (unchanged flow; `gateStatus` requires every character locked — verified `writing.ts:322-328`).
- Appearances recomputed independently from `screenplay.json`: narrator **37 lines / 7 scenes**, krishna **5 / 4**, arjuna **2 / 2**, uddhava **2 / 2**, bhikshu **8 / 1** — exact match to the builder's claim. Character Bible keys (`narrator`, `krishna`, `arjuna`, `uddhava`, `bhikshu`) match the speaker keys `characterAppearances` derives, so the join is sound.
- Animation refs + 3D viewer honestly marked Phase 4 / not built; version history honestly says earlier looks are not kept.

### 9. Scene Library (`/movies/[id]/library`) — PASS (source + data)
- 5 locations and 11 library stills — counted from `lib/libraries.ts` (11 still entries, 5 location entries); per-still reuse lists real shots via `scene_still_id`; location filter chips and per-location "show stills" buttons are wired state, not links to nowhere. Uploads section reads the film's real uploads; shared DB-backed library honestly marked not built.

### 10. Voice & Music (`/movies/[id]/voices`) — PASS (source + live media; playback NOT TESTED)
- Audio files resolve from the GitHub-raw media base: `narration-en-s1.mp3` **200, 583,245 B** (byte-identical to Phase 1 QA's figure), `narration-hi-s4.mp3` **200, 960,045 B**, `track-buildup-inspiring-krishna-light.mp3` **200, 4,897,645 B**; `narration-en-s5.mp3` and `narration-hi-s7.mp3` **404** — scenes 5–7 honestly have no audio file, and the page says exactly that while still showing the measured timings (EN/HI timings for S1–7 present in `voice-options.json`).
- `MUSIC_BY_SCENE` matches `music.json` role text exactly: Krishna Flute S1–3 + S7, Inspiring Krishna Light S4–5, S6 near-silence (gain 0.05, no track). The third track (`indian-meditations`, `file: null`) is honestly shown as an alternate with no audio file.
- Volume sliders are real: `onChange` sets `audio.volume = v / 100` on the element (code-verified); one-track-at-a-time pause via `pauseOtherMedia` on `onPlay`. Both Gate 3 "Choose" buttons are `disabled` with a `title` giving the real reason ("Gate 3 … arrives in Weeks 4–6").

### 11. Production (`/movies/[id]/production`) — PASS (source)
- Warnings are computed from the film's actual state (unaccepted scenes named by number, Gate 1/2 status from `gateStatus`, unlinked-shot count), each with a next-step link to the real page. Journey, "Where this film stands", per-shot generation status, and export checklist all read the same real data; render stays locked with `gates.renderReason`; no progress bar, no time estimate, no fake numbers anywhere. Jobs/failed-jobs honestly none; cost $0 / free tier.

### 12. Final Films (`/movies/films`) — PASS (source)
- Honestly empty: the `ready.length === 0` branch explains rendering arrives in Weeks 6–8, lists each film with its real next step (`nextStepFor`: write → review → gates, computed from real data), and the demo-preview card is explicitly labelled "preview footage, not a finished film" with a link to the landing player — it never presents preview clips as a finished film.

### 13. No fake buttons or simulated workflows — PASS (code sweep)
- Swept all 8 Phase 3 pages: every enabled button has a real handler or is a real link; every disabled button (Gate 3 picks ×5, Render) carries the real reason in its `title` and adjacent copy; no simulated progress, no placeholder data presented as real. The only hardcoded scene lists are `SHIPPED_NARRATION = [1,2,3,4]` and `MUSIC_BY_SCENE`, both verified against the actual files/JSON above.

### 14. 390px layout — PASS (static) / NOT TESTED (visual)
- Static: `.page` padding 16px, `img/video max-width: 100%`, `audio { width: 100% }`, shot grid 2 columns, new `.timeline-seg` has `min-width: 0` + `overflow: hidden`, `.chips`/nav strip scroll horizontally by design, `html, body { overflow-x: clip }` backstop. No fixed-width or overflow source found in the Phase 3 additions.
- Real overflow can only be confirmed visually — see Not tested.

### 15. Hero/landing + write/review/gates untouched — PASS (diff)
- Diff `f00d124..HEAD` (14 files, +1458/−131) contains no changes to `app/page.tsx`, `hero3d/`, `layout.tsx`, `write`, `review`, or `gates` pages, and no changes to `lib/` other than the additive `moveScene`/`characterAppearances` in `writing.ts`. All regression routes return 200 live (§3).

## Bugs found

| # | Bug | Severity | Evidence |
|---|---|---|---|
| — | None. No High, Medium, or Critical defects found in this pass. | — | — |

## Nits / observations (not blocking)

- **N1 (Low, copy/logic):** the Story page's derived act split puts only Scene 4 in Act II for a 7-scene film (S1–3 Act I, S4 Act II, S5–7 Act III). It is labelled a reading aid, not stored structure, so it is not wrong — but the middle act reads thin. Consider a thirds split that balances better, or say so in the copy.
- **N2 (Trivial, cosmetic):** after a storyboard move, the notice names the scene's pre-move order number ("Scene 3 moved earlier" once it is now Scene 2). The meaning is clear; the number is stale.
- **N3 (Low, workspace hygiene, not on the branch):** untracked clutter in the working tree — `docs/phase2/node_modules/` and ~30 probe PNGs from Phase 2, plus `docs/QA-REPORT-REBUILD-PHASE1-INDEPENDENT.md` never committed. The deploy script uses an explicit `FILES` list so none of it ships; clean up or commit deliberately, don't sweep it in with `git add -A`.
- **N4 (Observation, not a defect):** the deployment id `dpl_GhZYeYB32mV7asWzGtTVUH5TBxG8` appears only in the build notes; I could not independently tie that id string to the Preview URL from the repo alone (that needs the Vercel dashboard). The Preview URL provably serves Phase 3 code (new routes 200 there, 404 on production), so this is a provenance note, not a product gap.

## Not tested (owed — the SHIP condition)

- **Live-browser UAT:** no browser control in this session. Sign-in → open the demo film → each of the 8 workspaces rendering real data, storyboard reorder + reload persistence, character edit→unlock→re-lock + add/add-from-Bible, Gate 1 approval tap-through, audio playback + real volume change, production warnings matching live state — none of this was clicked through. A separate agent with a live browser must do this before handover.
- **390px + desktop visual check:** static review only. Real overflow / overlap / contrast can only be confirmed visually (in the same UAT pass).
- **Phone test (user):** final proof, per standing rules.
- **Supabase-mode sign-in:** unchanged code path, not re-exercised (no env vars in this VM).

## Limitations
- Client pages render null server-side without a session, so `curl` checks confirm routes serve, not rendered content; rendered content was verified via source + built chunks + the underlying JSON data, not a live render.
- `pytest` was not pre-installed in this VM; the 52-pass run used the project's own `apps/api/.venv`. System python gives 42 passed / 1 skipped (HTTP suite skips without fastapi) — same suite, different environment, not a regression.
- No repo code was modified. `pip install --user pytest` was attempted during this run (failed: externally-managed environment); the venv made it unnecessary.

## Release recommendation
**CONDITIONAL SHIP to Preview for UAT — do not merge to main or deploy to production until (1) a separate agent runs live-browser UAT on the Preview (all 8 workspaces, reorder persistence across reload, character flows, audio playback/volume, Gate 1 approval, 390px + desktop visual), and (2) the user's phone test passes.** No upgrade to SHIP, no downgrade — the code, data, and live-fetch evidence are clean; only the rendered-content proof is owed, and it is owed by structure (client-rendered pages behind demo sign-in), not by any defect found.
