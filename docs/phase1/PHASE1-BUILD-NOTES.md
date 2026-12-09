# Phase 1 Build Notes — Cinematic design system + rebuild nav (rebuild-premium)

**Builder:** Phase 1 builder · **Date:** Dec 9, 2026 · **Scope:** audit + design
system + AppShell nav + 4 new pages. No 3D, no Phase 2–4 work.
**Preview (final):** https://story-to-screen-studio-66qr70mp7-rtumma756.vercel.app
**Deployment (final):** `dpl_HYFFgAa2ZNeWYQfvieBfhCCPuSJN` (READY)
**Superseded Preview:** https://story-to-screen-studio-6plpbua53-rtumma756.vercel.app
(`dpl_GouX8EF2mEqSAh4aaDz8mdQ9K1bS`, READY) — replaced by the fix deployment below.
**Production untouched** (main / `dpl_8AJf1ASrY2PLDwowzgwv8e4iE78n`).

> Note (Phase 5): no Phase 1 build-notes file existed — the deployment IDs
> lived only in the commit message (`009ccf1`) and the Phase 1 QA report.
> This file was reconstructed in Phase 5 from those two sources plus the
> git log, so that every phase's build notes carry its deployment ID.
> Nothing about Phase 1 was re-built or re-tested here.

## What was built

1. **Full codebase audit** (`REBUILD-AUDIT.md`, commit `8f25587`) — stack, 10
   routes, 25 API endpoints, 14 Supabase tables, lib modules, feature map,
   regression baseline (pytest 42 passed / 1 skipped in this VM).
2. **Cinematic design system** (commit `34a51c4`) — dark-by-default tokens
   (champagne gold `#d3ab6e`, near-black `#0c0a12`, ivory `#f2ede3`) in
   `globals.css`; gold-on-near-black ≈ 9:1, ivory ≈ 15:1, muted ≈ 6.5:1.
3. **AppShell + §6 nav** — 10 items (My Projects, New Film, Story &
   Screenplay, Storyboard, Characters, Scene Library, Voice & Music,
   Production, Final Films, Settings); project items resolve to the film in
   the URL or the last film opened (`s2s.last-project.v1`), else `/movies`.
   Old 3-item bottom nav removed; sidebar film card with real review progress.
4. **Four new pages** — Storyboard (shot grid from the real screenplay),
   Voice & Music (3 voice options, licensed music, Kokoro audio), Production
   (real gate status, render locked), Final Films (honestly empty).
5. **QA fix** (commit `4ff9b9e`) — mobile nav strip `top: 53px` → `65px`
   (B1, High); redeployed as the final Preview above.

## Self-test evidence (Phase 1 — NOT a QA verdict)

- `pytest apps/api/tests`: **42 passed, 1 skipped** (baseline, unchanged).
- `npm run build`: green; **14 routes** (10 existing + 4 new).
- Preview live: 18/18 routes **200**; served CSS contains the new tokens.

## QA verdict

**CONDITIONAL SHIP** — `docs/QA-REPORT-REBUILD-PHASE1.md` (plus independent
re-check `docs/QA-REPORT-REBUILD-PHASE1-INDEPENDENT.md`). Condition: live-browser
UAT + user's phone test. No API, DB, auth, storage or `lib/` changes in this phase.
