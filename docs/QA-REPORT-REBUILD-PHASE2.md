# Story-to-Screen Studio — Independent QA Report: Rebuild Phase 2 (landing + 3D hero)

**QA agent:** independent QA (fresh agent; did not build Phase 2) · **Date:** Dec 9, 2026
**Scope:** Phase 2 only — cinematic landing + "Reel" 3D hero on `rebuild-premium`
**Preview under test:** https://story-to-screen-studio-8619jx5ih-rtumma756.vercel.app
**Deployment:** `dpl_GAUxzNr33nCEHQdpHzcf8LKoFwwW` (branch `rebuild-premium` @ `f00d124`,
5 Phase 2 commits on top of Phase 1 @ `009ccf1`)
**Production/main:** untouched — `main` still at `e0cb93c`, merge-base(`main`, HEAD) = `e0cb93c`.
Nothing was merged. No code was modified by QA (probe scripts + evidence only).

**Verdict: CONDITIONAL SHIP** — the landing and the 3D hero work as specified in every
probeable configuration, but one High-severity regression must be fixed first:
signed-out `/settings` renders a completely blank page (BUG-1). Fix it, re-probe
`/settings` signed-out, and this becomes a ship. The signed-in shell could not be
verified live (BLOCKED, see §5) and the real-iPhone + live-browser UAT are still owed
before handover to the user — they are conditions of the standing pre-handover gate,
not of this branch.

**Scope note — the branch moved during this QA.** When QA started, HEAD was `f00d124`
(5 Phase 2 commits). During the run, 5 Phase 3 commits landed on `rebuild-premium`
(`3cbc7ed` … `341f2e2`, new Preview `dpl_GhZYeYB32mV7asWzGtTVUH5TBxG8`). This report
covers **only the Phase 2 deployment `dpl_GAUx…`**. Local checks (pytest, build) were
re-run in a worktree pinned at `f00d124` to keep them airtight; all live probes hit
the immutable Phase 2 Preview URL. The Phase 3 work is out of scope here.

## 1. What was verified, and how

Independent probes written fresh for this QA (Playwright `chromium` + `webkit` v2388,
iPhone 390×844 DPR 3 and desktop 1280×900), all against the **live Preview URL** —
not a local build. (The builder's probe evidence was gathered against a local
`next start :3129`; QA re-ran everything live.) Browsers were driven through a
localhost forward proxy that adds the VM egress-proxy auth (Chromium/WebKit proxy
handling rejects the egress proxy directly); this is a QA-environment workaround,
not a product finding. Evidence JSONs + screenshots:
`docs/phase2/qa-independent/` (`chromium-desktop.json`, `chromium-iphone.json`,
`webkit-iphone.json`, `webkit-mmreduce.json`, `webkit-webglblocked.json`,
`routes-signin.json`, `signin-settings-focus.json`, `signup-retry.json`,
`stills-final.json`, `stills-poster-check.json`, `webkit-mmreduce.png`,
`settings-signed-out.png`).

## 2. Results — passed

| # | Check | Evidence |
|---|---|---|
| 1 | Landing headline exactly "From Imagination to the Big Screen." | Exact-text match in Chromium desktop/iPhone and WebKit iPhone + reduced-motion + WebGL-blocked runs |
| 2 | Supporting text exactly as specified | Exact-text match, same runs |
| 3 | CTAs "Create Your Film" → `/new`, "Explore the Studio" → `/movies` | hrefs verified; real clicks in fresh contexts land on `/signin?next=/new` and `/signin` respectively (signed-out redirect) |
| 4 | Desktop hero is two-column (copy left, 3D stage right) | Grid `564px 460px`, copy x=116, stage x=704 |
| 5 | Phone hero stacks (copy above stage) | 390px: copy top 161.5, stage top 628.6, single `318px` column |
| 6 | 390px zero horizontal overflow | `scrollWidth == innerWidth == 390`, `overflowX: 0`, Chromium + WebKit |
| 7 | 3D canvas mounts on live Preview | `data-hero3d-tier: canvas`, 1 `<canvas>`, Chromium desktop + Chromium iPhone + WebKit iPhone |
| 8 | GLB fetch 200, posters 200 | `director.glb` 200 / 85,152 B; `poster-director.jpg` 200 / 25,619 B; `poster-camera.jpg` 200 / 26,260 B |
| 9 | GLB structure is the claimed Blender rig | Parsed the GLB JSON chunk independently: valid glTF 2.0, Blender exporter, animations `entrance` (25 ch) / `idle` (24) / `transform` (24), 12 joints, 24 meshes, 5 materials (`DirectorDark`, `DirectorGold`, `DirectorRec`, `DirectorIvory`, `DirectorLens`), no textures |
| 10 | Entrance → idle → auto-transform (director → camera) | `data-hero3d-form` flips to `camera` ~3 s after mount, all three canvas runs |
| 11 | Manual transform toggle both ways | Button flips form `camera → director → camera`; verified in all three canvas runs |
| 12 | Pointer parallax changes the render | Canvas pixel-diff after two pointer moves (Chromium-desktop run 1 and WebKit iPhone; Chromium re-runs inconclusive — screenshot timeouts under SwiftShader load, see §6) |
| 13 | Lazy chunk not in initial bundle | Downloaded all 8 initial JS chunks from the live Preview (725,621 B total): none contains `WebGLRenderer`. The three.js code lives in 3 lazy chunks (`0p1-2nzrx0c7z.js` 461,460 B, `301mj15unhwf1.js` 524,953 B, `2_h0of1dlgj9c.js` 98,378 B — each contains `WebGLRenderer`), fetched only on canvas runs |
| 14 | Reduced-motion tier | WebKit `prefers-reduced-motion: reduce`: `poster-reduced-motion`, no canvas, **no GLB fetch, none of the 3 three.js chunks fetched**, 0 console/page errors. Poster still renders (screenshot `webkit-mmreduce.png`: designed director still + "stills, motion reduced" caption) |
| 15 | WebGL-blocked tier | WebKit with `getContext` stubbed null: `poster-failed`, no canvas, designed poster shown (1 active poster img), exactly 2 console errors — both the expected `THREE.WebGLRenderer: Error creating WebGL context` — 0 page errors, 0 failed requests |
| 16 | Poster-tier transform toggle | In both `poster-reduced-motion` and `poster-failed`: button flips form `director → camera → director` and the active poster crossfades (index 0 → 1) |
| 17 | Demo player plays | "Watch the demo film" starts clip 1 (`hero-1-opening.mp4`, `readyState 4`, `currentTime` advancing, not paused) — Chromium desktop, Chromium iPhone, WebKit iPhone |
| 18 | Storyboard S1–S4 stills intact, real media | All 15 still `<img>`s load (`naturalWidth` 1360), 0 failed requests. (Earlier short waits caught them mid-download — each still is ~1.8 MB and takes ~3–4 s through the egress proxy; a 120 s settle check passes clean.) No placeholders, no new video work |
| 19 | No console errors / page errors / failed requests | 0 / 0 / 0 in every canvas and reduced-motion run (WebGL-blocked excepted: the 2 expected context errors, §15) |
| 20 | pytest 52 passed, 0 failed | Re-run in a worktree pinned at `f00d124`: `52 passed, 1 warning`. See correction in §4 — no new tests were added; the +10 is the HTTP suite now running |
| 21 | `npm run build` green, 14 routes | Build green on Phase 2 state; route table is the Phase 2 set only (`/`, `/_not-found`, `/movies`, `/movies/[id]`, `gates`, `production`, `review`, `storyboard`, `voices`, `write`, `/movies/films`, `/new`, `/settings`, `/signin`) — no Phase 3 routes |
| 22 | Route sweep signed-out (13 routes) | `/` 200, `/signin` 200; `/movies`, `/movies/demo-four-gitas` (+ `write`/`review`/`gates`/`storyboard`/`voices`/`production`), `/movies/films`, `/new` all redirect to `/signin` (live, ~2–4 s). **Except `/settings` — see BUG-1** |
| 23 | Sign-in redirect works | `/movies` → `/signin`, `/new` → `/signin?next=/new`, `/movies/demo-four-gitas` → `/signin` (fresh contexts, timed 1.9–3.9 s) |
| 24 | No dead links on the landing | All 5 internal hrefs (`/`, `/new`, `/signin`, `/movies`, `/settings`) return HTTP 200 |
| 25 | Fold-in cleanup confirmed | `docs/QA-REPORT-PRODUCTION-MERGE.md` is NOT in `rebuild-premium` (`git ls-files` empty). (It is not on `main` either.) |
| 26 | Deploy script covers the new files | `scripts/deploy_vercel.py` FILES lists all 5 `hero3d` components + `director.glb` + both posters |
| 27 | Reduced-motion single source of truth | `layout.tsx` inline script sets `documentElement.dataset.reduceMotion` from the stored `studio-motion` override or the OS query; `CinematicHero3D` reads only that dataset value — no second `matchMedia` read in the hero path |

First-canvas timing under software GL (SwiftShader / WebKit software rendering):
12–38 s across runs — slow, but this is the probe environment's software renderer,
not a device GPU; do not read it as a production load time. On a real GPU it will be
far faster; low-end-device performance is still unmeasured (§5).

## 3. Bugs found

### BUG-1 — HIGH — Signed-out `/settings` renders a completely blank page (no redirect, no content)

- **What:** A signed-out visitor on `/settings` gets an empty white page forever.
  Fresh context, 15 s wait: URL stays `/settings`, `document.body.innerText` is
  empty (0 chars), no `<h1>`, AppShell renders only `<div class="shell"
  aria-hidden="true" />`. Screenshot: `docs/phase2/qa-independent/settings-signed-out.png`
  (5 KB, blank).
- **Why (root cause, verified in code):** `/settings/page.tsx` has **no session
  redirect** — unlike every other AppShell page (`/movies`, `/movies/[id]/*`,
  `/movies/films` all `router.replace("/signin")` when signed out). The Phase 2
  AppShell sliver fix (`if (!checked || !session) return <div className="shell"
  aria-hidden="true" />`) assumes "the page itself still redirects" — true for
  `/movies` and `/new`, false for `/settings`. In Phase 1 the same page rendered
  the full shell + settings content (no blank guard existed at `009ccf1`), so this
  is a **Phase 2 regression**, not a pre-existing gap.
- **Reach:** the landing links `/settings` (one of its 5 internal links), so a
  public visitor reaches the blank page in one click, with no way forward except
  the browser Back button.
- **Fix:** add the same signed-out redirect to `/settings/page.tsx` as `/movies`
  uses (`router.replace("/signin")` when `getSession()` is null), then re-probe
  signed-out `/settings` — expect `/signin` within a few seconds.
- **Not a duplicate of the builder's claim:** the builder's notes say "/movies
  signed-out still redirects" — that part is true and was re-verified (§2 #22–23).
  `/settings` was never checked.

### BUG-2 — LOW (builder-claim correction, not a product defect) — "10 new tests" is inaccurate

- The builder claims Phase 2 added 10 tests (42/1 baseline → 52/0). The test files
  are **byte-identical** between `009ccf1` and `f00d124` (`git diff … -- apps/api/tests/`
  is empty; same 52 `def test_` functions). The +10 is `test_api_http.py` (10 tests)
  now *running* instead of skipping: it starts with
  `pytest.importorskip("fastapi")`, and at audit time fastapi/httpx were not
  installed in the VM venv, so the whole module skipped as 1 skip (42 passed +
  1 skipped). The venv now has the deps, so all 52 pass. The suite result itself
  (52 passed, 0 failed) is genuine and was re-verified by QA — only the "10 new
  tests" framing is wrong. No action needed beyond correcting the record; Phase 2
  adds no API test coverage of its own (it is a landing/3D change, so that is
  unsurprising, but the claim should not stand).

## 4. Claim check — builder statements verified or corrected

| Builder claim | QA verdict |
|---|---|
| Headline / sub / CTAs exact | **Verified** live (§2 #1–3) |
| Canvas mounts, auto-transform, toggle both ways | **Verified** live, 3 engines (§2 #7, #10–11) |
| Reduced-motion: no canvas, no GLB, no decoder fetch | **Verified** — no GLB and none of the 3 three.js chunks (§2 #14). (One QA-check subtlety: 5 other lazy chunks *do* load in reduced-motion runs; content-checked, none contains three.js — they are shared framer-motion/framework chunks, not the 3D code.) |
| WebGL-blocked: `poster-failed`, designed poster | **Verified** (§2 #15). Note: the GLB *is* fetched in this tier (preload fires before the canvas fails) — harmless, and consistent with the design. |
| Lazy chunk not in initial bundle | **Verified** by downloading the live initial chunks (§2 #13) |
| pytest 52 passed, 0 failed | **Verified** — but see BUG-2: no new tests; the +10 is the HTTP suite un-skipping |
| `npm run build` green, 14 routes | **Verified** |
| "10 new tests should exist" | **Incorrect** (BUG-2) |
| "/movies signed-out still redirects" | **Verified** |
| Fold-in cleanup (production QA report removed) | **Verified** (§2 #25) |
| "Real-iPhone rendering is NOT proven" | **Agreed — still open** (§5) |

## 5. Not tested / blocked

- **Signed-in shell and signed-in film pages — BLOCKED, not verified.** The Preview
  runs in **Supabase Auth mode** (confirmed live: "Create an account" is shown;
  fake credentials are correctly rejected with `Invalid login credentials`). Demo
  sign-in (any email) does not apply there, and sign-up requires **email
  confirmation** (verified: sign-up returns "Account created — check your email to
  confirm it, then sign in"). QA created one unconfirmed test account,
  `s2s-qa-phase2-20261209@gmail.com`, which cannot sign in without confirmation and
  whose mailbox QA does not control — **please delete it from Supabase Auth if
  unwanted.** Code inspection says the signed-in path is low-risk (the AppShell
  change only gates on `checked` + session; with a session it renders the full
  shell as before), but per the standing rule that is not a verification. Needs a
  confirmed test account (or the user's sign-in) before the signed-in shell,
  `/movies` list, film overview, storyboard/voices/production pages can be marked
  verified on this Preview.
- **Live-browser UAT** (agent with browser control: full tap-through) — **NOT TESTED**.
- **Real-iPhone / real Safari phone test — NOT TESTED, explicitly open.** Playwright
  WebKit is software GL. The builder reports AURI's real-Safari phone test Dec 9
  (~9:20 a.m.) was still flat after 60 s — the same real-iOS GPU/WKWebView failure
  could apply here. **Do NOT claim the 3D hero works on iPhone on probe evidence.**
  The discriminator the desktop probes cannot settle: real Safari, 60 s wait —
  3D canvas, or poster fallback? The poster fallback is the designed safety net,
  but its real-phone behaviour is equally unproven.
- **Low-end-device performance** — not measured (first canvas 12–38 s under software
  GL; real-GPU timing unknown).

## 6. QA-environment notes (not product findings)

- Playwright real-clicks on the hero CTAs intermittently timed out under SwiftShader
  load in long probe runs; the buttons are **not** covered (`elementFromPoint` at
  their centres returns the buttons themselves) and real clicks succeed in fresh
  contexts. Probe artifact, not a site bug.
- Full-page screenshots under SwiftShader/DPR 3 sometimes time out (15–30 s);
  affected screenshots were skipped, checks were not. Parallax is therefore marked
  passed on the two runs where the pixel-diff completed (Chromium-desktop run 1,
  WebKit iPhone), with the re-run timeouts recorded as inconclusive, not as fails.
- The stills check initially "failed" in every run because each still is ~1.8 MB
  and takes ~3–4 s through the egress proxy; a 120 s settle check passes all 15
  with 0 failed requests. Slow proxy, not broken media.

## 7. Conditions for SHIP

1. **Fix BUG-1** (add the signed-out redirect to `/settings`), redeploy the Preview,
   and re-probe signed-out `/settings` — expect a redirect to `/signin`.
2. **Signed-in shell verification** (needs a confirmed Supabase test account or the
   user's sign-in) — owed before handover, per the pre-handover gate.
3. **Live-browser UAT + real-iPhone test** (60 s wait in real Safari: 3D or poster?)
   — owed before handover to the user, per the standing pre-handover gate. The
   phone test is the final proof for the 3D hero; nothing in this report substitutes
   for it.

## 8. Verdict

**CONDITIONAL SHIP.** The Phase 2 landing and 3D hero are built as specified and
verified live across Chromium desktop, Chromium iPhone 390px, and WebKit iPhone
390px, including all three fallback tiers, lazy loading, and the full regression
set that could be run — with exactly one High-severity regression (blank signed-out
`/settings`) standing between this and a clean ship. Fix BUG-1 and re-verify that
one route; the rest of the conditions (signed-in shell, live-browser UAT, real-iPhone
test) are handover gates, not branch blockers.
