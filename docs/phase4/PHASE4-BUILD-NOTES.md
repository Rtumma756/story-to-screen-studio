# Phase 4 Build Notes — Advanced interactive experiences (rebuild-premium)

**HEAD:** `a2fa188` (Phase 4) + BUG-1 fix below · **Preview (Phase 4):** https://story-to-screen-studio-nl46qp12r-rtumma756.vercel.app
**Deployment (Phase 4):** `dpl_4bjKWuncmsm5p7Awoh29mTTyYjmb` (READY — all checked routes 200) · **Production untouched** (main / `dpl_8AJf1ASrY2PLDwowzgwv8e4iE78n`).

## BUG-1 fix (Phase 2 QA, High) — signed-out /settings was a blank page
- **Bug:** signed-out `/settings` rendered a completely blank page (URL stayed `/settings`, body 0 chars, only a blank AppShell div). Root cause: `settings/page.tsx` had no session redirect, while the Phase 2 AppShell sliver fix returns a blank shell when signed out, assuming "the page itself still redirects" — false here. In Phase 1 the page rendered content. The landing links `/settings`, so a public visitor hit a blank page in one click.
- **Fix** (commit `4e3a3f2`): added the same `useEffect` + `router.replace("/signin")` redirect `/movies` uses to `settings/page.tsx`. One file, no other change.
- **Re-probe** (`docs/phase4/probe-bug1.mjs`, WebKit): local build — signed-out `/settings` → `/signin` (434 body chars, sign-in form present), signed-in `/settings` → renders Settings with providers (1,290 chars), 0 errors. **Preview re-deploy** `dpl_6dvfR6BnJM4F4cB5QT2xjLaS8Jh8` (https://story-to-screen-studio-kdmirofxl-rtumma756.vercel.app, READY) — signed-out → `/signin` (sign-in form present), signed-in → Settings with providers (1,296 chars), 0 errors. Note: the fresh Preview was slow on first hit (cold start ~42 s for the first curl; the probe needed its goto timeout raised 60 s → 180 s). That is cold-start latency, not the bug.
- **Current Preview (with BUG-1 fix):** https://story-to-screen-studio-kdmirofxl-rtumma756.vercel.app — QA should use this one, not the Phase 4-only Preview above.

## What was built

### 1. Interactive Character Viewer (`app/components/viewer/InteractiveCharacterViewer.tsx`)
Mounted on Character Studio, above the character cards. Works with REAL 3D assets only:
- **Reel** is the demonstrable character: his real GLB (entrance 1.2 s, idle 4 s loop, transform 2.4 s) plays in the viewer, loaded through the hero's `AssetLoader` (`useDirectorGLB` / `preloadDirectorGLB` — reused, not duplicated).
- **The five Gita characters have NO 3D models** (Narrator, Krishna, Arjuna, Uddhava, Avanti Brahmin). Each renders the honest 2D reference state — a dashed card with a "3D model not yet built" pill and the written look description. No canvas, no fake rotation, no pretend controls. No Blender models of Krishna/Arjuna were built (out of scope and sensitive). The viewer takes a `ViewerCharacter { glbUrl }`, so a character GLB can be added later and the same controls will drive it.
- Controls: 360° drag rotation (drei OrbitControls), zoom (pinch/scroll/buttons + turntable auto-rotate), camera presets (Wide / Front / Side / Close-up), lighting presets, atmosphere toggle, play/pause, transform toggle, clip switching.
- **Expression previews are honestly unavailable for Reel** — his face is a camera lens with no facial rig. The three expression buttons are disabled with the reason stated, never a fake picker.

### 2. Animation previews + AnimationStateManager (`viewer/AnimationStateManager.tsx`)
The single state owner for viewer animation state (clip, playing, form, camera preset/mode, lighting, auto-rotate, zoom, effects, `clipSeq`). The R3F scene only executes it; the hero's `MechanicalTransformationEngine` is untouched (it keeps its own self-contained state machine for the landing). All three real clips are playable with crossfades; transform plays forward or in reverse and holds the end pose (camera form gets the procedural bob, as in the hero); transforming back fades into the idle loop.

### 3. 3D Scene Preview (`viewer/Storyboard3DViewer.tsx`, `viewer/CinematicScenePreview.tsx`)
Mounted on the Storyboard page, above the scene list. The demo project has NO scene 3D assets, so the honest implementation is a **preview stage, labelled as such everywhere**: Reel stands in a procedural set (floor, curved backdrop, pillars, platform — geometry only) with real camera controls, camera presets, lighting presets, and a camera-movement preview (wide → close-up → side, 7 s GSAP path, skippable, any drag takes over instantly). The scene's real 2D still sits beside it, labelled a 2D reference. Nothing is presented as the generated scene. Scene picker switches scenes 1–7 (stills from the first linked shot, else the library still for that scene).

### 4. LightingAndEffects (`viewer/LightingAndEffects.tsx`)
One preset table shared by both viewers: Studio / Golden hour / Night / Spotlight (key/fill/rim/ambient/env/exposure). Real R3F lights + procedural RoomEnvironment (no downloaded HDRI, no paid assets). Same preset name means the same light in both viewers.

### 5. Cinematic transitions (`app/components/CinematicTransition.tsx`)
- `CinematicLink` — a short gold sweep + "Entering…" line (≤ 0.65 s) before navigating. Used for the landing **Create Your Film** CTA → `/new`, and for a new **Enter Production →** button on the Storyboard summary card → `/movies/[id]/production`.
- `EntranceMotion` — the New Film wizard fades/slides in (the destination of Create Your Film).
- Both are fast, skippable (tap anywhere / Skip button navigates at once), and reduced-motion safe: with reduced motion there is no overlay and no slide — navigation and render happen immediately.

### 6. ViewerCanvas (`viewer/ViewerCanvas.tsx`)
Shared lazy canvas wrapper with the Phase 2 hero's fallback tiers (`poster-reduced-motion` / `poster-loading` / `canvas` / `poster-failed`), same rules: lazy chunk, mounts only near viewport, pauses offscreen (`frameloop="never"`), DPR capped 1.5 mobile / 2 desktop, `powerPreference: "low-power"`, GLB preloaded on near-viewport, reduced motion read from the single source of truth (`documentElement.dataset.reduceMotion`). In the poster tier the transform toggle crossfades the two real Blender stills.

### Reuse (not duplication)
Reused as-is: `AssetLoader` (GLB load/preload), the hero's poster stills, the orientation fix (scene rotated 180°), RoomEnvironment pattern, GSAP, the `.card/.btn/.pill/.choice/.chips` tokens. `CameraController` (hero pointer parallax) was NOT reused in the viewers — it is hero-specific; the viewers use drei OrbitControls for inspection, which is a different job. `MechanicalTransformationEngine` was NOT reused — it owns the landing's auto-transform state machine; the viewers need externally-driven clip control, so `ReelScene` (`viewer/ReelScene.tsx`) implements the same mixer pattern under the AnimationStateManager.

## Bugs found by probing and fixed by the builder
1. **Transform replayed in reverse after finishing as a camera.** The `transformFinished` dispatch re-ran the clip effect (it depended on `clip`/`form`), replaying the transform backwards. Fixed with `clipSeq`: the scene effect depends on `clipSeq` only, bumped per fresh request; finishing as a camera does not bump it. Finishing back to director DOES bump it, so the idle loop genuinely resumes.
2. **Close-up preset cropped the head.** It looked at the chest (y 1.1) from 2.6 away. Presets now carry their own look target; Close-up looks at the face (y ≈ 1.9, the lens).
3. **Status line said "Transforming…" while the camera form was held.** `setForm` no longer flips `form` at click time — `form` only changes when the transform finishes, so labels always describe the form Reel is actually in.
4. **Poster tier ignored the transform toggle under reduced motion.** The poster now shows the form being transformed into while a transform is requested (the canvas tier is unaffected — the poster is hidden there).

## Self-test evidence (builder — NOT a QA verdict)
- `npm run build`: green; 16 routes.
- `pytest apps/api/tests`: **52 passed** — matches the Phase 2/3 baseline, no regression.
- Local `next start` (port 3130): all 16 routes **200**.
- Playwright probes (`docs/phase4/probe-phase4.mjs`, WebKit v2388 + Chromium, probe JSON/PNGs in `docs/phase4/`):
  - **webkit-iphone 390×844:** character viewer reaches `canvas` tier by 5 s, GLB 200; Transform clip → `transform/camera` and STAYS there after presets; scene viewer `canvas` tier, camera-move preview enters `move` mode; landing overlay seen, lands on `/new`; 5 Gita reference cards, no canvas in any; **0 page errors, 0 console errors, no horizontal overflow**.
  - **chromium-iphone:** same — canvas tiers, transform holds, 0 errors, no overflow.
  - **webkit-desktop:** same; note the transition completed after the 1.8 s sample point under software-GL load (overlay still up at 1.8 s, on `/new` by the final sample) — the overlay is skippable, so nobody is stuck; see Known limitations.
  - **webkit-mm-reduce:** `poster-reduced-motion` on both viewers, **no canvas, no GLB request** (only the poster JPG), no overlay on the transition (direct navigation to `/new`), 0 errors.
  - **webkit-webgl-blocked:** `poster-failed` on both viewers, designed poster shown; the only console errors are the expected `THREE.WebGLRenderer: Error creating WebGL context` pairs (2 per viewer mount — character, scene, hero), same class as Phase 2.
  - Screenshots verified by eye: close-up now frames the lens face; the held camera form shows the lens, antenna, horizontal body and side-rail arms.
- **Real-iPhone rendering is NOT proven by this round.** Playwright WebKit is software GL — it mounts the canvas exactly as it did for AURI, while AURI's real-Safari phone test (Dec 9, ~9:20 a.m.) was still flat after 60 s. The same could apply here. The poster fallback is the designed safety net. Do not call the viewers "works on iPhone" on the basis of these probes — the user's real-Safari phone test is the discriminator.

## Known limitations / honest gates
- Gita characters: no 3D models, no expression previews (see §1). Adding a character GLB later is a data change (`glbUrl`), not a viewer rebuild.
- Expressions: not available for Reel (no facial rig) — disabled buttons with the reason, not a fake picker.
- Scene preview is a procedural preview stage, not the generated scene (see §3).
- Fresh-context deep links to a film page redirect to `/movies` first (pre-existing: the demo project is seeded on `/movies`). The probe visits `/movies` first for that reason.
- The camera-move preview runs once per tap (7 s) and then hands control back to orbit; it does not loop.
- Under heavy software-GL load the landing transition can take > 1.8 s to land (desktop WebKit probe); it is skippable throughout.
- The `docs/phase2/probe-*.png` untracked files and `docs/QA-REPORT-REBUILD-PHASE3.md` in the working tree are not mine (Phase 2 / parallel Phase 3 QA); I did not touch them. Probe outputs for this phase (`docs/phase4/probe-*.json/.png`) are left untracked, as in Phase 2; only the probe script and these notes are committed.

## What independent QA should focus on
1. Character Studio on the Preview (demo sign-in): Reel viewer mounts, drag to rotate 360°, zoom buttons + pinch, all 3 clips play, transform both ways and HOLDS as a camera (must not flip back on its own), pause holds the pose, Close-up frames the lens, lighting presets visibly change the light, turntable rotates, expressions are disabled with the reason.
2. The five Gita reference cards: "3D model not yet built" pill, no canvas, no fake controls.
3. Storyboard: preview stage is clearly labelled a preview stage (not the scene); camera-move preview plays and Skip/drag takes over; scene picker switches scenes and stills; the 2D still stays labelled 2D.
4. Transitions: Create Your Film shows the sweep then opens `/new`; Enter Production shows the sweep then opens Production; both skip on tap; with reduced motion neither shows an overlay.
5. Fallback tiers: reduced-motion (poster, no GLB fetch), WebGL-blocked (poster-failed).
6. 390 px: zero overflow on both pages, controls reachable, stage not clipped; desktop clean.
7. Regression: hero/landing unchanged (same GLB, same posters); all 16 routes 200; write/review/gates flows untouched.
8. **Phone test (user): real Safari, 60 s wait — 3D canvas or poster?** The discriminator the desktop probes cannot settle.
