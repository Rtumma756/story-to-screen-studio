# QA Report — Story-to-Screen Studio Hero/Landing Page

- **Scope:** `hero-landing` branch, commit `5ee42cc` (off `weeks-2-4-writing-gates` @ `6371045`)
- **Preview:** https://story-to-screen-studio-4g7i1306c-rtumma756.vercel.app (deployment `dpl_81Pp2TM3nF8tCkqNmxyR6DZLZ4Y3`)
- **Production:** https://story-to-screen-studio-rtumma756.vercel.app (must stay on the old build)
- **QA agent:** independent (did not build the hero). All evidence below was gathered by this QA run; builder claims were treated as expected values to check, never as proof.
- **Date:** Dec 8, 2026
- **Verdict: CONDITIONAL SHIP** — the hero is real, fully verified against source data, all media byte-exact, build + tests green, production untouched. Ship after D1 (nav overflow at 390px) is fixed and re-checked live, and D2 is fixed or explicitly accepted. Live-browser UAT + phone test remain owed (not claimed here).

## Verdict rationale

Everything material checks out from independent evidence: fresh build clean, 9 routes, all Preview + local routes 200, every hero string present in served HTML/JS, all 16 media URLs 200 with exact manifest byte sizes, all scene titles/durations/locations/captions verbatim from `screenplay.json` / `stills.json`, no fake content, no new dependencies, no secrets, diff limited to 2 files, production still on the old build, nothing merged to `main`. The two defects are a probable 390px nav overflow (Medium, static evidence strong, live confirmation still needed) and a pre-existing sign-in return-to wart the hero's primary CTA now funnels everyone into (Low).

## Per-item results

| # | Check | Result | Evidence |
|---|---|---|---|
| 1 | Fresh `npm run build` in `apps/web` | PASS | Clean: "Compiled successfully", TypeScript finished, 9 app routes + `/_not-found`: `/`, `/movies`, `/movies/[id]`, `/movies/[id]/gates`, `/movies/[id]/review`, `/movies/[id]/write`, `/new`, `/settings`, `/signin`. |
| 2 | Local production smoke (own server, port 3210, cwd verified as `apps/web`) | PASS | All 9 routes 200. Note: port 3100 was already serving OneDocket, so the first smoke attempt hit the wrong app — discarded, re-run on 3210 with server cwd verified. `/movies/nope` also returns 200 (pre-existing `[id]` behaviour, out of scope). |
| 3 | Preview `/` hero strings | PASS | SSR HTML (17,600 bytes) contains: "Turn Ideas into", "Stunning Movies", "Start Creating Free", "Watch Demo", "Demo project: The Many Gitas", "7 scenes · 64 shots · 5:00", all 4 scene titles, "0:38 / 0:31 / 0:34 / 0:44", "Free, always", "still being drawn". |
| 4 | Preview tool pages | PASS | `/movies`, `/new`, `/settings`, `/signin`, `/movies/demo-four-gitas`, `/movies/demo-four-gitas/write|review|gates` all 200 on the Preview. |
| 5 | Demo player files in served JS | PASS | All 5 video filenames (`hero-1-opening` … `hero-5-hermitage`), all 11 still filenames, all 5 playlist captions found in the Preview JS chunks. SSR HTML contains 0× "mp4". |
| 6 | All 16 media URLs 200 + exact bytes | PASS | All 5 videos + 11 stills from `raw.githubusercontent.com/Rtumma756/story-to-screen-studio/main/apps/web/public/demo/...` returned 200 with sizes exactly matching `docs/ASSET-UPLOAD-MANIFEST.md` (e.g. hero-1 5,091,921; hero-5 12,670,323; s2-2 2,000,163). |
| 7 | Every landing link resolves | PASS | Hrefs in the landing: `/`, `/new`, `/movies`, `/signin`, `/settings`, `#features` anchor, `/movies/demo-four-gitas` — all 200 on the Preview. No 404/dead link found. |
| 8 | "Start Creating Free" flow | PASS w/ defect D2 | `/new` is client-side: signed-out users are redirected via `router.replace("/signin")` (`apps/web/app/new/page.tsx:83`). Sign-in returns to `/movies` in both demo and Supabase branches (`apps/web/app/signin/page.tsx:44,52`) — confirmed, not `/new`. See D2. |
| 9 | Player wiring in code | PASS | `CLIPS` in scene order (S1, S2, S2, S3, S4); captions verbatim from `stills.json` `hero_videos`; posters are same-scene real stills; `preload="none"`; `src` is `undefined` until `started`; `onEnded={playNext}` auto-advances; playlist buttons call `playClip(i)` with `aria-current`. |
| 10 | Nothing downloads on landing | PASS | SSR HTML `<video>` has `poster="…/s1-1.png" preload="none"` and **no `src` attribute**; JS chunk contains `preload:"none"` for the page video. Only the poster still + JS/CSS load eagerly; all storyboard stills use `loading="lazy"`. |
| 11 | Scene titles/durations/locations vs `screenplay.json` | PASS | S1 "The Question Nobody Asks" 38s, S2 "The First Revelation" 31s, S3 "The Gita After the Gita" 34s, S4 "A Different Seeker" 44s — all verbatim, locations verbatim. All 11 filmstrip captions verbatim from `stills.json`. |
| 12 | "7 scenes · 64 shots · 5:00" | PASS | `screenplay.json`: 7 scenes, 64 shots, `runtime_target_s: 300`; scene durations sum 38+31+34+44+41+67+45 = 300. Subtitle "One Krishna. Different moments. One eternal truth." verbatim. |
| 13 | S5–S7 honesty note | PASS | Page says "Stills for scenes 5–7 are still being drawn, so scenes 1–4 are shown here." True: `stills.json` has no S5–S7 stills; `manifest.json` gap lists S5–S7 shots as planned with no stills yet. |
| 14 | Feature strip / no fake content | PASS | 5 features, all real capabilities (write/import, scene review, Character Bible + Scene Library, voice & music choices, background render). No testimonials, no invented users/counts, no pricing. "Free, always" + no-paywall notice kept. 3-step how-it-works kept (same copy as old landing). |
| 15 | No stock/placeholder images | PASS | Every image is a real still via `stillUrl()` or `/icon.svg`. No placeholders. |
| 16 | No FLUX/BFL, no golden MP4s referenced | PASS | No FLUX/BFL references in the diff. "golden" appears only inside legitimate captions ("Golden light on the horizon", "golden horizon") and the code comment stating no golden MP4s are referenced. (`screenplay.json` seed data mentions golden reference renders, but the page does not reference them.) |
| 17 | No new dependencies, no secrets | PASS | `git diff … --stat`: only `apps/web/app/page.tsx` (+296/−38) and `apps/web/app/globals.css` (+94). `package.json` untouched. Diff grep for api key/secret/token/password: no hits (only the word "tokens" in a design comment). |
| 18 | pytest `apps/api/tests` | PASS (with note) | **52 passed** after installing `apps/api/requirements.txt` into `apps/api/.venv` (1 unrelated anyio warning). See note on the builder's count below — the count difference is fully explained and is an environment gap, not a code failure. |
| 19 | Regression — tool pages unchanged | PASS | Diff scope is exactly the 2 landing files; no tool-page file changed. Local + Preview smoke of write/review/gates all 200. |
| 20 | Production untouched, nothing merged | PASS | Prod `/` returns 200 with **none** of the hero strings. `git merge-base --is-ancestor hero-landing main` → NOT merged. `hero-landing` is a local branch off `weeks-2-4-writing-gates`. |
| 21 | Themes | PASS (code) | Hero is dark by design in both themes (hardcoded dark gradient + light text, as the builder states). Everything else uses `var(--bg/--text/--muted/--surface/--border/--accent)`; light + dark token sets both defined in `globals.css`. |
| 22 | 390px + desktop layout | PARTIAL — see D1 | Static CSS review only (no live browser). Single-column grids, internal horizontal scroll for playlist/filmstrip, no fixed widths > viewport — except the sticky nav (D1). Live-browser/phone confirmation still required. |

## Defects

### D1 — Medium: sticky nav likely overflows at 390px (new in this landing)
- **Evidence (static):** `.hero-nav` is `display:flex` with no wrapping. At <768px only `.hero-links` is hidden; the brand (`.hero-brand`, `white-space: nowrap`, 32px icon + "Story-to-Screen Studio" at 17px bold ≈ 230px), "Sign In" (≈80px incl. padding) and the "Start Creating Free" CTA (`.btn.small`, ≈180px) all stay visible, plus gaps ≈ 500px of content in a 390px viewport. No `overflow-x` guard exists on `html`/`body`. The old landing had no nav at all, so this is new.
- **Likely symptom:** horizontal scroll and/or a clipped CTA on phones.
- **Fix:** on small screens, shorten/hide the brand text (icon only) and/or shorten the nav CTA to "Start Free" or hide it (the hero already has the same CTA below). Then verify live at 390px.
- **Status:** static evidence strong; visual confirmation still needed (live browser / phone test).

### D2 — Low: sign-in returns to `/movies`, not `/new`
- **Evidence:** `apps/web/app/signin/page.tsx:44,52` — both demo and Supabase sign-in do `router.push("/movies")` unconditionally. `/new` redirects signed-out users to `/signin` (`app/new/page.tsx:83`). So "Start Creating Free" → sign-in → `/movies`: the user must tap New again to reach the wizard they asked for. Confirmed in code; pre-existing behaviour, not introduced by this diff — but the hero makes it the primary path.
- **Fix (suggested):** pass `?next=/new` (or a return-to) through `/signin` and honour it after sign-in. Small, worth doing in the fix round; acceptable to explicitly defer.

### D3 — Low (process): pytest count claim not reproducible in the repo venv as found
- **Evidence:** the repo venv `apps/api/.venv` had **neither pytest nor fastapi** installed. Running the suite there gives **42 passed, 1 skipped** — the 10 `test_api_http.py` tests are module-skipped (`could not import 'fastapi'`), which is exactly the earlier "42 passed / 1 skipped" baseline. The "52" is the count of `def test` functions in the files (10+10+5+8+6+13), not a measured pass count in that environment. After `pip install -r apps/api/requirements.txt` into the venv, the full suite runs: **52 passed**. No test was added or removed between `weeks-2-4-writing-gates` and `hero-landing` (per-file counts identical at both commits), and no regression exists.
- **Fix (suggested):** document/add a venv bootstrap step (or CI) so the suite actually runs complete; do not report a grep count as a pass count.

## Notes (not defects)
- **N1:** After the last clip ends, the player stops (no loop, no replay affordance). Acceptable; a replay button would be a nice touch.
- **N2:** `playClip` scrolls the player into view on every playlist tap, even when it is already visible. Cosmetic.
- **N3:** `hero-2-battlefield` and `hero-3-chariot` are reference clips that were removed from the Part 1 final cut (`stills.json` note) but are still played as demo footage. The page's wording ("footage from scenes 1–4") is accurate; no change required.
- **N4:** Media is served from `raw.githubusercontent.com/.../main/...` via `NEXT_PUBLIC_MEDIA_BASE` — i.e. from the `main` branch, not the `hero-landing` branch. Works today because the files exist on `main`; worth knowing, not a defect.
- **N5:** First local smoke attempt hit port 3100, which was already serving OneDocket — that run's results were discarded and the smoke re-run on port 3210 with the server process cwd verified.

## Blocked / not tested (not claimed)
- **Live-browser UAT:** no live browser available to this QA agent. Not verified by interaction: actual video playback, auto-advance on end, playlist clicks, "Watch Demo" scroll-and-play, poster rendering, sign-in redirect flow end-to-end, or any button behaviour beyond href/code inspection.
- **Phone test (390px):** not performed. D1's overflow is inferred from CSS measurements only and needs a real phone check; likewise hero readability, tap targets, and horizontal-scroll behaviour.
- **Visual design quality:** not judged beyond the static checks above (no screenshots taken).
- **Supabase-mode sign-in:** only code-read; no live Supabase session exercised.

## Files / commands (for the record)
- Report: `~/workspace/story-to-screen-studio/docs/QA-REPORT-HERO-LANDING.md`
- Build: `cd apps/web && npm run build` — clean.
- Tests: `apps/api/.venv/bin/python -m pytest apps/api/tests -q` — 52 passed (after installing requirements into the venv).
- Preview curls: all 9 routes 200; SSR HTML + JS chunks grepped for hero strings, video/still filenames, captions, `preload`.
- Media: all 16 `raw.githubusercontent.com` URLs 200 with exact manifest byte sizes.
