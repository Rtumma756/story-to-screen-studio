# QA Report — Story-to-Screen Studio Production Merge

**Date:** Dec 9, 2026 (~00:06–06:00 EST, QA run)
**QA agent:** Independent QA (did not build this; no code fixed)
**Scope:** main merged from `weeks-2-4-writing-gates` + `hero-landing` + `seed-schema-fix`, deployed to production
**Production:** https://story-to-screen-studio-rtumma756.vercel.app
**Deployment:** `dpl_8AJf1ASrY2PLDwowzgwv8e4iE78n` (READY, per deploy record)
**Repo:** `~/workspace/story-to-screen-studio`, main at `e0cb93c`
**Previous production:** `dpl_DTURXMipGCrPz14Hx24TZgE5nvi9` at `b842ecc`
**Prior verdicts:** Weeks 2–4 SHIP; hero landing SHIP (fix round CONDITIONAL SHIP, condition closed by live UAT)

## Verdict: SHIP

The merged production build is the new code (hero present; `/write` and `/gates` exist where old production 404'd), all 9 routes return 200, the hero landing renders with a working 5-clip demo player and all 11 stills resolving, signed-out gating behaves exactly as the source designs it, the 390px viewport has no horizontal overflow and no clipped CTAs, the API suite is green (42 passed, 1 skipped), and `npm run build` compiles clean with all 10 routes. **No defects found in this round.** One known Low follow-up (D6, open-redirect hardening) carries over from the hero rerun2 report; it is not a regression and does not block ship. Supabase-mode sign-in end-to-end remains owed (no demo credentials were available to this QA round) — see Blocked / Not tested.

## Check results

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | All routes return 200 | **PASS** | curl (followed): `/` 200, `/movies` 200, `/new` 200, `/signin` 200, `/settings` 200, `/movies/eda5de44-423f-4dad-ad60-d12b83c63f2f` 200, `…/write` 200, `…/review` 200, `…/gates` 200. No server redirects (no `Location` on any route; all client-side). Browser (Chromium/Playwright): same 9 pages, HTTP 200 each. |
| 2 | Hero landing at `/` | **PASS** | Headline "Turn Ideas into Stunning Movies" + subhead; CTAs "Start Creating Free" (×3 incl. nav + footer) and "Watch Demo"; demo player with poster + 5-clip playlist; 4 scene cards (Scene 1 · 0:38, Scene 2 · 0:31, Scene 3 · 0:34, Scene 4 · 0:44); 11-still storyboard strip; feature strip (5 features) + "How it works" (3 steps); S5–S7 disclosure present verbatim: "Stills for scenes 5–7 are still being drawn, so scenes 1–4 are shown here." |
| 3 | 5 hero videos resolve + play | **PASS** | curl HEAD via `raw.githubusercontent.com/Rtumma756/story-to-screen-studio/main/apps/web/public/demo/videos/`: hero-1..5 all 200. In-browser click-through of all 5 playlist items: each swaps `video.src` to the right file and reaches `readyState` 3–4, `duration` 10.04s. Screenshot confirms clip 5 playing (forest hermitage frame, 0:00/0:10, pause control). Poster URL = `…/stills/s1-1.png` (clip 1). |
| 4 | 11 stills resolve, no broken images | **PASS** | curl GET: all 11 stills 200 with byte sizes exactly matching `docs/ASSET-UPLOAD-MANIFEST.md` (e.g. s1-3 904,539; s2-2 2,000,163; s4-1 1,968,529). In-browser: 16/16 `<img>` loaded (`naturalWidth > 0`) after scrolling each into view; in-browser `fetch()` of the 5 questioned stills returned 200 with matching byte counts. Images are `loading="lazy"` (15/16), so stills below the fold / off the horizontal strip edge correctly defer until scrolled into view — that is lazy loading, not breakage (see note N1). |
| 5 | Writing/gates flows signed out | **PASS (expected gating)** | `/new` → client redirect to `/signin?next=/new`; `/movies`, `/movies/<id>`, `…/write`, `…/review`, `…/gates` → client redirect to `/signin`. This is exactly the designed behaviour in source (`getSession()` guard → `router.replace("/signin")` in `new/page.tsx:83`, `movies/[id]/page.tsx:45`, `write/page.tsx:70`, `review/page.tsx:34`, `gates/page.tsx:39`; `/new` preserves the return-to, the D2 fix from the hero round). No redirect is a failure: the prior Preview-era reports never established different signed-out behaviour, and the redirect matches the code. Static HTML of `/new` confirms the flow underneath the gate: "Step 1 of 3 — How do you want to start?", Mode A "Start with an idea" (mock generation) and Mode B "Bring my own screenplay" (import). |
| 6 | `/signin` and `/settings` signed out | **PASS** | `/signin` renders Supabase-mode copy: "Sign in to make your movie." Email/Password/Sign in, "New here? Create an account", "Studio sign-in. Your account is checked against the Studio's database." `/settings` renders (no gate): all providers Mock — $0; "Supabase is connected — sign-in runs through Supabase Auth."; "Projects list from the database; writing and gates data still lives on this device in this phase (full remote persistence needs the API live)." |
| 7 | 390px viewport | **PASS** | Playwright, 390×844: `/` scrollWidth = clientWidth = 390 (no overflow); CTAs measured in-viewport — "▶ Start Creating Free →" x=36 w=318 right=354; "◎ Watch Demo" x=36 w=318 right=354; footer CTA x=16 w=358 right=374. Nav shortens to "Start Free", no clipping. Full-page screenshot visually clean: headline wraps, 5-clip playlist in 2-col grid, 4 scene cards, disclosure, 5 features, 3 steps, footer CTA. `/new` and `/movies` at 390px redirect to `/signin` (signed out), and the sign-in page at 390px also has no overflow (sw=cw=390) — the wizard/list themselves at 390px could not be rendered without a session (see Limitations). Desktop 1280px: no overflow on any page checked. |
| 8 | Regression — API pytest suite | **PASS** | `PYTHONPATH=$HOME/.local/lib/python3.12/site-packages:apps/api python3 -m pytest apps/api/tests -q` → **42 passed, 1 skipped** in 3.94s — exactly the expected count. |
| 9 | Regression — web build | **PASS** | `npm run build` in `apps/web`: compiled clean, TypeScript clean, 10 routes: `/`, `/_not-found`, `/movies`, `/movies/[id]`, `/movies/[id]/gates`, `/movies/[id]/review`, `/movies/[id]/write`, `/new`, `/settings`, `/signin`. |
| 10 | Production is the merged code, not the old build | **PASS** | Hero present at `/` (old production had no hero); `/movies/<id>/write` and `/movies/<id>/gates` return 200 (old production 404'd them — Weeks 2–4 report item 17 recorded the 404s on `dpl_DTURXMipGCrPz14Hx24TZgE5nvi9`); `/settings` carries Weeks 2–4 copy ("Mock screenplay writing is live (Weeks 2–4)"). |
| 11 | Nothing about Many Gitas video work changed | **PASS** | `git log b842ecc..HEAD` shows only the three merges + N1 nit + deploy-refs commits; `git diff --name-only b842ecc..HEAD` contains no gita/film/still/video files. `apps/web/public/demo/stills/` holds only S1–S4 (11 files); no S5–S7 stills exist in the repo. Demo project id `eda5de44-423f-4dad-ad60-d12b83c63f2f` = "The Many Gitas" in `scripts/seed.sql:45` (76 references). |

## Bugs found

**None.** No new defects in this round.

### Notes (not defects)

- **N1 — Stills that look "broken" on first paint are lazy loading, not broken assets.** On first load only 11/16 `<img>` elements report loaded; the remaining 5 (s2-3, s3-1, s3-2, s4-1, s4-2) sit inside the horizontally scrollable storyboard strip (container scrollWidth 2540 vs clientWidth 1088) or below the fold and are never fetched until scrolled into view — zero failed requests for any still in any run. After `scrollIntoView` on each image: 16/16 loaded. All 11 stills independently verified via curl (200 + manifest-exact sizes) and in-browser `fetch()` (200 + matching bytes).
- **N2 — Sandbox-only cert errors, not a production defect.** In this VM, Chromium initially failed all `raw.githubusercontent.com` media with `ERR_CERT_AUTHORITY_INVALID` (the egress proxy MITMs TLS and the sandboxed Chromium does not trust its CA), and Chromium could not reach the egress proxy's IPv6 ULA address directly at all (`ERR_TUNNEL_CONNECTION_FAILED` / `ERR_TIMED_OUT`) — curl and raw sockets through the same proxy worked throughout. Workaround used for this QA: a local CONNECT forwarder on `127.0.0.1:18080` + `--ignore-certificate-errors`. With that, all media loads and plays (see checks 3–4). A real user browser is unaffected; the earlier screenshots showing a black player / grey still boxes were taken in the pre-workaround run. Do not treat those screenshots as evidence of broken media.
- **N3 — One benign failed request in every browser run:** `hero-1-opening.mp4 :: net::ERR_ABORTED` — the browser aborting the initial video preload when the playlist switches source. Not a defect.
- **N4 — Carried-over Low (from hero rerun2, not a regression):** D6 — encoded control characters / dot-dot segments still slip past the sign-in return-to guard and land on a same-origin 404. The previous round judged this class Low and non-blocking; it remains open as a follow-up hardening item. Not re-verified in this round (out of scope for the merge check, no code in the merge touches the guard).

## Blocked / Not tested

- **Supabase-mode sign-in end-to-end (owed).** No demo credentials were available to this QA round, so sign-up/sign-in, remote create/list, the seeded demo project appearing in My Movies, and the full signed-in writing/gates flow (Mode A generation → scene review → Gates 1–2) were **not** verified live on production. The gates are client-side `getSession()` redirects (verified), and the demo-mode engine was verified end-to-end by the Weeks 2–4 QA harness; but live Supabase behaviour on the merged production build is still owed and needs a browser task with credentials. This was already flagged as not-verified in the Weeks 2–4 reports; it is unchanged by this merge.
- **`/new` wizard and `/movies` list at 390px.** Both redirect to `/signin` when signed out, so their 390px layouts could not be rendered in this round. The sign-in page they land on has no overflow at 390px. Verify with a signed-in session.
- **User's phone test.** Per standing rules, the phone test remains the final proof; this QA used desktop Chromium + a 390px viewport only.

## Environment notes (for reproducibility)

- Sandbox egress flapped during the run; transient `ERR_TUNNEL_CONNECTION_FAILED` / `ERR_TIMED_OUT` failures were retried before being called failed (per task instruction). curl through the egress proxy was stable (200 in ~1–5s) while Chromium was not, until the local forwarder workaround (N2).
- Playwright (Python) was installed into `~/.local/lib/python3.12/site-packages` for this round (not previously present); cached Chromium `~/.cache/ms-playwright/chromium-1255` was used.
- QA harness scripts (ephemeral, not part of the repo): `/tmp/qa_prod.py`, `/tmp/qa_followup.py`, `/tmp/qa_lazy.py`, `/tmp/qa_strip.py`, `/tmp/qa_strip2.py`, `/tmp/qa_fwdproxy.py`; screenshots in `/tmp/qa_*.png`; browser results in `/tmp/qa_browser_results.json`, `/tmp/qa_followup.json`.

## Release recommendation

**SHIP the merged production build.** All merge-verification checks pass, no defects were found, the regression suite and web build are green, and the Many Gitas video work is untouched. Remaining work is the already-known owed item — live Supabase sign-in end-to-end on production (needs credentials) — plus the user's phone test as final proof. Neither blocks the merge itself.
