# QA Report — Story-to-Screen Studio Rebuild Phase 1 (INDEPENDENT re-verification)

**Date:** Dec 9, 2026 · **QA agent:** Independent QA subagent (did not build Phase 1; fresh pass, no code modified)
**Branch:** `rebuild-premium` @ `009ccf1` (off `main` `e0cb93c`) · **Commits on branch:** `8f25587`, `34a51c4`, `4ff9b9e`, `40c4d1b`, `009ccf1`
**Preview:** https://story-to-screen-studio-66qr70mp7-rtumma756.vercel.app — deployment `dpl_HYFFgAa2ZNeWYQfvieBfhCCPuSJN`
**Builder's report re-verified:** `docs/QA-REPORT-REBUILD-PHASE1.md` (CONDITIONAL SHIP) — every claim below was checked independently, not taken on trust.

## Verdict: AGREE with CONDITIONAL SHIP

Everything verifiable without a live browser passed on re-check, including the two regression suites which I re-ran myself. No hard fails, no High or Critical bugs. The condition is unchanged from the builder's report: **live-browser UAT by an agent with browser control (sign-in flow, all 10 nav items tap-through, write/review/gates flows, 390px + desktop visual check) plus the user's phone test.** Do not merge to main or deploy to production until those are done.

Note on the builder report's independence caveat: it said a separate QA agent still had to re-verify because that pass was done by the build session itself. **This report is that separate-agent pass** — it closes the independence gap for the static/live-fetch checks, but not the live-browser UAT gap.

## What was checked (independent)

### 1. Production / main untouched — PASS
- `main` HEAD is still `e0cb93c`; merge-base of `main` and `rebuild-premium` is `e0cb93c`; the branch only adds its 5 commits. Working tree clean.
- Production probe: `https://story-to-screen-studio-rtumma756.vercel.app/movies/demo-four-gitas/storyboard` returns **404** — the new routes are not on production. Main is untouched.

### 2. Regression suites — PASS (re-run by me, not copied)
- `python3 -m pytest apps/api/tests -q` (pytest installed to user site for this run; user-site path needed `PYTHONPATH`): **42 passed, 1 skipped** — matches the claimed baseline exactly.
- `npm run build` in `apps/web` on branch `rebuild-premium`: **green, 14 routes** (10 existing + 4 new: storyboard, voices, production, films). Route table from the build output confirms all 14.

### 3. Live Preview routes — PASS (18/18, re-fetched)
All returned **200** on the final Preview: `/`, `/signin`, `/movies`, `/movies/demo-four-gitas`, `…/write`, `…/review`, `…/gates`, `…/gates?step=1`, `…/gates?step=2`, `…/storyboard`, `…/voices`, `…/production`, `/movies/films`, `/new`, `/settings`, `/demo/screenplay.json`, `/demo/voice-options.json`, `/demo/music.json`.
- Two guessed non-routes (`/movies/demo-four-gitas/characters`, `…/scenes`) correctly **404** — Characters/Scene Library are gates deep links, not standalone routes, as designed.

### 4. Design system (served CSS) — PASS
- Fetched the Preview's served stylesheet (`/_next/static/immutable/chunks/3_ihlvo_wevxn.css`, 16,031 B): `#d3ab6e` ×7, `#f2ede3` ×2, `#0c0a12` ×1, plus `shell-navstrip`, `shell-sidebar`, `shotgrid` classes present.
- Contrast recomputed independently (WCAG relative-luminance formula): gold `#d3ab6e` on `#0c0a12` = **9.2:1**, ivory `#f2ede3` = **16.9:1**, muted `#b3abbf` = **8.9:1** — all pass 4.5:1 for text. (See Nit N2: the builder's report says muted ≈ 6.5:1; my recomputation gives 8.9:1. Both pass; the discrepancy is in the comment only.)
- Landing hero serves with its real copy ("Turn Ideas into…") and demo-player markup.

### 5. B1 fix (mobile nav strip overlap) — PASS, confirmed live
- Served CSS contains `top:65px` on `.shell-navstrip` and **zero** occurrences of `top:53px`.
- Static height check supports the value: the signed-in top bar is 30px icon / 44px min-height Sign out button + 20px padding + 1px border = **65px**, so `top: 65px` aligns exactly. (The 14px gap that would appear only in the transient signed-out state, when there is no Sign out button, is noted under N3 — not a live defect, since those pages redirect to `/signin`.)

### 6. Navigation — PASS (code + built chunks)
- All 10 labels verified in the locally built client chunks (`My Projects`, `New Film`, `Story & Screenplay`, `Storyboard`, `Characters`, `Scene Library`, `Voice & Music`, `Production`, `Final Films`, `Settings`) and in `AppShell.tsx`.
- Every item resolves to a real destination: film-scoped items use the film in the URL, else the last film opened (`s2s.last-project.v1`), else `/movies` (the picker) with an on-screen note saying so. No dead links.
- Gates deep links (`?step=1` Characters, `?step=2` Scene Library) use plain anchors; the gates page parses `?step=` on mount (verified in code; both URLs 200 live).
- Old 3-item bottom nav: **zero** references left in `app/`. Sidebar film card shows title, status pill, real review progress (`loadProjectData` + `reviewSummary`), and an "Open overview" link.
- `localStorage` keys unchanged (`s2s.projects.v1`, `s2s.project-data.v1`, `s2s.session.v1`, drafts); only addition is `s2s.last-project.v1`.

### 7. New pages — PASS (source read)
- **Storyboard:** shot grid from the film's real screenplay; linked stills via the same library+upload lookup as gates; unlinked shots show an honest "No still yet — link one at Gate 2" tile.
- **Voice & Music:** 3 voice options + licensed music from the real JSON files (200 live); choose buttons honestly disabled ("Gate 3", Weeks 4–6); single-playback pause logic present.
- **Production:** real gate status, real shot counts, cost $0 / free tier; Render button disabled with the real lock reason; no fake progress or estimate.
- **Final Films:** lists Ready projects only; honestly empty today with an explanation and a link to the demo film.
- No new Many Gitas media, no renders, no FLUX/BFL — only existing S1–S4 stills/videos reused. No `package.json` changes: no new dependencies, no paid keys, no spending.

### 8. Demo media — PASS
- The Preview's client chunk bakes in media base `raw.githubusercontent.com/Rtumma756/story-to-screen-studio/main/apps/web/public` (verified by scanning served chunks).
- From that base: `demo/stills/s1-3.png` **200, 904,539 B** and `demo/audio/narration-en-s1.mp3` **200, 583,245 B** — byte-identical to the builder's claim; `demo/videos/hero-1-opening.mp4` **200, 5,091,921 B**.
- The Preview's own `/demo/stills/s1-3.png` returns 404 — expected by design (the 79 MB `public/demo` is not uploaded by the deploy script; the Preview depends on the GitHub-raw base, which resolves).

### 9. Auth gating — PASS (code) / NOT TESTED (live)
- Every signed-in page, including all 4 new pages, checks `getSession()` on mount and `router.replace("/signin")` when absent (verified in source for `/movies`, `/movies/[id]`, `/movies/[id]/write|review|gates|storyboard|voices|production`, `/movies/films`, `/new`).
- Sign-in open-redirect guard still present (`signin/page.tsx`: rejects non-`/`-prefixed, `//`, or backslash `?next=` values, defaults to `/movies`).
- Live sign-in behaviour could not be exercised without a browser — see Not tested.

### 10. No functionality lost vs main — PASS (diff review)
- Full diff `main...rebuild-premium` (19 files, +1249/−135) reviewed: existing pages (`[id]`, `write`, `review`, `gates`, `movies`, `new`, `settings`) change only by wrapping content in `AppShell` and removing the old bottom nav; no logic, storage-key, or API changes. `layout.tsx` changes only `themeColor` `#5b4bc4` → `#0c0a12`. No API, DB, auth, storage, or `lib/` changes.
- Deploy script `FILES` list includes `AppShell.tsx` and all 4 new pages — the Preview serves them (all 200 above).

### 11. 390px layout — PASS (static) / NOT TESTED (visual)
- Static: `.page` padding 16px, `img/video max-width: 100%`, nav strip `overflow-x: auto` with 44px-min-height chips, film name ellipsis, shot grid 2 columns (~171px/card at 390px), desktop sidebar hidden below 1024px and shown fixed at ≥1024px with `margin-left: 264px`. No overflow source found statically.
- Real overflow can only be confirmed visually — see Not tested.

## Bugs found

| # | Bug | Severity | Evidence |
|---|---|---|---|
| — | None. No High, Medium, or Critical defects found in this pass. | — | — |

## Nits / observations (not blocking)

- **N1 (Low, branch hygiene):** `docs/QA-REPORT-PRODUCTION-MERGE.md` is a new file on `rebuild-premium` that does not exist on `main` — a production-merge QA report swept into the rebuild branch. Harmless, but it will land if the branch merges; it belongs on `main`. Recommend moving it to `main` (or leaving it; it is docs-only).
- **N2 (Trivial, docs only):** the builder's report and the `globals.css` header comment state muted contrast ≈ 6.5:1; independent recomputation for `#b3abbf` on `#0c0a12` gives **8.9:1**. Both pass 4.5:1; the figure in the comment is stale/wrong, the colours are fine.
- **N3 (Observation, not a defect):** in the transient signed-out render of the shell (before the `/signin` redirect fires), the top bar has no Sign out button and is ~51px tall while the nav strip sits at `top: 65px`, leaving a ~14px sliver. Signed-in — the only steady state on these pages — the bar is exactly 65px and aligns. No action needed unless a visual check shows otherwise.

## Not tested (owed — the SHIP condition)

- **Live-browser UAT:** no browser control in this session. Sign-in → My Movies → open demo film → every nav item tap-through → write/review/gates flows → new pages, on desktop and 390px, were **not** clicked through. A separate agent with a live browser must do this before handover.
- **390px visual check:** static review only. Real overflow / overlap can only be confirmed visually (in the same UAT pass).
- **Phone test (user):** final proof, per standing rules.
- **Supabase-mode sign-in:** unchanged code path, not re-exercised (no env vars in this VM).

## Limitations
- Client pages render null server-side without a session, so `curl` checks confirm routes serve, not rendered content; rendered content was verified via built client chunks + source, not a live render.
- `pytest` was not pre-installed in this VM; it was installed to the user site (`pip install --user pytest`, `PYTHONPATH` override) solely to re-run the suite. No repo code was modified.

## Release recommendation
**CONDITIONAL SHIP to Preview for UAT — agree with the builder's verdict; no upgrade to SHIP, no downgrade.** The Preview is safe to show and tap through. Do not merge to main or deploy to production until (1) a separate agent runs live-browser UAT on the Preview (all 10 nav items, all existing workflows, 390px + desktop), and (2) the user's phone test passes.
