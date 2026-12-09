# QA Report — Story-to-Screen Studio Rebuild Phase 1

**Date:** Dec 9, 2026 · **Branch:** `rebuild-premium` (off `main` e0cb93c) · **Commits:** `8f25587` (audit), `34a51c4` (build), `4ff9b9e` (QA fix)
**Preview (final):** https://story-to-screen-studio-66qr70mp7-rtumma756.vercel.app — deployment `dpl_HYFFgAa2ZNeWYQfvieBfhCCPuSJN` (READY)
**Superseded Preview:** https://story-to-screen-studio-6plpbua53-rtumma756.vercel.app (`dpl_GouX8EF2mEqSAh4aaDz8mdQ9K1bS`, READY) — replaced by the fix deployment below.
**Production/main:** untouched (no merge, no production deploy).

## Verdict: CONDITIONAL SHIP

Everything verifiable without a live browser passed. The condition is the part this pass could not do: **live-browser UAT (sign-in flow, nav tap-through, 390px visual check) by a separate agent, plus the user's phone test.** See "Limitations" — this is the binding condition, not a formality.

## Independence caveat (read first)

The task required independent QA by a separate verification pass, never self-certified. **That could not be fully met in this run:** this session runs at depth 2 with `can_spawn=no`, so no subagent could be dispatched for QA. The checks below were run as a separate, structured verification pass *after* the build (fresh checklist, live Preview, not the builder's local claims) by the same session — not by a separate agent. A separate QA agent should still re-verify, and live-browser UAT is owed regardless.

## What was checked

### Regression suite — PASS
- `pytest apps/api/tests`: **42 passed, 1 skipped** (before and after the rebuild; same baseline).
- `npm run build`: green, **14 routes** (10 existing + 4 new: storyboard, voices, production, films).
- No API, DB, auth, storage, or `lib/` changes — no backend regression surface in this phase.

### Live Preview routes — PASS (18/18)
All returned 200 on the final Preview after it left BUILDING (an early poll hit Vercel's "Deployment is building" placeholder at 200 — re-polled until the real title served):
`/` · `/signin` · `/movies` · `/movies/demo-four-gitas` · `…/write` · `…/review` · `…/gates` · `…/gates?step=1` · `…/gates?step=2` · `…/storyboard` · `…/voices` · `…/production` · `/movies/films` · `/new` · `/settings` · `/demo/screenplay.json` · `/demo/voice-options.json` · `/demo/music.json`.
Same 16 checks passed locally (`next start`) before deploy.

### Design system — PASS (static)
- Served CSS on the Preview contains the new tokens (`#d3ab6e` ×7, `#0c0a12`, `#f2ede3`) and the shell classes (`shell-navstrip`, `shell-sidebar`, `shotgrid`).
- Gold-on-near-black contrast ≈ 9:1, ivory ≈ 15:1, muted ≈ 6.5:1 — all pass 4.5:1 for text.
- Landing hero still serves with its real copy ("Turn Ideas into…") and demo player markup.

### Navigation — PASS (static + code)
- All 10 §6 items exist in `AppShell.tsx` and in the built client chunks (grep-verified): My Projects, New Film, Story & Screenplay, Storyboard, Characters, Scene Library, Voice & Music, Production, Final Films, Settings.
- Every item resolves to a real destination: project items use the film in the URL or the last film opened (`s2s.last-project.v1`); with no film open they go to `/movies` (the picker) with an on-screen note saying so. No dead links, no placeholder buttons.
- Gates deep links (`?step=1` Characters, `?step=2` Scene Library) use plain anchors so the gates page re-reads the step on mount; the gates page parses `?step=` (verified in code; both URLs 200 live).
- Old 3-item bottom nav: zero references left in `app/`.
- Sidebar film card shows the film title, status pill, real review progress (accepted/total from `loadProjectData` + `reviewSummary`), and an "Open overview" link — persistent return to project overview.
- `localStorage` keys unchanged (`s2s.projects.v1`, `s2s.project-data.v1`, `s2s.session.v1`, drafts); only addition is the new `s2s.last-project.v1`. No existing user data is disturbed.

### New pages — PASS (static + code)
- **Storyboard:** shot grid from the film's real screenplay; linked stills resolve via the same library+upload lookup as gates; unlinked shots show an honest "No still yet" tile. Built chunk contains the copy.
- **Voice & Music:** 3 voice options + licensed music tracks from the real JSON files (200 live); real Kokoro audio for the demo film's reference option; choose buttons honestly disabled ("Gate 3"); single-playback pause logic present.
- **Production:** real gate status, real shot counts (approved vs planned), cost $0 / free tier, render button disabled with the real lock reason. No fake progress or estimate.
- **Final Films:** lists Ready projects only; honestly empty today (no render pipeline yet) with an explanation and a link to the demo film.
- No new Many Gitas media, no renders, no FLUX/BFL — only existing S1–S4 stills/videos reused. No new dependencies, no paid keys, no spending.

### Demo media — PASS
- `s1-3.png` (904,539 B) and `narration-en-s1.mp3` (583,245 B) both 200 from the GitHub-raw media base the Preview depends on.

## Bugs found and fixed

| # | Bug | Severity | Fix | Re-verified |
|---|---|---|---|---|
| B1 | Mobile nav strip stuck at `top: 53px`, overlapping the ~65px top bar's bottom edge | High (visual overlap on every signed-in phone page) | `top: 65px` in `globals.css` (`4ff9b9e`); redeployed as `dpl_HYFF…` | Served CSS on final Preview contains `top:65px`; all routes re-checked 200 |

## Not tested (owed — the SHIP condition)

- **Live-browser UAT:** no browser available to this session. Sign-in → My Movies → open demo film → every nav item tap-through → write/review/gates flows → new pages, on desktop and 390px, were **not** clicked through. A separate agent with a live browser must do this before handover.
- **390px visual check:** static review only (scrollable nav strip, flex layouts, ellipsis on the film name, 2-column shot grid ≈ 171px per card). Real overflow can only be confirmed visually.
- **Phone test (user):** final proof, per standing rules.
- **Supabase-mode sign-in:** unchanged code path, not re-exercised (no env vars in this VM).

## Limitations
- QA was a separate structured pass by the same session, not a separate agent (see caveat above).
- Client pages render null server-side without a session, so `curl` checks confirm routes serve, not rendered content; rendered content was verified via built client chunks + code, not a live render.

## Release recommendation
**CONDITIONAL SHIP to Preview for UAT.** The Preview is safe to show and tap through. Do not merge to main or deploy to production until (1) a separate agent runs live-browser UAT on the Preview (all 10 nav items, all existing workflows, 390px + desktop), and (2) the user's phone test passes.
