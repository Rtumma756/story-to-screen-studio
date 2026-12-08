# QA Report — Story-to-Screen Studio, Weeks 1–2 Foundation

**Date:** Dec 8, 2026 · **Scope:** monorepo, Supabase readiness, FastAPI skeleton,
Next.js PWA on Vercel, demo seed v1, regression suite.
**Verdict: NO SHIP** — the repo, seed, API logic and local build all verify,
but the production deployment fails the Weeks 1–2 done-when: the seeded demo's
stills and narration do **not** load on the live site (Bug B1, HIGH). Fix B1,
redeploy, re-run the live media checks, then ship.

> **Independence note (read first):** this report is an **independent QA pass**
> by an agent that did not build this work. It **supersedes the builder's
> self-verification report** of the same date. The builder's report claimed
> CONDITIONAL SHIP with "Live asset checks PASS" — that claim is **refuted**
> below (Bug B1). Every check in this report was re-run cold: the pytest suite,
> the seed counts, the store/router code paths, a fresh `npm run build`, a
> local production smoke test, and live curl checks of the deployed site.
> Nothing here is copied from the builder's report as evidence.

## Headline finding

On the live site (https://story-to-screen-studio-rtumma756.vercel.app,
production deploy `dpl_FL7Zuue45R9Q9sjmch4y8cVARZ9g`) the demo movie's hero
image, all 11 stills and all narration/music audio return **404**. The plan
§10 Weeks 1–2 done-when is *"Creator can sign in, create a project, and open
the seeded demo with its real screenplay and stills"* — the screenplay text
loads, the stills do not. Root cause is a deployment wiring miss, not app
code: the heavy media files were deliberately excluded from the Vercel upload
(`scripts/deploy_vercel.py`, FILES list) and the app is supposed to serve them
from `raw.githubusercontent.com` via `NEXT_PUBLIC_MEDIA_BASE`
(`apps/web/lib/seed.ts:93-99`) — but that env var was **never set on the
deployment** (`create_deployment` in `scripts/deploy_vercel.py` passes no
`env`), so `mediaBase()` returns `""` and every still/audio URL resolves to
`/demo/...` on Vercel, where the binaries do not exist. The builder verified
the raw.githubusercontent URLs directly (they do return 200) but never
verified the URLs the app actually emits. Locally the same URLs return 200,
so this is purely a live-deployment defect with a small fix (set the env var
on the Vercel project and redeploy — or upload the media into the deployment).

## Results table

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | Regression suite green | **PASS** | Re-ran: `PYTHONPATH=$HOME/.local/lib/python3.12/site-packages:apps/api python3 -m pytest apps/api/tests -q` → **19 passed, 1 skipped in 1.02s**, exit 0. 25 test functions across 4 files (test_api_http 6, test_router 5, test_seed 8, test_store 6 — one file skipped as a whole when fastapi is absent). |
| 2 | Seed integrity (independent recount) | **PASS** | 667 words verified independently: 674 whitespace tokens in scene line text minus exactly 7 standalone em-dash tokens (scenes 2,3,4×2,5,6,7); convention documented in `scripts/build_demo_seed.py:313-317` with `assert total_words == 667`. 7 scenes, windows contiguous 0–300 s. 64 shots (8/6/9/10/10/12/9). S1–S4 all `approved` with sources set; S5–S7 all `planned`, no sources. 11 stills, 6 mp4 (5 hero + 1 test clip), 10 mp3 — all present, non-empty; every approved shot's `source` file exists in `seed/demo-four-gitas/assets/`. EN speech 133.26 s / HI 141.92 s (speech-only; +3×0.5 s gaps = 134.76/143.42 as documented). 5 characters with EN+HI Kokoro cast; 3 voice options (`calm-narrator` reference, `dramatic` + `intimate` mock); 2 Pixabay tracks + Mixkit alternate, licences marked closed/verified. |
| 3 | Store: seed load, list, isolation, validation | **PASS** | Exercised stdlib-only `app.store.Store` directly: seed loads (1 project), demo listed first, other owner sees `[]`, `get_project` returns `None` cross-owner, create validates (empty title / bad mode / bad status all raise `ValueError` with plain-words messages), new projects start with `screenplay=None`. |
| 4 | Mock Model Router: 5 kinds, $0, deferred hero path | **PASS** | Exercised `app.router.ModelRouter` directly: all 5 kinds return `mock-complete`, `cost_usd == 0.0`; hero video route reads `premium-video (deferred — CPU Ken Burns in the MVP)`; voice route `kokoro-local (free, local TTS)`; `list_providers()` = 5, all `status=mock`, `real=False`. |
| 5 | API modules compile | **PASS** | `python3 -m py_compile` clean for `apps/api/app/*.py`, routers, tests and `scripts/*.py`. (Compiles only — the FastAPI layer cannot be imported here; see #18.) |
| 6 | Web build compiles, 7 routes | **PASS** | Re-ran `npm run build` in `apps/web`: compiled clean, TypeScript clean, 7 routes — `/`, `/_not-found`, `/movies`, `/movies/[id]`, `/new`, `/settings`, `/signin`. Matches builder claim. |
| 7 | Local production smoke (routes + media) | **PASS** | Fresh local `next start` (port 3102): `/`, `/movies/demo-four-gitas`, `/demo/screenplay.json` (39,355 B), `/demo/stills/s1-3.png` (904,539 B), `/demo/audio/narration-en-s1.mp3` (583,245 B) all **200**. Proves the app code is correct; the live failure is deployment-only. |
| 8 | Live routes serve | **PASS** | curl (live): `/`, `/signin`, `/movies`, `/new`, `/movies/demo-four-gitas`, `/settings` all **200**; `/manifest.json` 200; `/demo/screenplay.json` 200 (39,355 B, byte-identical size to repo file). |
| 9 | Live demo media serves | **FAIL — B1 (HIGH)** | Live `/demo/stills/s1-3.png` → **404** (9,327 B Next 404 page); live `/demo/audio/narration-en-s1.mp3` → **404**. Same files via raw.githubusercontent → **200** (904,539 B / 583,245 B). Live detail-page HTML contains **0** occurrences of `raw.githubusercontent`. `scripts/deploy_vercel.py` uploads no media files and passes no env vars to `create_deployment`; no `NEXT_PUBLIC_MEDIA_BASE` value exists anywhere in the repo. Every still (`stillUrl`) and audio (`audioUrl`) URL the live app emits is therefore broken. |
| 10 | Repo structure vs plan §6 | **PASS (minor gaps)** | Monorepo matches: `apps/web`, `apps/api`, `packages/shared`, `seed/demo-four-gitas/`, `libraries/`, `infra/docker/`, `infra/supabase/migrations/001_init.sql`, `docs/`, `scripts/`. Later-phase folders absent as expected for W1–2 (`apps/web/components/`, `apps/api/app/services|workers|`, `packages/ffmpeg`, `infra/deploy/`); `libraries/` sits at repo top level where plan §6 shows `seed/libraries/` — cosmetic only. GitHub `main`, **3 commits** (confirmed via `git log`), working tree clean. |
| 11 | Secrets / keys / connection strings in repo | **PASS** | `git grep` for `sk-…`, `ghp_…`, `AKIA…`, `postgres://…:…@`, JWT-shaped tokens: no hits. `.env.example` values are empty. The two `DATABASE_URL=postgresql://…` lines (`scripts/apply_seed_to_supabase.py:5`, `docs/SUPABASE-SETUP.md:30`) are templates — password segment is a placeholder token (structurally probed, value never printed). `.env` is gitignored; no tracked `.env`, key, or credential file. |
| 12 | No real provider wired (no Stripe/GPU/premium/cloning/generative music) | **PASS** | Grep + source read: only mock providers exist (`apps/api/app/router/__init__.py`, `apps/web/app/settings/page.tsx` — all five `Mock — $0`). No Stripe, GPU, premium video, cloning, or generative-music code or dependency (`apps/api/requirements.txt` is fastapi/uvicorn/pydantic/sqlalchemy/psycopg/httpx/PyJWT/pytest only). |
| 13 | Migration: 14 tables, pgvector, RLS | **PASS (with noted limits)** | `infra/supabase/migrations/001_init.sql`: 14 tables matching plan §4 (users, projects, screenplays, scenes, characters, scene_stills, shots, voice_lines, music_choices, assets, jobs, versions, memory_entries, exports). `vector(1536)` + ivfflat index on `memory_entries`. RLS enabled on all 14 tables with owner policies (child tables via `is_my_project()`, shots via scene→project, memory via `user_id`). Consolidations vs plan §4 noted, not defects: plan's "voice_options / lines" is `voice_lines` only (options keyed by `option_key`); "scene_stills / locations" is `scene_stills` only. |
| 14 | RLS: library NULL-project assets | **FAIL — known limitation, LOW** | Confirmed the builder-noted gap: `assets`/`scene_stills` allow NULL `project_id`, but `is_my_project(NULL)` is NULL → not true → the owner policy denies the row. Library (project-less) assets currently have no RLS path. Needs a public-read policy for NULL-project library rows in Weeks 2–4 library work. (Also: policies use `USING` only with no explicit `WITH CHECK` — Postgres falls back to `USING` for INSERT, so this is functionally fine, but explicit `WITH CHECK` is the safer idiom.) |
| 15 | Demo-mode labelling (UI + docs) | **PASS** | Clear everywhere checked: sign-in notice ("Demo sign-in… nothing you type here leaves this device"), Settings ("Mock — $0", "Real sign-in arrives with Supabase Auth"), `apps/web/lib/store.ts` header comment, project-detail "Demo movie — The Many Gitas" notice, README, `docs/SUPABASE-SETUP.md`. One consequence of B1: the My Movies card ("Demo — real screenplay, stills and Kokoro narration") and landing ("real stills, real Kokoro narration") are **false on the live site today** because the media 404s — fixed by fixing B1, not by relabelling. |
| 16 | Template conformance (code-level) | **PASS (minor notes)** | P2 sign-in: logo, two fields, one heavy CTA ✓. P3 home: topbar, search, full-label chips, count line, cards ✓. P4: chips horizontally scrollable with full labels, no truncation ✓. P5: cards with thumbnail + title + status pill ✓. P6 detail: hero visual, title + status, labelled key strip (Scenes/Shots/Words/Cost), accordions (`<details>` per scene), sticky bottom CTA ✓. W4 wizard: 3 steps, named step indicator, single Next ✓. Notes: B5 (below) — step 2 packs 5 fields on one screen, stretching "one question per screen"; no save-and-resume on midway exit (W4 rule). |
| 17 | 390px no-overflow (code-level only) | **PASS (visual NOT TESTED)** | Viewport meta present (`width=device-width, initial-scale=1`, `apps/web/app/layout.tsx`). CSS: `.page { max-width: 720px }`, `box-sizing: border-box`, `img, video { max-width: 100% }`, no fixed pixel widths found, pills `white-space: nowrap` with full labels. No overflow detectable from source. **The real 390px check needs a live browser — NOT TESTED here (see #20).** |
| 18 | FastAPI HTTP suite | **BLOCKED** | `tests/test_api_http.py` (6 tests: health, auth-required, list/create/get, title validation, demo screenplay endpoint, router providers/generate) **skips** — `fastapi` is not installed and this shell has no PyPI access (confirmed: `import fastapi` → `ModuleNotFoundError`). Quality-bar items 1–3 are therefore proven only at the store level, not at HTTP level. Must run green in CI or any machine with the API deps before the API is called fully verified. |
| 19 | Supabase project + migration executed | **BLOCKED** | No Supabase project exists (no Management API token on this machine; `docs/SUPABASE-SETUP.md` gives the 8-step browser procedure). Migration reviewed only — **never executed against a live database**. App/API run in labelled demo mode (localStorage projects, in-memory store). |
| 20 | Live-browser UAT tap-through | **NOT TESTED** | Sign in → create a project → open the demo → play narration → check 390px needs a browser-capable agent. This subagent cannot operate a live browser. **Note: even a tap-through cannot pass until B1 is fixed — the stills/audio it would tap are the broken ones.** |
| 21 | User phone test (real Safari, 390px) | **NOT TESTED** | Owed by the user; remains the final check per standing rules. |
| 22 | Dead links on sign-in page | **FAIL — B2 (LOW)** | `apps/web/app/signin/page.tsx:69` "Forgot password?" links to `/signin` (itself); `:78` "Create an account" also links to `/signin`. Both are dead self-links. In demo mode a password reset cannot exist — the links should be removed or point at the demo notice, not loop back to the same page. |
| 23 | Touch targets vs quality bar | **FAIL — B3 (LOW)** | QUALITY-BAR.md requires touch targets ≥ 44px, but filter chips are `min-height: 40px` (`apps/web/app/globals.css`, `.chip`). Buttons (52px), inputs (52px), search (48px) and `linkbtn` (44px) comply; chips do not. (TEMPLATES.md itself only demands ≥ 24px, so this is a breach of the product's own bar, not the template library.) |

**Counts: 14 passed · 5 failed (1 HIGH, 4 LOW) · 2 blocked · 2 not tested — 23 checks.**

## Bugs found

| ID | Severity | Location | Bug |
|----|----------|----------|-----|
| **B1** | **HIGH** | Live deployment `dpl_FL7Zuue45R9Q9sjmch4y8cVARZ9g`; `scripts/deploy_vercel.py` (FILES list excludes media; `create_deployment` passes no `env`); `apps/web/lib/seed.ts:93-99` (falls back to `""` when unset) | **Demo stills + narration/music audio 404 on the live site.** Live `/demo/stills/s1-3.png` and `/demo/audio/narration-en-s1.mp3` → 404; same files on raw.githubusercontent → 200. The live build has no `NEXT_PUBLIC_MEDIA_BASE`, so the hero image, all 11 stills and all audio players on `/movies/demo-four-gitas` (and the thumbnail on `/movies`) are broken. Breaks plan §10 W1–2 done-when on the live site. **Fix:** set `NEXT_PUBLIC_MEDIA_BASE=https://raw.githubusercontent.com/Rtumma756/story-to-screen-studio/main/apps/web/public` on the Vercel project (or upload the media into the deployment) and redeploy; then re-curl the live media URLs. **Refutes builder claim:** "Live asset checks PASS" — the builder curl'd the raw URLs directly, never the URLs the app emits. |
| B2 | LOW | `apps/web/app/signin/page.tsx:69,78` | "Forgot password?" and "Create an account" both link to `/signin` (dead self-links). Remove or retarget in demo mode. |
| B3 | LOW | `apps/web/app/globals.css` (`.chip`, `min-height: 40px`) | Filter chips are 40px tall vs the quality bar's ≥ 44px touch-target rule. Raise to 44px. |
| B4 | LOW | `infra/supabase/migrations/001_init.sql:290` (comment) | Comment says storage-bucket policies "are applied by scripts/apply_supabase.py" — that file **does not exist** in the repo (only `apply_seed_to_supabase.py`). Dead reference; either add the script or correct the comment before the Supabase step is attempted from docs alone. |
| B5 | LOW | `apps/web/app/new/page.tsx` (step 2) | Wizard step 2 puts 5 fields (title, genre, tone, runtime, audience) on one screen — stretches "one question per screen" — and leaving midway offers no save-and-resume (W4 rule). Acceptable for W1–2 scaffolding; tighten in Weeks 2–4. |

## Remaining limitations (not defects for Weeks 1–2)

- **Supabase project does not exist yet** — app/API run in labelled demo mode (local session, localStorage projects, in-memory store). Real auth/data lands when `docs/SUPABASE-SETUP.md` is done. Migration never executed against a live DB.
- **HTTP API tests skip here** (see #18) — run green in CI before the API is called fully verified.
- **Hero videos are not streamable from the live site** — 5 hero videos + test clip live only in `seed/demo-four-gitas/assets/`; the detail page says so honestly ("too large to stream from this free-tier preview"). Matches plan §8 (videos seed Gate 1/2, streaming lands with Storage).
- **Voice options 2–3 are mock** — only `calm-narrator` has real Kokoro audio; `dramatic`/`intimate` are mock options with no audio. The detail page labels them "Mock option" and only offers audio for option 1. Gate 3's three *complete* voice-over options land in Weeks 4–6.
- **Demo sign-in accepts any email + any 6+ character password** with no verification — by design for W1–2, and labelled as such on the page.
- **Library NULL-project assets have no RLS path** (see #14) — Weeks 2–4 work.
- **Plan §6 later-phase folders not yet present** (components, API services/workers, `packages/ffmpeg`, `infra/deploy/`) — expected; they arrive with their phases.
- **Repo size:** builder claimed 126 MB; `git count-objects` reports 90.38 MiB of git objects (working tree is 647 MB including ignored `.venv`/`node_modules`/`.next`). Size claim unverified either way — not a defect.
- **No live-browser UAT and no phone test yet** (see #20/#21).

## What the builder got right (verified, not assumed)

The foundation underneath the deployment bug is solid: the seed is faithful to
the source film work (my independent recount confirms 667 words under the
documented convention, contiguous 300 s, 64 shots, all assets present);
the store and router behave exactly as specified, including per-owner
isolation and plain-words validation; the web build compiles clean with all 7
routes; the local production server serves every route and every media file;
no secrets are committed; no paid provider is wired; demo mode is labelled
everywhere it appears; the migration matches plan §4 (14 tables, pgvector,
RLS). Three of the builder's five self-found fixes were in code I re-verified
(demo-first sort, voice route string, HI timing total).

## Release recommendation

**NO SHIP for the Weeks 1–2 handover as it stands.** Do not present the live
site as the working foundation until B1 is fixed — the demo's core visual and
audio content is broken in production, and that is precisely what Weeks 1–2
was supposed to prove ("open the seeded demo with its real screenplay and
stills"). The fix is small and well-understood:

1. Set `NEXT_PUBLIC_MEDIA_BASE` on the Vercel project to the public-repo
   media base and redeploy (or upload the stills/audio into the deployment),
   then re-curl live `/demo/stills/s1-3.png` and
   `/demo/audio/narration-en-s1.mp3` — both must return 200 with the same
   byte sizes as the repo files (904,539 B / 583,245 B).
2. Run the FastAPI HTTP suite green where fastapi installs (CI or a machine
   with the deps).
3. Fix B2–B5 (all LOW, minutes each) in the same round.
4. Then run the live-browser UAT tap-through + the user's phone test — both
   still owed and both blocked on B1 in any case.
5. Supabase project creation remains a separate user/browser step
   (`docs/SUPABASE-SETUP.md`); it gates real auth/data, not this fix.

Once B1 is fixed and re-verified live, this becomes a **SHIP** — the rest of
the foundation is verified and sound.

## QA process note (for the parent agent)

During local smoke testing I started a `next start` server on port 3102 and
cleaned it up afterwards. While killing it I also killed a **pre-existing
`next-server` (v16.4.6, pid 8907, started 14:28, before my work began)** — it
was caught by a broad process match. If that server belonged to another
session, it will need restarting; my own QA server on 3102 is confirmed
stopped (curl → connection refused).

---

# Re-QA — Fix Round (B1–B5), Dec 8, 2026

**Date:** Dec 8, 2026 (afternoon) · **Scope:** re-verification of the fix
round only — commits `12fa8ab` ("Fix QA Weeks 1–2 bugs B2–B5") and `0dd9b0a`
("Deploy refs for dpl_72vpM8VsQhNtJ1RgCVvufWjgGhVT"), live deployment
`dpl_72vpM8VsQhNtJ1RgCVvufWjgGhVT` (claimed READY).

**Verdict: CONDITIONAL SHIP** — B1 (HIGH) is fixed and re-verified live with
byte-exact media checks; B2–B4 are fixed and verified in source and on the
live site; the B5 save-and-resume half is implemented (code-verified) with
its step-2 half deliberately retained on reasoning this re-QA accepts as a
documented trade-off. One new cosmetic nit (B6) was found. The condition on
this ship is the same one the original report carried: the live-browser UAT
tap-through and the user's phone test are still **NOT TESTED** (this subagent
has no live browser), and the FastAPI HTTP suite and migration execution
remain **BLOCKED** as before. Nothing in this section alters the original
findings above; the original NO SHIP applied to deployment
`dpl_FL7Zuue45R9Q9sjmch4y8cVARZ9g`, which this round supersedes.

> **Independence note (re-QA):** this re-verification was run cold by an
> agent that did not build or fix this work. Every live claim below was
> re-checked with fresh curls against the live site and the live JS/CSS
> bundles — nothing was taken from the fixer's report as evidence. The
> fixer's claimed byte sizes were used only as the *expected* values to
> check against, and every one matched.

## Per-bug re-verification

| ID | Claimed fix | Re-QA result | Evidence |
|----|-------------|--------------|----------|
| **B1** | HIGH — `NEXT_PUBLIC_MEDIA_BASE` set on the Vercel project (env id `ULUVOZAHKx3G4Muy`) to `https://raw.githubusercontent.com/Rtumma756/story-to-screen-studio/main/apps/web/public`, redeployed | **FIXED — verified live** | Live detail-page JS chunk `/_next/static/immutable/chunks/0jq0k010beaaf.js` contains exactly `https://raw.githubusercontent.com/Rtumma756/story-to-screen-studio/main/apps/web/public`, and the inlined `mediaBase()` returns it (`...replace(/\/?$/, "")`) with `stillUrl` → `` `${c()}/demo/stills/${a}` `` and `audioUrl` → `` `${c()}/demo/audio/${a}` ``. The movies-list bundle (`0m01xsjehud8e.js`) carries the same base. All 21 emitted media URLs return **200 with byte sizes exactly matching the fixer's claims**: hero/stills s1-1 1,702,347 · s1-2 1,814,702 · s1-3 904,539 · s1-4 1,410,563 · s2-1 1,976,962 · s2-2 2,000,163 · s2-3 1,824,937 · s3-1 1,868,496 · s3-2 1,914,141 · s4-1 1,968,529 · s4-2 1,867,096; EN narration 583,245 / 611,085 / 668,685 / 808,845; HI 489,645 / 644,685 / 875,085 / 960,045; music `track-scene-start-swear-on-thunder.mp3` 6,435,840 · `track-buildup-inspiring-krishna-light.mp3` 4,897,645. Live routes all still 200 (`/`, `/signin`, `/movies`, `/new`, `/movies/demo-four-gitas`, `/settings`, `/manifest.json`, `/demo/screenplay.json` 39,355 B). **Note:** live `/demo/stills/s1-3.png` on Vercel itself still 404s — that is expected by design (media is excluded from the Vercel upload; the app no longer requests that path). Do not re-flag it as B1: the correct check is the emitted raw.githubusercontent URL, which is 200. The Vercel env-var id itself was not checked against the Vercel dashboard (no dashboard access from this shell); the live bundle is the functional proof the var was set at build time — a build without it could not contain the URL. |
| **B2** | LOW — dead sign-in self-links removed; page says "No account needed — demo sign-in works with any email"; no "Forgot password?" | **FIXED — verified live** | Source `apps/web/app/signin/page.tsx:78` now reads "New here? No account needed — demo sign-in works with any email." and the notice adds "There is no password to reset and no account to create yet". Live: sign-in HTML contains "No account needed" (1×) and 0× "Forgot password", 0× "Create an account"; all fetched sign-in JS chunks contain 0× "Forgot password" and 0× "Create an account", and the chunk text carries the full "No account needed — demo sign-in works with any email." string. |
| **B3** | LOW — `.chip` min-height 44px | **FIXED — verified live** | Source `apps/web/app/globals.css:116` `.chip { … min-height: 44px … }` (was 40px). Live CSS `/_next/static/immutable/chunks/2yjj5t359qbrp.css` (200, 7,245 B) contains `.chip{…min-height:44px…}`. All other touch targets unchanged (buttons 52px, inputs 52px, search 48px, linkbtn 44px). |
| **B4** | LOW — migration comment no longer cites `scripts/apply_supabase.py`; `docs/SUPABASE-SETUP.md` step 5 corrected | **FIXED** | `infra/supabase/migrations/001_init.sql:290-295` now says policies "are applied in the Supabase Dashboard (Storage > Policies) when the bucket is created — see docs/SUPABASE-SETUP.md step 5. No script applies them yet: scripts/apply_seed_to_supabase.py only seeds rows…". `docs/SUPABASE-SETUP.md` step 5 now says the same ("a manual Dashboard step (Storage > Policies)… no script applies them yet"). Repo-wide grep for `apply_supabase.py` finds **no** remaining references outside this QA report's own historical bug table (which correctly records the original defect). `scripts/apply_seed_to_supabase.py` exists, as cited. |
| **B5** | LOW (partial) — wizard draft saves to localStorage (`s2s.new-draft.v1`), resumes with "Draft resumed" notice, clears on create/cancel; step-2 split deliberately left open | **PARTIALLY FIXED — save-and-resume done (code-verified); step-2 density retained as an accepted documented trade-off** | `apps/web/app/new/page.tsx:19` `DRAFT_KEY = "s2s.new-draft.v1"`; a save effect (`:79`) writes the full draft (step, mode, title, genre, tone, runtime, audience, idea) to localStorage on every change; a resume effect (`:34`) restores all fields + step on mount and sets `resumed`, rendering the "Draft resumed." notice (`:137`); the page also states the rule up front when no draft exists ("Your answers save on this device as you go — you can leave and come back to finish."). Draft clears on create (`:116` `removeItem`) and on Cancel (`:237`). **Not live-tested:** the actual save/resume round-trip in a browser (localStorage behaviour) still needs the live-browser UAT — code-verified only. **Step-2 reasoning — assessed, accepted:** the fixer claims splitting step 2 would break the TEMPLATES.md W4 3-step wizard pattern. That holds: W4's structure is a 3-step indicator with one step per screen and a *confirmation* screen as step 3 — splitting step 2's five fields across extra screens would make a 4–5 step wizard, breaking the 3-step pattern the user's Dec 1 rule and W4 both require; the five fields are one coherent "Tell us about the story" step and four of them are short selects with defaults (only the title is typed). The quality bar's "one question per screen" stays in tension with the 3-step pattern here, but the trade-off is deliberate, documented in the code comment (`:14-18`), and minor. Recorded as **open-by-design**, not a blocker; revisit in Weeks 2–4 if the wizard grows. |

## New bugs found in this round

| ID | Severity | Location | Bug |
|----|----------|----------|-----|
| **B6** | LOW (cosmetic) | `apps/web/app/new/page.tsx` save/resume effects (`:73-84`) | **"Draft resumed" can appear when nothing was ever entered.** The save effect runs once on mount, so merely visiting `/new` writes an (empty/default) draft to localStorage. On the next visit the resume effect finds that draft and sets `resumed=true`, showing "Draft resumed. Your answers from last time were saved on this device" even though the user typed nothing. Fix (next round, minutes): only write the draft once a field differs from defaults, or only show the notice when the restored draft contains at least one non-default value (e.g. non-empty title/idea or a chosen mode). Not a ship-blocker; the underlying save/resume works as specified. |

## Regression re-run (this round, fresh)

- **pytest:** `PYTHONPATH=$HOME/.local/lib/python3.12/site-packages:apps/api python3 -m pytest apps/api/tests -q` → **19 passed, 1 skipped in 1.17s**, exit 0 — identical to the original QA count (the 1 skip is still `test_api_http.py`, fastapi absent).
- **`npm run build`** (fresh, `apps/web`): compiled clean in 56s, TypeScript clean, 7/7 static pages, same 7 routes (`/`, `/_not-found`, `/movies`, `/movies/[id]`, `/new`, `/settings`, `/signin`).
- **Fix-round diff scope:** `git diff 2cf12ec..HEAD --stat` — 7 files, +106/−16: `globals.css`, `new/page.tsx`, `signin/page.tsx`, `SUPABASE-SETUP.md`, `001_init.sql`, `deploy_vercel.py` (env-var documentation only), `.deploy-refs.json`. No other code changed.
- **Secrets:** re-grepped for `sk-…`, `ghp_…`, `AKIA…`, `postgres://…:…@`, JWT-shaped tokens — no hits except the pre-existing placeholder template line in `scripts/apply_seed_to_supabase.py:5` and this report's own documentation of it. No `.env` file; no tracked credential/key files.
- **No real provider / Stripe / GPU / premium / cloning / generative-music code introduced:** grepped the fix-round files — the only match is the pre-existing tier enum `('free','budget','balanced','premium')` in `001_init.sql:45`, which the fix round did not touch (a tier label, not premium-video code). No new dependencies.
- **Known limitations carried over unchanged:** RLS library NULL-project gap (#14); FastAPI HTTP suite BLOCKED (fastapi not installed, no PyPI access here); migration never executed against a live Supabase DB (no project exists yet); hero videos not streamable from the live site by design; voice options 2–3 mock by design.

## Blocked / not tested (unchanged)

- **Live-browser UAT tap-through — NOT TESTED.** Sign in → create a project → open the demo → play narration → 390px fit → wizard save/resume round-trip all still need a browser-capable agent. This is now the principal remaining gate: B1's fix can only be *seen* (stills rendering, audio playing) in a real browser; curl proves the bytes serve, not that the page renders them.
- **User phone test (real Safari, 390px) — NOT TESTED.** Owed by the user; final check per standing rules.
- **FastAPI HTTP suite — BLOCKED.** `test_api_http.py` still skips here (fastapi absent, no PyPI). Must run green in CI or a machine with the API deps.
- **Supabase migration execution — BLOCKED.** No Supabase project exists; migration reviewed only, never executed live.

## Release recommendation (re-QA)

**CONDITIONAL SHIP** for the Weeks 1–2 handover on deployment
`dpl_72vpM8VsQhNtJ1RgCVvufWjgGhVT`. The HIGH bug that blocked the original
report is fixed and proven live byte-for-byte, the LOW bugs are fixed (B5
save-and-resume done; its step-2 half is an accepted trade-off), the
regression suite and build are green, and no secrets or paid-provider code
were introduced. Conditions before presenting the live site as the finished
foundation:

1. Run the live-browser UAT tap-through (including the B5 draft save/resume
   round-trip and the B6 empty-draft notice) — the one verification this
   re-QA could not perform.
2. User phone test in real Safari.
3. Fix B6 (cosmetic, minutes) in the next round; it does not block this ship.
4. FastAPI HTTP suite green in CI, and the Supabase project/migration step,
   remain separate follow-ups as before — they gate real auth/data, not this
   fix round.

**Counts for this round: B1–B4 fixed (4) · B5 partially fixed (1) · 1 new LOW nit (B6) · pytest 19 passed / 1 skipped · build clean, 7 routes · live media 21/21 URLs 200 with exact sizes.**

