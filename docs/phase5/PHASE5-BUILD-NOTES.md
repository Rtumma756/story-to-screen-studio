# Phase 5 Build Notes — Optimization + testing + final report (rebuild-premium)

**Builder:** Phase 5 builder · **Date:** Dec 9, 2026 · **Scope:** fix round for
the four Phase 3 QA nits, optimization audit, full testing sweep, final
testing report. **No new features.** No self-certification — independent QA
verifies this afterwards.
**HEAD:** `052591b` (fix round) + `0aab7d8` (report + probes) ·
**Preview:** https://story-to-screen-studio-qca7mg74y-rtumma756.vercel.app
**Deployment:** `dpl_8icBpThK3d5XeqYnsN66Si2dSSop` (READY — all 19 routes
200; see §5) · **Production untouched** (main / `dpl_8AJf1ASrY2PLDwowzgwv8e4iE78n`).

## 1. Fix round — the four Phase 3 QA nits (commit `052591b`, pushed)

- **N1 — lopsided Act II split (7 scenes → 3/1/3).** `story/page.tsx`:
  act boundaries now round to even thirds (`Math.round(n/3)`,
  `Math.round(2n/3)`). Verified for n = 1..10 — no act differs from another
  by more than one scene; 7 scenes → **2 / 3 / 2**. Copy updated ("split
  into even thirds"). Live-verified in Chromium: Act I 2, Act II 3, Act III 2.
- **N2 — stale order number in the move notice.** `storyboard/page.tsx`:
  the notice now names the scene's **new** position plus its title, e.g.
  `Scene 3 — “The First Revelation” moved later — timeline and shots
  updated.` Live-verified: move persists across reload; moving it back
  restores the original order and names Scene 2.
- **N3 — untracked Phase 2 probe clutter.** Removed ~35 MB of regenerable
  Phase 2 probe PNGs (`docs/phase2/probe-*.png` — screenshots only; the
  structured `probe-*.json` evidence was already committed, and the
  `qa-independent/*.json` results are now committed too). Committed the
  three uncommitted QA reports (Phase 1 independent, Phase 2, Phase 3).
  `.gitignore` now covers the probe toolchain symlinks
  (`docs/phase2|4/node_modules` — playwright-core shared from the AURI
  probe dir, still needed by the probe scripts) and phase2 probe PNGs, so
  they stop polluting `git status`. Phase 4 probe files left untouched —
  parallel Phase 4 independent QA is still running.
- **N4 — deployment IDs in build notes.** Phase 2 notes now carry
  `dpl_GAUxzNr33nCEHQdpHzcf8LKoFwwW` (was only in commit `f00d124`).
  Created `docs/phase1/PHASE1-BUILD-NOTES.md` (reconstructed from commit
  `009ccf1` + the Phase 1 QA report, labelled as such) carrying
  `dpl_HYFFgAa2ZNeWYQfvieBfhCCPuSJN` (final) and
  `dpl_GouX8EF2mEqSAh4aaDz8mdQ9K1bS` (superseded). Phase 3/4 notes already
  carried theirs — verified, no gap.

## 2. Optimization audit (measured, not claimed)

- **Bundle:** `npm run build` green, 16 routes. Initial JS (gzip, from the
  served HTML chunk lists): landing **~235 KB**, `/movies` **~193 KB**.
  The three.js + R3F chunk (`0n0z9h7gz3v2-`, 907,248 B raw / **237,818 B
  gzip**) appears in **no page's initial HTML** — not even landing,
  characters or storyboard. It is fetched only when a viewer mounts
  (confirmed in the browser network log: present in the characters-page
  fetch set, absent from `/movies`). Total on-demand 3D payload ≈ 960 KB
  raw (~270 KB gzip incl. viewer code) — the brief's "~470 KB gzip" figure
  was an over-estimate; the measured lazy chunk is 238 KB gzip.
- **Assets:** GLB 85,152 B; posters 25,619 B + 26,260 B (already small).
  Demo stills are 11 PNGs at 1360×768, ~1.9 MB each (19 MB total) and hero
  videos 5–12.7 MB each (44 MB total) — the biggest compression
  opportunity is stills → WebP/JPEG (~70–80% saving), but that touches
  media served from `main` via GitHub raw, so it is documented as future
  work, not done here (out of scope: do not touch existing media).
- **Lazy-loading / adaptive quality / offscreen pause / disposal
  (code + live):** hero + both viewers use `next/dynamic` (`ssr: false`),
  mount only near viewport (240 px rootMargin), `frameloop="never"` when
  offscreen, DPR capped 1.5 mobile / 2 desktop, `powerPreference:
  "low-power"`, PMREM env disposed in cleanup, GSAP camera tweens killed
  in effect cleanup. **Live leak check (Chromium):** 2 mount/unmount
  cycles of the character viewer — JS heap 14 → 14 → 14 → 14 MB,
  canvases 1 → 0 → 1 → 0 after each navigation away, 0 page errors.
  The GLB stays cached by drei's `useGLTF` (one 85 KB copy shared by
  hero + both viewers — a deliberate cache, not a leak).
- **Cold start:** the Phase 4 builder's ~42 s first hit on a fresh Preview
  was **not reproduced**: first hit on the Phase 5 Preview was **7.6 s**
  (200), warm landing 5.2 s, warm storyboard 2.4 s (all measured from
  this VM through its egress proxy, which dominates these timings — treat
  them as upper bounds, not clean Vercel numbers). Local `next start`
  first hit: **1.55 s**. Nothing in the app explains 42 s — first paint
  serves static chunks + one JSON — so the Phase 4 figure remains
  consistent with a Vercel cold start of a fresh Preview deployment, not
  app code.
- **Low-end / reduced-motion / fallback tiers:** reduced-motion and
  WebGL-blocked tiers could **not** be re-run in Phase 5 — the VM was
  restarted mid-session and the new incarnation lacks the system
  gstreamer libs WebKit needs (`libgstreamer-1.0.so.0`, `libWPEWebKit`
  deps missing; `MiniBrowser` cannot launch). Code re-verified: the tier
  logic is unchanged since Phase 4's probes passed it, and the
  `poster-reduced-motion` path never mounts a canvas or fetches the GLB.
  Chromium re-verification covers the canvas tier, transform hold,
  presets, camera-move preview and transitions (see §3).

## 3. Testing sweep (live, Chromium headless — see §4 for what could not run)

Probe scripts + JSON evidence in `docs/phase5/` (`probe-phase5*.mjs`,
`probe5*.json`). Local `next start` build @ `052591b`.

- **Routes:** all 19 checked URLs **200** locally (`/`, `/signin`,
  `/movies`, `/movies/demo-four-gitas` + 8 workspaces, `/movies/films`,
  `/new`, `/settings`, 3 `/demo/*.json`).
- **Regression:** `pytest apps/api/tests` (venv) **52 passed, 1 warning** —
  matches the baseline, no regression. `npm run build` green, 16 routes.
  No `apps/api/` diff in Phase 5 — the 25 endpoints are present with an
  unchanged contract (counted from route decorators, matches the audit).
- **Auth (BUG-1 regression):** signed-out `/settings` → `/signin` (sign-in
  form present), signed-out `/movies` → `/signin`; signed-in `/settings`
  renders with providers. PASS.
- **Fix-round flows:** acts 2/3/2 (N1), move notice + reload persistence +
  move-back restore (N2). PASS.
- **New → write → review → gates (fresh project, throwaway profile):**
  `/new` creates the project; Mode A mock writes a 7-scene screenplay;
  all 7 scenes accept; "Continue to Gates" renders as an enabled link;
  Gate 1 approves after look → Save → Lock on all 3 characters; Gate 2
  approves after "Link matching stills" (60/60 shots linked); summary
  shows Gate 1 + Gate 2 Approved, Gate 3 "Weeks 4–6", render locked.
  PASS end to end.
- **Voices:** all 6 Gate 3 "Choose" buttons disabled with the real reason
  ("…arrives in Weeks 4–6"). Narration audio **played** locally
  (`currentTime` 0.54 after 2 s); moving a volume slider set real volume
  (0.5 → 0.3). PASS.
- **Production / Final Films:** Render disabled ("locked until all three
  gates pass"); Final Films honestly empty ("No finished films yet …
  Rendering arrives in Weeks 6–8"). PASS.
- **Viewers + transitions (Chromium re-verification):** character viewer
  reaches the canvas tier, Transform flips to `transform/camera/playing`
  and HOLDS through preset clicks; all 5 Gita cards show "3D model not
  yet built" with no canvas; scene viewer enters camera-move mode on tap;
  Create Your Film shows the overlay then lands on `/new`. PASS. (One
  probe artifact, not a bug: the scene-viewer sample at 5 s showed no
  canvas because the stage was below the fold — near-viewport gating
  working as designed; the camera-move click still drove it.)
- **390 px:** zero horizontal overflow on all 14 pages checked
  (8 workspaces + `/movies`, `/movies/films`, `/new`, `/settings`, film
  overview). Desktop 1280 px: zero overflow on all 10 film pages. PASS.
- **Dead links:** every `href`/`router.push` target in the app resolves
  to a real route or an in-page anchor — no dead links found (static
  audit against the route table).
- **Errors:** 0 page errors, 0 console errors across all probe runs.

## 4. Not tested / owed (honest gaps — do not call these passed)

- **WebKit variants** (iPhone 390 px, reduced-motion, WebGL-blocked):
  could not run — WebKit cannot launch in this VM incarnation (see §2).
  The only WebKit evidence in Phase 5 is one screenshot from before the
  VM restart (`probe4-webkit-iphone-characters-5s.png`: Reel renders in
  3D on the characters page at 390 px). Phase 4's own probes covered
  these tiers; they need a re-run where WebKit works.
- **Live Preview routes + cold-start timing:** verified on the Phase 5
  Preview in §5 (19/19 routes 200; first hit 7.6 s). Interactive
  live-browser UAT on the Preview is still owed by QA.
- **Supabase-mode sign-in:** unchanged code path, not re-exercised (no
  env vars in this VM — demo mode only).
- **Real-Safari phone test (user):** still the final proof for the 3D
  viewers, per the Phase 4 notes — Playwright Chromium is software GL.
- **Gate 2 on the demo project:** the demo has 31 unlinked S5–S7 shots
  (pre-existing); Gate 2 approval was proven on a fresh mock project
  instead (auto-link 60/60). Linking the demo's 31 shots by hand is
  owed if the demo is meant to reach Gate 2.

## 5. Deploy

- Fix commit `052591b` pushed to `origin/rebuild-premium`.
- Preview deploy via `scripts/deploy_vercel.py --deploy --target preview`:
  first attempt failed on the 2nd file (`upload_file failed: Error: query
  day connector grant`); a single-file upload re-test then succeeded in
  ~15 s, and a second full attempt completed: **deployment
  `dpl_8icBpThK3d5XeqYnsN66Si2dSSop`**,
  https://story-to-screen-studio-qca7mg74y-rtumma756.vercel.app.
  Live-verified after deploy: **all 19 routes 200**; the served story
  chunk contains "even thirds" (N1) and the storyboard chunk contains the
  new move-notice code (N2); GLB 200 (85,152 B), poster 200 (25,619 B),
  GitHub-raw still 200 (904,539 B — matches the Phase 1 figure); landing
  HTML carries `raw.githubusercontent.com` media URLs, so
  `NEXT_PUBLIC_MEDIA_BASE` is set on the deployment. First hit 7.6 s,
  warm landing 5.2 s, warm storyboard 2.4 s (via this VM's egress proxy).
- `NEXT_PUBLIC_MEDIA_BASE` was not changed (still set on the Vercel
  project from earlier phases); the deploy script's FILES list needed no
  extension (only existing files changed; new files are docs-only).

## 6. Observations for QA (not bugs, not fixed — out of Phase 5 scope)

1. **Gate 1 Lock needs Save first.** Mock characters start with an empty
   look; the "Lock this look" button enables as soon as you type a look,
   but `lockCharacterLook` reads the *saved* look, so clicking Lock
   before Save errors ("Give Narrator a look first — describe how they
   look, then lock it."). The error message is clear and the flow works
   (type → Save → Lock → approve, verified), but the button enabling
   before the save is a small UX trip. Worth a look, not a Phase 5 fix.
2. **Stills are ~1.9 MB PNGs at 1360×768** served at phone widths —
   the largest single-page weight on the storyboard/library pages.
   WebP + responsive sizing is the obvious next optimization (needs a
   media change on `main`, so it was documented, not done).
3. **Vercel deploy tool is slow** (~15 s per file upload; ~15 min for a
   full deploy) and threw one `query day connector grant` error — if
   that recurs, deploys are blocked on the connector.

## What independent QA should focus on

1. The new Preview (once the deploy lands): all 19 routes 200, first-hit
   cold-start timing, N1/N2 fixes live, BUG-1 redirect live.
2. WebKit re-run of the viewer/fallback tiers where WebKit works
   (reduced-motion poster, WebGL-blocked poster, iPhone canvas).
3. Live-browser UAT as a user (the standing SHIP condition): sign-in,
   all 8 workspaces tap-through, storyboard reorder + reload, character
   edit → unlock → re-lock, audio playback + real volume change, Gate 1
   approval, 390 px + desktop visual.
4. The user's phone test (real Safari) — the discriminator for the 3D
   viewers.
5. Regression: hero/landing unchanged; write/review/gates flows
   untouched except the two nit fixes; `pytest` 52 green.
