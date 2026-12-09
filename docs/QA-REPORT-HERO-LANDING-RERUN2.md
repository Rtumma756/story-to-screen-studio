# QA Report — Story-to-Screen Studio Hero/Landing D4/D5 Fix Round (Re-run 2)

- **Scope:** `hero-landing` branch, D4/D5 fix round on top of build commit `5ee42cc` (working tree still uncommitted). Prior reports: `docs/QA-REPORT-HERO-LANDING.md` (CONDITIONAL SHIP: D1, D2, D3) and `docs/QA-REPORT-HERO-LANDING-RERUN.md` (CONDITIONAL SHIP: D1 fixed, D2 pass, new D4 Medium + D5 Low).
- **New Preview:** https://story-to-screen-studio-4kglwluqv-rtumma756.vercel.app (deployment `dpl_FjqqN9ERS5eGxmU36P895EXwLWjP`)
- **Production:** https://story-to-screen-studio-rtumma756.vercel.app (must stay on the old build)
- **QA agent:** independent re-QA (did not build or fix this work). All evidence below was gathered by this QA run with headless Chrome (CDP, cached Playwright Chromium) against a local production server on port 3222 and against the new Preview; fixer claims were treated as expected values to check, never as proof.
- **Date:** Dec 8, 2026
- **Verdict: SHIP** — D4 (the Medium open-redirect bypass that blocked the previous round) and D5 are both fixed and verified end-to-end in the browser: all 11 claimed hostile values now fall back to `/movies`, with **no off-origin navigation in any of the 20 driven sign-in flows**. D1 holds at a true 390px viewport on local and on the new Preview, sticky nav intact; build, tests, media, production and diff scope all check out. One new **Low** defect (D6) was found in this round — encoded control characters / dot-dot segments still slip past the guard and land on a same-origin 404 — the same class and severity as D5, which the previous round explicitly judged non-blocking; it is logged below as a follow-up hardening item, not a ship-blocker.

## Verdict rationale

The rewritten `safeReturnTo()` does what its comment promises. Read cold from the diff: it parses `next` with `new URL(next, window.location.origin)`, rejects foreign origins, decodes the pathname and requires a single leading `/` with no `//` prefix and no backslash. Driving the demo sign-in form in headless Chrome confirmed every claimed case: `/new` → `/new`; no param → `/movies`; `//evil.com`, `/\evil.com` (D4), `/\/evil.com`, `/%2Fevil.com` (D5), `/%5cevil.com`, `///evil.com`, `https://evil.com/x`, `javascript:alert(1)` → `/movies`; `/movies/demo-four-gitas` honoured. Of my own five extra hostile variants, three also fall back to `/movies` (`/%2f%2fevil.com`, `/\%2Fevil.com`, `/%5c%5cevil.com`). The other two (`/%09/evil.com`, `/..%2f..%2fevil.com`) plus two more probed on re-check (`/%00/evil.com`, `/movies%2f..%2f..%2fevil.com`) land on the Next 404 page — same-origin dead ends, not redirects. That is D6, Low, same as D5 was. Nothing in this round's evidence shows an off-origin navigation, a broken legit flow, or a regression elsewhere: fresh build clean with 9 routes, local smoke all 200, pytest 52 passed, D1 measured at true 390px on local and Preview, hero strings and media byte-exact on the Preview, production untouched, nothing merged.

## Per-item results

| # | Check | Result | Evidence (this run) |
|---|---|---|---|
| 1 | D4/D5 — diff read (`signin/page.tsx` only) | PASS | New `safeReturnTo()` (lines 13–40) matches the claim exactly: `new URL(next, window.location.origin)`, `parsed.origin !== window.location.origin` → `/movies`, `decodeURIComponent(parsed.pathname)` must start with single `/`, not `//`, no `\`; `catch` → `/movies`. Both demo and Supabase branches now `router.push(safeReturnTo())`. No other sign-in behaviour changed. |
| 2 | D4 — `?\next=/\evil.com` end-to-end | PASS (fixed) | Headless Chrome, local demo mode: sign in at `/signin?next=/\evil.com` → lands on **`/movies`** (same origin `http://localhost:3222`), title "Story-to-Screen Studio". No off-origin navigation. |
| 3 | D5 — `?next=/%2Fevil.com` end-to-end | PASS (fixed) | Same flow: `/%2Fevil.com` → lands on **`/movies`**. No 404 dead end. |
| 4 | Hostile matrix — fixer's other 9 cases | PASS | `/new` → `/new`; no param → `/movies`; `//evil.com` → `/movies`; `/\/evil.com` → `/movies`; `/%5cevil.com` → `/movies`; `///evil.com` → `/movies`; `https://evil.com/x` → `/movies`; `javascript:alert(1)` → `/movies`; `/movies/demo-four-gitas` → honoured. All same-origin. |
| 5 | Hostile matrix — my own extra variants | PARTIAL — see D6 | `/%2f%2fevil.com` → `/movies` ✓; `/\%2Fevil.com` → `/movies` ✓; `/%5c%5cevil.com` → `/movies` ✓; `/%09/evil.com` → same-origin **404** ✗; `/..%2f..%2fevil.com` → same-origin **404** ✗. Recheck (5s settle, h1 + body read) confirmed the 404s for `/%09/evil.com`, `/%00/evil.com`, `/..%2f..%2fevil.com`, `/movies%2f..%2f..%2fevil.com` (h1 "404", body "404 / This page could not be found."). |
| 6 | No off-origin navigation anywhere | PASS | All 20 driven sign-in flows (11 claimed + 5 extra + 4 recheck) landed on `http://localhost:3222` (either `/movies`, a legit internal path, or a same-origin 404). Zero external navigations. |
| 7 | `/new` bounce, signed out | PASS | Fresh context, storage cleared, `/new` → lands on **`/signin?next=/new`**. |
| 8 | D1 — true 390px measurement, local | PASS | Emulation 390×844 DPR 2 mobile: `innerWidth` 390; `documentElement.scrollWidth` = `body.scrollWidth` = **390**; brand text `display: none`; short CTA `display: block`; full CTA `display: none`; CTA rect right edge **374px**; H1 "Turn Ideas into Stunning Movies". |
| 9 | D1 — sticky nav survives `overflow-x: clip` | PASS | After `window.scrollTo(0, 1200)`: `scrollY` 1200, nav `getBoundingClientRect().top` = **0**. |
| 10 | D1 — true 390px measurement, new Preview | PASS | Same emulation against `dpl_FjqqN9ERS5eGxmU36P895EXwLWjP`: `innerWidth` 390, `scrollWidth` 390, brand text `none`, short CTA `block`, CTA right **374px**, H1 present. (Reached via the same ephemeral local forwarding proxy as the previous round; see Notes.) |
| 11 | Fresh `npm run build` in `apps/web` | PASS | Clean: "Compiled successfully", TypeScript finished, **9 app routes** + `/_not-found`: `/`, `/movies`, `/movies/[id]`, `/movies/[id]/gates`, `/movies/[id]/review`, `/movies/[id]/write`, `/new`, `/settings`, `/signin`. |
| 12 | Local production smoke (own server, port 3222, cwd verified as `apps/web`) | PASS | All 9 routes **200** (`/` 16,068 B; `/movies` 7,597 B; `/movies/demo-four-gitas` 8,213 B; `write`/`review`/`gates` ~8,700 B; `/new` 8,702 B; `/settings` 9,731 B; `/signin` 8,846 B). Sizes identical to the previous round. Server killed after the run. |
| 13 | Local build serves fixed code | PASS | Sign-in chunk `108nn20r5rm2k.js` (contains "Demo sign-in") has `decodeURIComponent` ×1, `location.origin` ×1, `startsWith("//")` ×1. CSS chunk `1qcfl4zyy_f81.css` has `overflow-x:clip`, `hero-cta-short`, `hero-brand-text` ×1 each. |
| 14 | New Preview serves fixed code | PASS | `/signin` page-specific chunk `28twqfp55v3k9.js` has `decodeURIComponent` ×1, `location.origin` ×1, `startsWith("//")` ×1. CSS chunk `14-ewbo1o62j4.css` has `overflow-x:clip`, `hero-cta-short`, `hero-brand-text` ×1 each. |
| 15 | New Preview routes smoke | PASS | All 9 routes 200 on the Preview (`/` 17,705 B; `/movies` 7,842 B; `/movies/demo-four-gitas` 8,488 B; `write`/`review`/`gates` ~8,975 B; `/new` 8,947 B; `/settings` 9,980 B; `/signin` 8,886 B). |
| 16 | Preview hero strings + media filenames | PASS | Preview `/` HTML contains "Turn Ideas into" ×1, "Stunning Movies" ×1, "Start Creating Free" ×3, `hero-brand-text` ×1. Home chunk `1xx8vdqcudjtr.js` contains all 5 hero video filenames and all 11 still IDs (s1-1…s1-4, s2-1…s2-3, s3-1, s3-2, s4-1, s4-2). |
| 17 | Media byte-exact on Preview path | PASS | All 5 videos 200 with **exact** manifest sizes via `raw.githubusercontent.com/Rtumma756/story-to-screen-studio/main/apps/web/public/demo/videos/…`: hero-1 5,091,921; hero-2 10,878,900; hero-3 7,709,129; hero-4 9,595,179; hero-5 12,670,323. Sampled stills exact: s1-1 1,702,347; s2-2 2,000,163; s3-2 1,914,141; s4-2 1,867,096. |
| 18 | pytest `apps/api/tests` (provisioned venv) | PASS | **`52 passed`**, 1 warning (unrelated anyio `BlockingPortal` deprecation) in 7.69s, run as `apps/api/.venv/bin/python -m pytest apps/api/tests -q`. |
| 19 | Diff scope vs `5ee42cc` | PASS | `git diff 5ee42cc --name-only`: exactly `apps/web/.deploy-refs-preview.json`, `apps/web/app/globals.css`, `apps/web/app/new/page.tsx`, `apps/web/app/page.tsx`, `apps/web/app/signin/page.tsx`. Only `signin/page.tsx` changed in this round beyond the D1/D2 round; the other three code files are byte-identical to the previous re-QA's diff. No seed, migration, or Supabase file touched. |
| 20 | No new dependencies, no secrets | PASS | `package.json` / `package-lock.json` untouched in the diff (0 lines). Diff grep for api key/secret/token/password: no hits (excluding the function-name identifier `signInWithPassword`). |
| 21 | Production untouched, nothing merged | PASS | Prod `/` returns 200 (10,146 B) with **0** hero strings. `git merge-base --is-ancestor hero-landing main` → NOT merged. Branch is `hero-landing`, work uncommitted. |
| 22 | Hero content from original QA still holds | PASS | No hero copy changed in this round — the diff touches only the sign-in return-to guard (plus the already-verified D1/D2 files). H1, hero strings, scene data and media filenames re-verified against the new Preview in items 14–17 above. |

## Defects

### D6 — Low (new): encoded control characters / dot-dot segments pass `safeReturnTo()` and land on a same-origin 404
- **Evidence (this run, headless Chrome, local demo mode, each driven through the real sign-in form):**
  - `?next=/%09/evil.com` → lands on `http://localhost:3222/%09/evil.com`, Next 404 page (h1 "404", body "404 / This page could not be found.").
  - `?next=/%00/evil.com` → same-origin 404.
  - `?next=/..%2f..%2fevil.com` → same-origin 404.
  - `?next=/movies%2f..%2f..%2fevil.com` → same-origin 404.
  - `curl` confirms the same URLs are HTTP 404 server-side.
- **Mechanism:** the decoded pathname (`"/\t/evil.com"`, `"/../../evil.com"`) starts with a single `/`, does not start with `//`, and contains no backslash, so it passes the guard and `router.push()` navigates to a path with no route. Same-origin throughout — no open-redirect risk in any of these cases.
- **Assessment:** a confusing dead-end 404 after sign-in, same class and impact as D5. The previous round explicitly judged D5 Low and non-blocking; D6 is the same, so it does not block SHIP. It does mean the guard's promise ("anything else falls back to `/movies`") still does not hold for every hostile value.
- **Fix (suggested):** harden the decoded-path check — reject decoded paths containing control characters (U+0000–U+001F, U+007F) or `..` segments, or validate the decoded path against a known-route shape (e.g. must match `^/[A-Za-z0-9\-_]+(/[A-Za-z0-9\-_]+)*$` plus optional query/hash). Re-run the full hostile matrix after the fix, including `/%09/evil.com`, `/%00/evil.com`, `/..%2f..%2fevil.com`.
- **Status:** open; follow-up hardening, not a ship-blocker.

### D4 — Fixed and verified (was Medium in the re-run)
- `?next=/\evil.com`, `/\/evil.com`, `/%5cevil.com`, `/%5c%5cevil.com`, `/\%2Fevil.com` all land on `/movies` in this run's browser flows (items 2, 4, 5). No off-origin navigation. Closed.

### D5 — Fixed and verified (was Low in the re-run)
- `?next=/%2Fevil.com` and `/%2f%2fevil.com` both land on `/movies` (items 3, 5). No 404 dead end. Closed.

### D1 — Still holds (was Medium in the original QA)
- True-390px browser measurements (local + new Preview) in items 8–10: no horizontal scroll, short CTA, sticky nav still pins. Unchanged since the previous round; the D1 files are byte-identical to that round's diff. Closed.

### D2 — Still holds (was Low in the original QA)
- Return-to flow verified end-to-end again in this round (items 4, 7): `/new` honoured, no param → `/movies`, hostile values → `/movies`, `/new` bounce carries `?next=/new`. Closed, with the D6 caveat above.

### D3 — Closed (was Low/process in the original QA)
- Venv bootstrap documented; suite runs complete from the provisioned venv: 52 passed (item 18). Closed.

## Notes (not defects)
- **N1:** The Preview deployment is in **Supabase mode** ("Studio sign-in" on `/signin`), while local is demo mode ("Demo sign-in"). The return-to flow therefore could not be driven end-to-end on the Preview with a demo sign-in (no test Supabase credentials were available to this QA run); the Preview check is limited to chunk/code evidence (item 14) plus the local end-to-end flow. The Supabase branch calls the identical `router.push(safeReturnTo())`, so the guard logic is shared — same limitation as the previous round.
- **N2:** Reaching the Preview from headless Chrome in this VM needed the same ephemeral local forwarding proxy as the previous round (`/tmp/qa-fwd-proxy2.cjs`, killed after the run): the egress proxy requires auth Chrome cannot take from env vars, and Chrome needed `--ignore-certificate-errors` because the egress proxy MITMs TLS with a CA Chrome does not trust. None of this affects the app; it is VM network plumbing.
- **N3:** Stale-title race on client-side soft navigation to the 404 page: in the first matrix run, `/..%2f..%2fevil.com` reported `document.title` "Story-to-Screen Studio" while the page was already the 404; the 5s-settle recheck reading `h1` + body text confirmed the 404 in all four D6 cases (two of them still showed the stale app title). Title alone is not a reliable 404 signal for client-side navigations — cosmetic, not a defect.
- **N4:** `.deploy-refs-preview.json` contains only file hashes/sizes (deploy bookkeeping, no deployment id or URL stored in it). The new Preview URL/deployment id from the task was verified live directly (items 10, 14–17).

## Blocked / not tested (not claimed)
- **Live-browser UAT:** no live (user-visible) browser available to this QA agent. Not verified by human interaction: actual video playback, auto-advance on end, playlist clicks, "Watch Demo" scroll-and-play, poster rendering, or any button behaviour beyond the headless-Chrome flows above.
- **Phone test (390px):** not performed on a real phone. D1's fix was measured at a true 390px viewport in headless Chrome (local + new Preview), which is strong evidence, but a real-phone check (readability, tap targets, iOS Safari behaviour) remains owed.
- **Supabase-mode sign-in end-to-end:** the Preview is in Supabase mode (N1); no test credentials were available, so the return-to flow was not exercised against real Supabase Auth on the Preview. The guard code is identical in both branches and was exercised in demo mode locally.
- **Visual design quality:** not judged beyond the measurements above (no screenshots taken).

## Files / commands (for the record)
- Report: `~/workspace/story-to-screen-studio/docs/QA-REPORT-HERO-LANDING-RERUN2.md`
- Build: `cd apps/web && npm run build` — clean, 9 routes.
- Local server: `PORT=3222 npx next start -p 3222` (killed after the run; cwd verified as `apps/web`).
- Tests: `apps/api/.venv/bin/python -m pytest apps/api/tests -q` — 52 passed.
- Headless Chrome: cached Playwright Chromium (`~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`) driven via CDP from Node scripts in `/tmp/qa2-matrix.mjs`, `/tmp/qa2-recheck.mjs`, `/tmp/qa2-preview390.mjs` (results in `/tmp/qa2-matrix-results.json`, `/tmp/qa2-recheck-results.json`, `/tmp/qa2-preview390-results.json`); ephemeral forward proxy `/tmp/qa-fwd-proxy2.cjs` (killed after the run).
- Preview curls: all 9 routes 200; SSR HTML + CSS/JS chunks grepped for fix markers; media byte sizes vs `docs/ASSET-UPLOAD-MANIFEST.md`.
