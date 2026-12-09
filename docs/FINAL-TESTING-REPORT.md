# Final Testing Report — Story-to-Screen Studio Rebuild (Phases 1–5)

**Date:** Dec 9, 2026 · **Branch:** `rebuild-premium` @ `052591b` (+ this
report) · **Tester:** Phase 5 builder (not independent QA — see §8) ·
**Production:** untouched (main / `dpl_8AJf1ASrY2PLDwowzgwv8e4iE78n`).

This is the Phase 5 final testing report: what was verified across the
whole rebuild, what failed, what is still owed. Evidence lives in
`docs/phase5/` (probe scripts `probe-phase5*.mjs` + JSON results
`probe5*.json`) and in the per-phase QA reports (`docs/QA-REPORT-REBUILD-PHASE*.md`).

## 1. Verdict

**CONDITIONAL SHIP to Preview for UAT — same condition as Phases 1–3:**
live-browser UAT by an agent with browser control plus the user's phone
test. Everything verifiable in this environment passed (see §2); the
condition is the part this environment could not do (WebKit variants,
live Preview checks, real-Safari phone test). Do not merge to `main` or
deploy to production until those are done.

## 2. Completed functionality — verified

### 2.1 Regression suites (re-run in Phase 5)
| Check | Result |
|---|---|
| `pytest apps/api/tests` (project venv) | **52 passed, 1 warning** — matches the Phase 2/3/4 baseline |
| `npm run build` (`apps/web`) | Green, **16 routes** |
| Local `next start`: 19 URLs | **19/19 return 200** (`/`, `/signin`, `/movies`, demo film + 8 workspaces, `/movies/films`, `/new`, `/settings`, 3 `/demo/*.json`) |
| API endpoints | **25 present, contract unchanged** (counted from route decorators; no `apps/api/` diff in Phase 5) |
| Dead links | None — every `href` / `router.push` target resolves to a real route or an in-page anchor |

### 2.2 Auth
- Signed-out `/settings` redirects to `/signin` (BUG-1 fix holds); signed-out `/movies` also redirects; signed-in `/settings` renders with providers. Live-verified in Chromium.

### 2.3 Projects
- `/movies` lists projects; opening the demo film renders the dashboard with real resume-where-you-left-off state; `/new` 3-step wizard creates a project (Mode A → title → Create) and lands on `/write`. Live-verified end to end on a fresh project.

### 2.4 Writing (Mode A mock, Mode B import, scene review)
- Mode A mock generation writes a 7-scene screenplay (labelled mock, $0) and advances to review. All 7 scenes accept; "Continue to Gates" renders as an enabled link once all are accepted. Live-verified.
- Mode B import was **not** re-driven live in Phase 5 (unchanged code since Phases 1–3 QA; `importScreenplay` covered by the pytest suite). See §6.

### 2.5 Gates
- **Gate 1 (Character Bible):** on a fresh mock project, type a look → Save → Lock for all 3 characters (Narrator, Teacher, Seeker) → "Approve Gate 1" enables → approved. Live-verified.
- **Gate 2 (Scene Library):** "Link matching stills" auto-links 60/60 shots → "Approve Gate 2" enables → approved. Live-verified.
- **Gate 3 (voices & music):** honestly disabled — all 6 "Choose" buttons disabled with the real reason ("…arrives in Weeks 4–6"). Live-verified.
- Summary step shows Gate 1 + Gate 2 Approved, Gate 3 "Weeks 4–6", render locked. Live-verified.

### 2.6 Storyboard
- Timeline, per-scene detail, shot inspector, reorder with persistence across reload. **Phase 5 fixes verified live:** act split is now 2/3/2 for 7 scenes (was 3/1/3), and the move notice names the scene's **new** position + title ("Scene 3 — “The First Revelation” moved later…"); moving it back restores the original order.

### 2.7 Characters
- Edit / lock / add / add-from-Bible flows use the pre-existing `writing.ts` functions (code-verified in Phase 3 QA; lock flow live-verified in §2.5). Reel viewer mounts with real GLB; the five Gita characters render honest 2D cards ("3D model not yet built", no canvas). Live-verified in Chromium.

### 2.8 Library
- 5 locations, 11 library stills with per-shot reuse, uploads section reads the film's real uploads; shared DB-backed library honestly marked not built. (Code + data verified in Phase 3 QA; routes 200 + 390 px clean re-verified in Phase 5.)

### 2.9 Voice & Music
- Narration audio **played** locally (EN track, `currentTime` advanced); a volume-slider move changed real volume (0.5 → 0.3); one-track-at-a-time pause logic present (code). Scenes 5–7 honestly show "no audio file yet". Gate 3 picks disabled (see §2.5).

### 2.10 Production & Final Films
- Production warnings computed from real state; Render disabled ("locked until all three gates pass"). Final Films honestly empty ("No finished films yet… Rendering arrives in Weeks 6–8"). Live-verified.

### 2.11 Viewers, transitions, fallback tiers
- **Chromium (re-verified in Phase 5):** character viewer reaches the canvas tier; Transform flips to camera form and **holds** through preset clicks; Close-up / Golden-hour presets respond; scene preview enters camera-move mode on tap; Create Your Film shows the cinematic overlay then lands on `/new`. 0 page errors, 0 console errors.
- **WebKit / reduced-motion / WebGL-blocked:** NOT re-run in Phase 5 (environment limitation, §6). Phase 4's probes passed them; the tier code is unchanged since. One Phase 5 WebKit screenshot from before the VM restart shows Reel rendering in 3D at 390 px (`docs/phase5/probe4-webkit-iphone-characters-5s.png`).

### 2.12 Layout
- **390 px:** zero horizontal overflow on all 14 pages checked. **Desktop 1280 px:** zero overflow on all 10 film pages. Live-verified in Chromium.

## 3. Failed tests

**None.** No test run in Phase 5 failed on the product. Two probe runs
died on environment failures (renderer/frame detached under severe VM
memory pressure while other agents' browsers were running) — both were
re-run in smaller pieces and passed; the failures were the test harness
running out of memory, not the app. One deploy attempt failed on the
Vercel connector (`query day connector grant`) — see §5.

## 4. Known limitations (product, by design — all honestly labelled)

- Gate 3 (voices & music approval), render pipeline, jobs/retries, export, sound effects, voice mixer/cloning, shared cross-project library: **not built** (Weeks 4–8 / Post Studio). Render stays locked; nothing pretends otherwise.
- Version history (screenplay + characters): not recorded; edits overwrite the working copy. (The DB `versions` table exists but has no API/UI.)
- Writing/gates data is device-local in demo mode (localStorage); Supabase mode lists projects remotely but merges counts from the local mirror.
- Scene reorder is web-local (localStorage); it does not touch the hosted DB.
- Audio ships for scenes 1–4 only (EN+HI); scenes 5–7 have timings but no audio files.
- The demo project has 31 unlinked S5–S7 shots, so Gate 2 cannot approve on the demo without linking them (Gate 2 was proven on a fresh mock project instead).
- Gita characters have no 3D models and no expression previews; Reel's expressions are disabled with the reason (no facial rig). The scene preview is a procedural preview stage, not the generated scene.
- Project Memory (pgvector) has no UI and no endpoints. Libraries stay client-side constants.
- Mock generation exists twice by design (Python + TypeScript twins, kept in sync by test).

## 5. Performance findings (measured)

| Item | Measurement |
|---|---|
| Initial JS, landing (gzip) | **~235 KB** |
| Initial JS, `/movies` (gzip) | **~193 KB** |
| Lazy 3D chunk (three.js + R3F), gzip | **238 KB** (907,248 B raw) — in **no page's initial HTML**; fetched only when a viewer mounts |
| Total on-demand 3D payload (gzip) | ~270 KB (3D chunk + viewer code) |
| GLB (`director.glb`) | 85,152 B |
| Posters | 25,619 B + 26,260 B |
| Local first hit (`next start`) | **1.55 s** |
| Fresh Preview first hit | **7.6 s** (200) on the Phase 5 Preview — the Phase 4 ~42 s figure was **not reproduced**; warm landing 5.2 s, warm storyboard 2.4 s (via this VM's egress proxy — upper bounds) |
| Mount/unmount leak check | JS heap 14 → 14 → 14 → 14 MB over 2 viewer cycles; canvases 1 → 0 → 1 → 0 — **no leak** |
| DPR caps / offscreen pause / disposal | Verified in code and live: DPR 1.5 mobile / 2 desktop, `frameloop="never"` offscreen, PMREM + GSAP tweens disposed on unmount, GLB cached once (85 KB, shared) |

**Compression opportunity (not done — touches media on `main`):**
demo stills are 11 PNGs at 1360×768, ~1.9 MB each (19 MB total);
WebP/JPEG would save ~70–80%. Hero videos are 5–12.7 MB each
(44 MB total). Documented as future work.

## 6. Not tested (owed — the SHIP condition)

- **WebKit variants** (iPhone, reduced-motion, WebGL-blocked): WebKit cannot launch in this VM incarnation (missing system gstreamer libs after a VM restart mid-session). Must be re-run where WebKit works.
- **Live Preview (Phase 5 deploy):** verified — https://story-to-screen-studio-qca7mg74y-rtumma756.vercel.app (`dpl_8icBpThK3d5XeqYnsN66Si2dSSop`): 19/19 routes 200, N1/N2 code present in the served chunks, GLB/poster/media 200, first hit 7.6 s. Interactive live-browser UAT on the Preview is still owed by QA. The previous Preview with the BUG-1 fix is https://story-to-screen-studio-kdmirofxl-rtumma756.vercel.app (`dpl_6dvfR6BnJM4F4cB5QT2xjLaS8Jh8`) — it does **not** contain the Phase 5 fixes.
- **Supabase-mode sign-in:** unchanged code path, not re-exercised (no env vars in this VM).
- **Mode B import tap-through:** not re-driven live in Phase 5 (code + pytest unchanged since earlier QA).
- **Real-Safari phone test (user):** final proof for the 3D viewers — Playwright Chromium is software GL and cannot settle it.
- **Independent QA:** this report is the builder's own testing; an independent QA pass (separate agent, fresh checklist) is still required before any merge.

## 7. Deployment record (all phases)

| Phase | Preview | Deployment |
|---|---|---|
| 1 (final) | https://story-to-screen-studio-66qr70mp7-rtumma756.vercel.app | `dpl_HYFFgAa2ZNeWYQfvieBfhCCPuSJN` |
| 1 (superseded) | https://story-to-screen-studio-6plpbua53-rtumma756.vercel.app | `dpl_GouX8EF2mEqSAh4aaDz8mdQ9K1bS` |
| 2 | https://story-to-screen-studio-8619jx5ih-rtumma756.vercel.app | `dpl_GAUxzNr33nCEHQdpHzcf8LKoFwwW` |
| 3 | https://story-to-screen-studio-kyskmtrb7-rtumma756.vercel.app | `dpl_GhZYeYB32mV7asWzGtTVUH5TBxG8` |
| 4 | https://story-to-screen-studio-nl46qp12r-rtumma756.vercel.app | `dpl_4bjKWuncmsm5p7Awoh29mTTyYjmb` |
| 4 + BUG-1 fix | https://story-to-screen-studio-kdmirofxl-rtumma756.vercel.app | `dpl_6dvfR6BnJM4F4cB5QT2xjLaS8Jh8` |
| 5 | https://story-to-screen-studio-qca7mg74y-rtumma756.vercel.app | `dpl_8icBpThK3d5XeqYnsN66Si2dSSop` |

Phase 5 deploy notes: `scripts/deploy_vercel.py --deploy --target preview`
uploads ~60 files at ~15 s each (~15 min total). The first attempt failed
on the 2nd file (`upload_file failed: Error: query day connector grant`);
a single-file upload then succeeded, and a second full attempt completed:
deployment `dpl_8icBpThK3d5XeqYnsN66Si2dSSop`,
https://story-to-screen-studio-qca7mg74y-rtumma756.vercel.app. Live-verified
after deploy: 19/19 routes 200; the served story chunk contains "even
thirds" (N1) and the storyboard chunk contains the new move-notice code
(N2); GLB 200 (85,152 B), poster 200 (25,619 B), GitHub-raw still 200
(904,539 B); first hit 7.6 s, warm landing 5.2 s, warm storyboard 2.4 s
(measured through this VM's egress proxy — upper bounds, not clean
Vercel numbers). `NEXT_PUBLIC_MEDIA_BASE` was not changed; the deploy
script's FILES list needed no extension (only existing files changed;
new files are docs-only).

## 8. Remaining work

1. **Independent QA** (separate agent): the new Preview once the deploy lands; WebKit variants; live-browser UAT (sign-in, all 8 workspaces, reorder + reload, character edit → unlock → re-lock, audio + volume, Gate 1 approval, 390 px + desktop visual); then the **user's phone test**.
2. **Deploy follow-up:** record the Phase 5 deployment ID + URL in `docs/phase5/PHASE5-BUILD-NOTES.md` and §7 above once the deploy lands; time the first hit.
3. **Fix-or-note for QA:** Gate 1's Lock button enables on a typed (unsaved) look but fails unless Save was clicked first ("Give Narrator a look first…"). The error is clear and the flow works; the button enabling early is a small UX trip — QA to judge whether it needs a fix.
4. **Stills compression** (WebP + responsive sizing) — needs a media change on `main`; biggest remaining page-weight win.
5. **Demo Gate 2:** link the demo's 31 unlinked S5–S7 shots if the demo is meant to reach Gate 2.
6. **Mode B import live tap-through** on the new Preview.
7. **Supabase-mode sign-in** re-exercise when env vars are available.
8. **Do not merge to `main`** until (1) is done and the user's phone test passes.
