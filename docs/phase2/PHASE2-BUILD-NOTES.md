# Story-to-Screen Studio — Phase 2 Build Notes (rebuild-premium)

**Builder:** Phase 2 builder · **Date:** Dec 9, 2026 · **Scope:** landing + first
wow (3D hero) only. No Phase 3/4 work. No self-certification — independent QA
verifies this afterwards.
**Preview:** https://story-to-screen-studio-8619jx5ih-rtumma756.vercel.app
**Deployment:** `dpl_GAUxzNr33nCEHQdpHzcf8LKoFwwW` (READY) · **Production untouched**
(main / `dpl_8AJf1ASrY2PLDwowzgwv8e4iE78n`).

> Note (Phase 5): the deployment ID above was missing from these notes — it
> lived only in commit `f00d124` and the Phase 2 QA report. Added here so
> every phase's build notes carry its deployment ID.

## What was built

### 1. Cinematic landing (re-skin, same real media)
- Headline is now exactly **"From Imagination to the Big Screen."** with the
  specified supporting text and CTAs **"Create Your Film"** (→ `/new`) and
  **"Explore the Studio"** (→ `/movies`).
- Demo film player, storyboard strip (S1–S4 stills), feature strip and
  3-step how-it-works are unchanged in content — same existing media, same
  honest framing, re-skinned to the cinematic tokens. Desktop hero is a
  two-column grid (copy left, 3D stage right); phones stack.
- Framer Motion fades/slides the hero copy and stage in; the "Watch the demo
  film" link still starts clip 1 in the on-page player.

### 2. "Reel", the mechanical director — original Blender character
- Modelled + rigged from primitives in `docs/blender/build_director.py`
  (Blender 4.5.3 LTS, `~/.local/blender/blender-4.5.3-linux-x64/blender`).
  Original design: a director figure whose face is a camera lens, with a
  gold chest plate, red recording dot and antenna — it transforms into a
  cinema camera (horizontal body, lens housing at the front, arms as side
  rails, legs splayed as a stand). No copied characters, logos, or models.
- Rig: 12 bones (flat hierarchy under Root), 24 rigid bone-parented parts,
  5 materials (dark metal / ivory / champagne-gold / lens glass / rec red).
- Clips (30 fps): `entrance` 1.2 s (grow + turn-in), `idle` 4 s loop,
  `transform` 2.4 s (director → camera, per-bone stagger, full spin, small
  hop). The hero replays `transform` in reverse for camera → director, so
  one sequence covers both directions.
- Deliverable is the **RAW GLB** (`apps/web/public/hero3d/director.glb`,
  **85,152 B**, gzip ~16 KB): Draco was dropped — it saves only ~18 KB, but
  its decoder (512 KB js + 192 KB wasm) cannot be uploaded by the deploy
  script at all (128 KB single-argument limit on the upload tool; verified
  empirically — `Argument list too long`). Raw also skips the decoder WASM
  download, so the first frame arrives sooner. The Draco export is kept in
  `docs/blender/` for reference only.
- Keyframing is change-only (bones at rest get no keys) — that is what took
  the GLB from 164 KB to 67 KB (Draco) / 85 KB (raw).
- Posters: Blender EEVEE renders of both forms
  (`public/hero3d/poster-director.jpg` 25,619 B, `poster-camera.jpg`
  26,260 B, 900 px). Source `.blend` + raw GLB in `docs/blender/`.

### 3. Hero 3D components (`apps/web/app/components/hero3d/`)
- `CinematicHero3D.tsx` — stage, tiers, lazy mount, transform control.
- `HeroCanvas.tsx` — R3F Canvas (dynamic, ssr false) + error boundary.
- `MechanicalTransformationEngine.tsx` — mixer state machine
  (entrance → idle → transform → held camera pose + procedural bob →
  reverse → idle), GSAP entrance dolly + transform light pulse,
  RoomEnvironment PMREM (procedural, no download) so the metals read.
- `CameraController.tsx` — pointer parallax, camera looks at the chest.
- `AssetLoader.tsx` — `useGLTF` + preload (dynamic-imported only).

### 4. Performance + fallback tiers (`data-hero3d-tier`)
- `poster-loading` — animated poster cover (float + crossfade + glow) while
  the GLB loads, so the wait reads as alive, never broken.
- `canvas` — live R3F scene. Lazy chunk (dynamic import); mounts only when
  the hero is near the viewport (240 px rootMargin); `frameloop="never"`
  offscreen; DPR capped 1.5 mobile / 2 desktop; `powerPreference:
  "low-power"`; GLB preloaded on near-viewport.
- `poster-reduced-motion` — reduced motion reads ONE source of truth
  (`document.documentElement.dataset.reduceMotion`, set by a layout inline
  script from the stored `studio-motion` override or the OS query). The
  canvas never mounts and the GLB/decoder are never fetched (verified).
- `poster-failed` — WebGL/context failure falls back to the designed 2D
  poster presentation (both stills, crossfade control still works).

### 5. AURI iOS lessons applied
- Single-source-of-truth reduced motion (fix3: no second raw matchMedia
  read anywhere in the hero path).
- Animated (not static) loading cover (fix4: a static cover during a long
  first frame was misread as "flat").
- GLB preloaded on near-viewport instead of after the lazy chunk (fix4).
- `powerPreference: "low-power"` (fix4: the known iOS high-performance
  failure mode does not apply).
- **Orientation fix found by probing:** the glTF exporter maps Blender +Y
  (the character's front) to glTF −Z, so the first build showed the
  character's BACK. The loaded scene is rotated 180° in the engine.
- **Dark-metals fix found by probing:** metalness ~0.65 with no environment
  map rendered near-black. Fixed with a procedural RoomEnvironment PMREM
  (no download) + brighter key light.

### 6. Folded-in cleanup (parent follow-up)
- Deleted `docs/QA-REPORT-PRODUCTION-MERGE.md` from rebuild-premium (it was
  swept in by `git add -A`; it belongs on main).
- Fixed the transient ~14px sliver under the top bar on signed-out shell
  renders: `AppShell` now renders a blank shell until its session check
  completes, and renders nothing when signed out (the page still redirects
  to `/signin`). Trivial, verified in the probes (no shell chrome on a
  signed-out load — the landing is the public page; `/movies` signed-out
  still redirects).

## Sizes
- GLB (raw): 85,152 B (gzip ~16 KB). Posters: ~26 KB each.
- Lazy 3D JS (three + drei + gsap + engine): ~1.54 MB raw on disk,
  ~470 KB gzip — loads ONLY when the hero is near the viewport, never in
  the initial bundle (verified: reduced-motion runs fetch neither the three
  chunk nor the GLB). No budget was set for this project; AURI's 204,800 B
  budget would not be met — flagging for the user, not claiming otherwise.
- Initial landing JS is unchanged in kind (framework + page + framer-motion
  for the hero copy transitions).

## Self-test evidence (local prod build, `next start` :3129)
- `npm run build` green; 14 routes listed; 13/13 checked routes 200
  (incl. all dynamic film pages); pytest **52 passed, 0 failed**.
- Chromium iPhone 390×844: canvas tier, first frame < 6 s, auto-transform
  director → camera, manual toggle back to director, 0 page errors,
  0 console errors, no horizontal overflow.
- **WebKit (Playwright WebKit v2388) iPhone 390×844 DPR 3: canvas tier,
  WebGL2 "WebKit WebGL", GLB 200, auto-transform + toggle verified,
  0 errors, no overflow. WebKit desktop: canvas tier, same.**
- WebKit reduced-motion: `poster-reduced-motion`, no canvas, no GLB, no
  decoder fetch, 0 errors. WebKit WebGL-blocked: `poster-failed`, no
  canvas, designed poster shown, 2 console errors (the expected WebGL
  context-creation errors).
- Raw-GLB re-probe (Chromium + WebKit iPhone): canvas tier, GLB 200,
  0 errors. [probe files in `docs/phase2/probe-*.json/.png`]

## Known limitations (stated plainly)
- **Real-iPhone rendering is NOT proven by this round.** Playwright WebKit
  (software GL) mounts the canvas in every configuration — exactly as it
  did for AURI — while AURI's real-Safari phone test on Dec 9 (~9:20 a.m.)
  was still flat after a full 60 s, which kills the load-timing theory
  and leaves a real iOS GPU/WKWebView failure as the live explanation.
  The same could apply here: the hero must be judged on a real iPhone in
  real Safari with a 60 s wait, and the poster fallback is the designed
  safety net if it fails. Do not call the 3D hero "works on iPhone" on
  the basis of these probes.
- One transient Playwright screenshot timeout occurred under SwiftShader
  load (renderer busy, not a page error); re-running with a longer
  screenshot timeout completed cleanly. On a real GPU this load is far
  lower, but low-end-device perf is still unmeasured.
- The transform auto-plays once ~3 s after mount; a user who toggles
  before that cancels it implicitly (form state is the single source of
  truth, so no conflict).
- The camera-form poster is a still; the poster tier crossfades stills
  rather than animating a transformation (honest 2D fallback, by design).

## What independent QA should focus on
1. The 3D hero on the Preview: canvas mounts, entrance → idle →
   auto-transform → toggle both ways, pointer parallax, no console errors.
2. Fallback tiers: reduced-motion (poster, no GLB fetch), WebGL-blocked
   (poster-failed), and the loading cover behaviour on a slow network.
3. 390 px: zero overflow, hero CTAs reachable, stage + controls not
   clipped; desktop two-column hero.
4. Regression: all 14 routes 200, demo player + storyboard stills intact,
   sign-in redirect still works (AppShell sliver fix must not break the
   signed-in shell).
5. **Phone test (user): real Safari, 60 s wait — 3D or poster?** This is
   the discriminator the desktop probes cannot settle.
