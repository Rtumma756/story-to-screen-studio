# QA Report — Story-to-Screen Studio Hero/Landing Fix Round (Re-run)

- **Scope:** `hero-landing` branch, fix round on top of commit `5ee42cc` (4 files, UNCOMMITTED working tree). Original QA report: `docs/QA-REPORT-HERO-LANDING.md` (verdict CONDITIONAL SHIP, defects D1 + D2 + process note D3).
- **New Preview:** https://story-to-screen-studio-cpm1e1tm2-rtumma756.vercel.app (deployment `dpl_HY8WqDPuPqArraGECxYnbUEs8Hrd`)
- **Production:** https://story-to-screen-studio-rtumma756.vercel.app (must stay on the old build)
- **QA agent:** independent re-QA (did not build or fix this work). All evidence below was gathered by this QA run with headless Chrome (CDP, cached Playwright Chromium) against a local production server on port 3221 and against the new Preview; builder claims were treated as expected values to check, never as proof.
- **Date:** Dec 8, 2026
- **Verdict: CONDITIONAL SHIP** — D1 is fixed and verified live at a true 390px viewport on both local and Preview, sticky nav intact; D2's claimed cases all pass end-to-end in the browser; build, tests, media, production and diff scope all check out. Ship after **D4** (backslash open-redirect bypass in the new `safeReturnTo()` guard) is fixed and the hostile-`?next=` matrix is re-run. D5 (low) can ride along with the same fix.

## Verdict rationale

D1 is genuinely fixed, measured by this run in a real browser at 390px — not from the fixer's numbers: `innerWidth` 390, `scrollWidth` 390 on document/body/scrolling element, brand text hidden, short CTA shown, CTA right edge at 374px, sticky nav still pins at `top: 0` after scrolling to 1200px. The same measurement holds on the new Preview. D2 works for every case the fixer claimed, verified by driving the demo sign-in form in headless Chrome: `?next=/new` → `/new`, no param → `/movies`, `//evil.com` → `/movies`, `https://evil.com/x` → `/movies`, `javascript:…` → `/movies`; `/new` bounces signed-out users to `/signin?next=/new`. But probing one value beyond the fixer's list found a real bypass: `?next=/\evil.com` passes the guard (`startsWith("/")`, not `"//"`) and the browser navigates off-origin — `new URL("/\\evil.com", base)` resolves to `http://evil.com/`, and the live flow left the app for an external navigation (it ended on a Chrome error page only because this VM cannot reach `evil.com` at all; the redirect itself happened). That is a new Medium defect in the exact control this round added, so the round cannot be called fully done until the guard is hardened and re-checked. Everything else — fresh build, 9 routes, local + Preview smoke, pytest 52 passed, all 5 videos + sampled stills byte-exact, no new dependencies, no secrets, production untouched, nothing merged — passes from this run's own evidence.

## Per-item results

| # | Check | Result | Evidence (this run) |
|---|---|---|---|
| 1 | D1 — diff read (CSS + page) | PASS | `globals.css`: `overflow-x: clip` on `html, body`; `@media (max-width: 767px)` hides `.hero-brand-text` and `.hero-cta-full`, shows `.hero-cta-short`; nav gap 16→12px; `.hero-brand` / `.hero-nav-actions` gain `flex-shrink: 0`. `page.tsx`: brand text wrapped in `.hero-brand-text`; nav CTA carries both `Start Creating Free` (`.hero-cta-full`) and `Start Free` (`.hero-cta-short`). Matches the claim exactly. |
| 2 | D1 — true 390px measurement, local (headless Chrome CDP, device emulation 390×844, DPR 2, mobile) | PASS | `innerWidth` 390; `documentElement.scrollWidth` = `body.scrollWidth` = `scrollingElement.scrollWidth` = **390** (no horizontal scroll). Brand rect 32px wide (icon only), brand text `display: none`, CTA short `display: block`, CTA full `display: none`, CTA rect right edge **374px**, nav children total **219.36px** vs 358px content width. H1 "Turn Ideas into Stunning Movies" present. |
| 3 | D1 — sticky nav survives `overflow-x: clip` | PASS | After `window.scrollTo(0, 1200)`: `scrollY` 1200, nav `getBoundingClientRect().top` = **0**, nav visible, height 68px. `overflow-x: clip` does not create a scroll container, and the sticky nav still pins. |
| 4 | D1 — breakpoints 767 / 768 / 360 | PASS | 767px: brand text hidden, short CTA shown, `scrollWidth` 752. 768px: brand text back (`display: block`), full CTA back, short hidden. 360px: `scrollWidth` 360, CTA right edge 344. |
| 5 | D1 — true 390px measurement, new Preview | PASS | Same emulation against `dpl_HY8WqDPuPqArraGECxYnbUEs8Hrd`: `innerWidth` 390, `scrollWidth` 390, brand text `none`, short CTA `block`, CTA right **374px**, H1 present. (Reached via a local forwarding proxy: the VM egress proxy needs auth Chrome cannot supply; see Notes.) |
| 6 | D2 — diff read (signin + new) | PASS | `signin/page.tsx` adds `safeReturnTo()`: honours `?next=` only if it starts with `/` and not with `//`, else `/movies`; both demo and Supabase branches now `router.push(safeReturnTo())`. `new/page.tsx:83` redirects signed-out users to `/signin?next=/new`. No other sign-in behaviour changed. |
| 7 | D2 — return-to flow, local demo mode (headless Chrome, form filled + submitted) | PASS (claimed cases) | `?next=/new` → **/new**; no param → **/movies**; `?next=//evil.com` → **/movies**; `?next=https://evil.com/x` → **/movies**; `?next=javascript:alert(1)` → **/movies**; `?next=/movies/demo-four-gitas` → that page (legit internal path honoured). All same-origin (`http://localhost:3221`). |
| 8 | D2 — `/new` bounce, signed out | PASS | Fresh browser context, `localStorage` cleared, navigate to `/new` → lands on **`/signin?next=/new`**. |
| 9 | D2 — hostile matrix, extra values | FAIL — see D4, D5 | `?next=/%2Fevil.com` → lands on same-origin **`/%2Fevil.com`** (Next 404 page), not `/movies` (D5, Low). `?next=/\evil.com` → browser navigates **off-origin** (D4, Medium). `?next=///evil.com` → `/movies` (guard rejects, `//` prefix). |
| 10 | D2 — no other redirecting page passes `next` | PASS | Grep over `apps/web/app`: only `new/page.tsx` passes `?next=` (to `/signin`). All other `router.replace("/signin")` call sites (`movies`, `movies/[id]`, `write`, `review`, `gates`) are bare, unchanged. |
| 11 | Fresh `npm run build` in `apps/web` | PASS | Clean: "Compiled successfully", TypeScript finished, **9 app routes** + `/_not-found`: `/`, `/movies`, `/movies/[id]`, `/movies/[id]/gates`, `/movies/[id]/review`, `/movies/[id]/write`, `/new`, `/settings`, `/signin`. |
| 12 | Local production smoke (own server, port 3221, cwd verified as `apps/web`) | PASS | All 9 routes **200** (`/` 16,068 B; `/movies` 7,597 B; `/movies/demo-four-gitas` 8,213 B; `write`/`review`/`gates` ~8,700 B; `/new` 8,702 B; `/settings` 9,731 B; `/signin` 8,846 B). `/movies/nope` also 200 (pre-existing `[id]` behaviour, out of scope, same as original QA). |
| 13 | New Preview serves fixed code | PASS | Preview `/` SSR HTML (17,705 B) contains hero strings + `hero-brand-text`. CSS chunk `14-ewbo1o62j4.css` contains `overflow-x:clip`, `hero-cta-short`, `hero-brand-text` (1 hit each). Sign-in chunk `0jwooow_8s-8-.js` contains `startsWith("//")`; `/new` chunk `2ygoawtezimoq.js` contains `signin?next=/new`. Local build chunks also contain both markers. |
| 14 | New Preview routes smoke | PASS | All 9 routes 200 on the Preview (`/`, `/movies`, `/movies/demo-four-gitas`, `write`, `review`, `gates`, `/new`, `/settings`, `/signin`). |
| 15 | Preview hero strings + media filenames | PASS | Preview `/` HTML contains "Turn Ideas into", "Stunning Movies", "Start Creating Free" (×3). Preview home JS chunk `1xx8vdqcudjtr.js` contains all 5 hero video filenames and all 11 still filenames. |
| 16 | Media byte-exact on new Preview path | PASS | All 5 videos 200 with **exact** manifest sizes via `raw.githubusercontent.com/.../main/apps/web/public/demo/videos/…`: hero-1 5,091,921; hero-2 10,878,900; hero-3 7,709,129; hero-4 9,595,179; hero-5 12,670,323. Sampled stills exact: s1-1 1,702,347; s2-2 2,000,163; s3-2 1,914,141; s4-2 1,867,096. (One wrong-path attempt of mine 404'd first — I had added a spurious `demo-four-gitas/` segment; the correct path per `lib/seed.ts` is `/demo/videos/`, `/demo/stills/`.) |
| 17 | pytest `apps/api/tests` (provisioned venv) | PASS | **`52 passed`**, 1 warning (unrelated anyio `BlockingPortal` deprecation) in 9.92s, run as `apps/api/.venv/bin/python -m pytest apps/api/tests -q`. Count is a measured pass count this time, not a grep count. |
| 18 | D3 — venv bootstrap documented | PASS | `apps/api/README.md:8` documents `python3 -m venv .venv && .venv/bin/pip install -r requirements.txt`. The D3 process gap from the original QA is closed as documented. |
| 19 | Diff scope vs `5ee42cc` | PASS | `git diff 5ee42cc --name-only`: exactly `apps/web/app/globals.css`, `apps/web/app/page.tsx`, `apps/web/app/signin/page.tsx`, `apps/web/app/new/page.tsx`, plus `apps/web/.deploy-refs-preview.json` (deploy bookkeeping — file hashes/sizes for the new Preview deployment, not app code). No tool-page file changed beyond the one-line `/new` redirect; no seed, migration, or Supabase file touched. |
| 20 | No new dependencies, no secrets | PASS | `package.json` / `package-lock.json` untouched in the diff. Diff grep for api key/secret/token/password: no hits except the identifier `signInWithPassword` (function name, not a credential). |
| 21 | Production untouched, nothing merged | PASS | Prod `/` returns 200 (10,146 B) with **0** hero strings. `git merge-base --is-ancestor hero-landing main` → NOT merged. Branch is `hero-landing`, work uncommitted. |
| 22 | Hero content from original QA still holds | PASS | Spot-verified against the new Preview + code (no hero copy changed in this round — the diff touches only nav/responsive CSS, the CTA label spans, and the sign-in return-to plumbing). H1, demo project line, scene data, and media filenames unchanged per items 13–16 above; full verbatim re-check of scene titles/captions was done in the original QA and nothing in this diff alters them. |

## Defects

### D4 — Medium (new): `safeReturnTo()` open-redirect bypass via backslash `?next=/\evil.com`
- **Evidence (live flow + mechanism, both measured by this run):**
  - Headless Chrome, local demo mode: sign in at `/signin?next=%2F%5Cevil.com` (i.e. `?next=/\evil.com`) → the browser left the app and ended on `chrome-error://chromewebdata/` (origin `null`). The only navigation in that flow is `router.push(safeReturnTo())`, so the guard returned `/\evil.com` and the router navigated off-origin.
  - Mechanism, evaluated in-page on `http://localhost:3221/signin`: `new URL("/\\evil.com", location.href).href` → **`http://evil.com/`**; `new URL("/\\/evil.com", …)` → `http://evil.com/` too. WHATWG URL parsing normalises `\` to `/` in special schemes, turning `/\evil.com` into protocol-relative `//evil.com`.
  - The `chrome-error` landing is **not** proof the destination is unreachable in general: this VM cannot reach `evil.com` at all (curl to `http://evil.com/` via the egress proxy also returns 000). On a normal network the user would land on `http://evil.com/` after signing in — a phishing page could mimic the Studio sign-in.
  - The guard's own comment promises "only same-origin internal paths are honoured"; a backslash defeats that promise.
- **Fix (suggested):** reject any `next` containing `\`, or normalise first and re-validate — e.g. `if (next.includes("\\")) return "/movies"`, or parse with `new URL(next, location.origin)` and require `parsed.origin === location.origin && parsed.pathname.startsWith("/") && !parsed.pathname.startsWith("//")`. Re-run the full hostile matrix after the fix, including `/\evil.com`, `/\/evil.com`, `/%5cevil.com`, and `/%2Fevil.com`.
- **Status:** open; blocks SHIP (this is the control the fix round added, so it must hold before the round is called done).

### D5 — Low (new): `?next=/%2Fevil.com` lands on a same-origin 404, not `/movies`
- **Evidence:** headless Chrome, local demo mode: sign in at `/signin?next=/%2Fevil.com` → lands on **`/%2Fevil.com`**, HTTP 404 (Next not-found page, title "404: This page could not be found"), not `/movies`.
- **Assessment:** same-origin, so not an open redirect — `new URL("/%2Fevil.com", base)` stays on `http://localhost:3221/%2Fevil.com`. Impact is a confusing dead-end 404 after sign-in rather than a security hole. It deviates from the task's expectation that hostile values fall back to `/movies`.
- **Fix (suggested):** same hardening as D4 — decode/validate the path (e.g. reject `%2F` in the first segment, or validate the parsed pathname). Can ride along with the D4 fix; re-check after.
- **Status:** open; does not block SHIP on its own, but should be fixed with D4.

### D1 — Fixed and verified (was Medium in the original QA)
- True-390px browser measurements (local + Preview) in items 2–5 above: no horizontal scroll, nav fits (219.36px of 358px), short CTA, sticky nav still pins. Closed.

### D2 — Fixed for all claimed cases (was Low in the original QA)
- `?next=/new` → `/new`; no param → `/movies`; `//evil.com`, `https://…`, `javascript:…` → `/movies`; `/new` bounce carries `?next=/new`. Closed as specified — with the D4/D5 caveats above, which are new findings on values outside the claimed list.

### D3 — Closed (was Low/process in the original QA)
- Venv bootstrap documented in `apps/api/README.md:8`; suite runs complete from the provisioned venv: 52 passed (item 17). Closed.

## Notes (not defects)
- **N1:** The Preview deployment is in **Supabase mode** ("Studio sign-in" on `/signin`), while local is demo mode ("Demo sign-in"). The D2 flow therefore could not be driven end-to-end on the Preview with a demo sign-in (no test Supabase credentials were available to this QA run); the Preview check is limited to chunk/code evidence (item 13) plus the local end-to-end flow. The Supabase branch calls the identical `router.push(safeReturnTo())`, so the guard logic is shared, but a real Supabase sign-in on the Preview was not exercised — see Blocked.
- **N2:** Reaching the Preview from headless Chrome in this VM needed a local forwarding proxy: the egress proxy requires auth that Chrome cannot take from env vars, and the first proxy attempt died on Chrome's plain-HTTP telemetry request (Node's `http.request` rejects a `Host` header differing from the proxy authority). The working proxy (ephemeral, `/tmp/qa-fwd-proxy2.cjs`, killed after the run) tunnels CONNECT only and returns 404 for plain HTTP. The egress proxy itself is flaky (one curl timed out at 45s, the next took 31s, the next 1s); Chrome also needed `--ignore-certificate-errors` because the egress proxy MITMs TLS with a CA Chrome does not trust (curl trusts it via the system bundle). None of this affects the app; it is VM network plumbing.
- **N3:** The fixer's claimed nav measurement (children 231.36px) differs slightly from this run's 219.36px — same conclusion (fits comfortably in 358px); the difference is plausibly font/rendering variance, not a discrepancy that matters.
- **N4:** At <768px the short CTA's computed `display` is `block`, not the `inline` written in the CSS — the span is a flex item of `.btn` (inline-flex), so it is blockified. Cosmetic; rendering is correct.
- **N5:** The `.deploy-refs-preview.json` change is deploy bookkeeping (new file hashes/sizes for this Preview deployment). It is the only file changed beyond the 4 claimed code files and is not app behaviour.

## Blocked / not tested (not claimed)
- **Live-browser UAT:** no live (user-visible) browser available to this QA agent. Not verified by human interaction: actual video playback, auto-advance on end, playlist clicks, "Watch Demo" scroll-and-play, poster rendering, or any button behaviour beyond the headless-Chrome flows above.
- **Phone test (390px):** not performed on a real phone. D1's fix was measured at a true 390px viewport in headless Chrome (local + Preview), which is strong evidence, but a real-phone check (readability, tap targets, iOS Safari behaviour) remains owed.
- **Supabase-mode sign-in end-to-end:** the Preview is in Supabase mode (N1); no test credentials were available, so the return-to flow was not exercised against real Supabase Auth on the Preview. The guard code is identical in both branches and was exercised in demo mode locally.
- **Visual design quality:** not judged beyond the measurements above (no screenshots taken).

## Files / commands (for the record)
- Report: `~/workspace/story-to-screen-studio/docs/QA-REPORT-HERO-LANDING-RERUN.md`
- Build: `cd apps/web && npm run build` — clean, 9 routes.
- Local server: `PORT=3221 npx next start -p 3221` (killed after the run; cwd verified as `apps/web`).
- Tests: `apps/api/.venv/bin/python -m pytest apps/api/tests -q` — 52 passed.
- Headless Chrome: cached Playwright Chromium (`~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`) driven via CDP from Node scripts in `/tmp/qa-rerun-cdp*.mjs` (results in `/tmp/qa-rerun-cdp*-results.json`); ephemeral forward proxy `/tmp/qa-fwd-proxy2.cjs` (killed after the run).
- Preview curls: all 9 routes 200; SSR HTML + CSS/JS chunks grepped for fix markers; media byte sizes vs `docs/ASSET-UPLOAD-MANIFEST.md`.
