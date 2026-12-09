# QA Report — Story-to-Screen hero landing fix round (Dec 8, 2026)

**QA:** independent QA (did not build the fixes). **Branch:** `hero-landing`,
commits `22cec0c` + `98da0a7` (pushed). **Preview:**
https://story-to-screen-studio-pvc19wxfn-rtumma756.vercel.app
(deployment `dpl_4mxYqxbPBfjuteWkVhfU4eqXXU9S`, READY).
**Production:** https://story-to-screen-studio-rtumma756.vercel.app (must stay untouched).

**Method (all my own runs, nothing taken from the builder's note):**
- Local production build (`npm run build` + `next start`, port 3101) + headless
  Chromium (Playwright, own script `~/workspace/.qa-work/verify.mjs`,
  signed-out fresh contexts, 1280px + 390px): **52 checks, 52 PASS, 0 FAIL**.
- Same suite against the live Preview (via a local socat relay to the VM
  egress proxy + `--ignore-certificate-errors`, because the sandbox egress
  proxy re-signs TLS with the Hatch Sandbox Egress CA, which Chromium does
  not trust — a sandbox artifact, not a site issue): **50 checks run,
  49 PASS, 1 FAIL — see item 1, Preview note** (the FAIL is a footer-link
  navigation that did not complete; evidence below points to the flaky
  sandbox egress path, not the site — see "Open item").
- Real transcription: own script, faster-whisper `base` (int8 CPU, beam 5),
  ffmpeg 16 kHz mono WAV, all 5 hero clips + control pass on
  `narration-en-s1/s2.mp3`. Model was already in the local HF cache; no paid API.
- pytest (`apps/api` venv): **52 passed, 1 warning** (pre-existing Starlette
  `BlockingPortal` deprecation).
- curl: Preview HTML contains the fix; production HTML does not.
- Live-browser UAT: **not run** — no live browser available to this QA
  (same limitation as the builder). Still owed by the parent agent.

## 1. DEFECT — nav "Demo movie" → /signin (signed-out) — PASS (local + Preview)

- Nav link `href` is `#demo-player` (was `/movies`) at both widths, local and Preview.
- Real click at 1280px: URL becomes `/#demo-player`, never touches `/signin`
  (no `/signin` frame navigation observed); clip 1 plays (`paused=false`,
  `currentTime` advancing — first sample 0.51 s Preview, 0.76 s local);
  play overlay dismissed.
- At 390px the nav links are `display:none` below 768px (pre-existing D1
  design, not this round): the "Demo movie" link exists in the DOM with the
  correct href but is not tappable. **The demo is still reachable on mobile:**
  the visible hero "◉ Watch Demo" button was tapped for real at 390px and
  plays clip 1 (`paused=false`, `currentTime` 0.63 s). So the defect's intent
  (signed-out visitors reach the demo, never /signin) holds at both widths.
  Note: the builder's "26/26 at 390px" claim for the nav click cannot have
  been a real tap at 390px — the link is hidden there. Minor reporting
  inaccuracy, not a product defect.
- Storyboard "The Many Gitas" link: `href="#demo-player"` at both widths,
  local and Preview — fixed as claimed.
- Footer "My Movies": `href="/movies"` unchanged at both widths — correctly
  still gated. Local probe: real click → `/signin` (signed-out), as intended.
  **Preview note (open item, see below):** in the full Preview run the footer
  click did not complete navigation (URL stayed at `/#demo-player`); a focused
  re-probe DID navigate to `/movies` but the RSC payloads (`?_rsc=…`) for
  `/movies` and `/signin` aborted with `ERR_ABORTED`, so the page body stayed
  empty and the `/signin` redirect never ran. In the same run, unrelated
  fetches (storyboard stills from `raw.githubusercontent.com`,
  `vercel.live/feedback.js`) aborted the same way, and curl to the Preview
  alternated between 200 and total timeouts within minutes — the sandbox
  egress proxy was flapping (all external hosts, e.g. example.com, timed out
  in the same windows). Local (same commit, same code) passes this check
  cleanly. **Assessment: egress artifact, not a site defect — but not
  conclusively closed on the Preview.** A clean Preview re-check of the
  footer → /signin path is owed once egress is stable. (A 12-attempt curl
  re-check of Preview `/movies` + `/signin` at ~21:00 EST all timed out —
  egress down throughout the whole window — so the re-check is still owed;
  no evidence either way from that window.)

## 2. AUDIO — hero clips transcription — PASS (builder's claim confirmed)

My own faster-whisper run (same model/settings, independent script):

| Clip | Result (forced EN) | Volume |
|---|---|---|
| 1 hero-1-opening | 1 low-confidence fragment: "I" (0.0–2.0 s, avg logprob −1.335) | mean −41.5 dB, max −27.2 dB |
| 2 hero-2-battlefield | **zero segments**; auto-detect re-run also zero (lang "nn", prob 0.396) | mean −55.4 dB, max −39.4 dB |
| 3 hero-3-chariot | **zero segments** | mean −52.6 dB, max −38.6 dB |
| 4 hero-4-palace | **zero segments** | mean −57.3 dB, max −42.6 dB |
| 5 hero-5-hermitage | **zero segments** | mean −48.7 dB, max −28.3 dB |

- No clip contains speech; clip 2 contains no "For more information, visit
  www.fema.gov" line. The UAT browser transcript was a mis-hearing —
  **flag closed, confirmed independently**. (Volumes reproduce the builder's
  numbers within 0.7 dB; the clip-1 fragment matches exactly, incl. logprob.)
- Seed copies are md5-identical to the served copies (all 5 verified), so the
  transcription covers both.
- Control pass (pipeline validation): `narration-en-s1.mp3` and
  `narration-en-s2.mp3` transcribe verbatim to the screenplay lines
  ("How many Bhagavad Gita's are there? … Kuru Ksetra …",
  "Krishna, how can I fight my own people? … The world remembers this as
  the Bhagavad Gita.") — the pipeline demonstrably hears real narration when
  present, so the empty hero-clip results are genuine.
- Page claim "real screenplay, real stills, real Kokoro narration"
  (`page.tsx:263`) is **not contradicted**: it refers to the demo's
  per-scene narration tracks, which check out — not to the 10 s hero clips,
  which are music-only visuals. (Worth noting for a future copy pass: the
  claim sits adjacent to the player, so a reader could infer the clips
  themselves are narrated. Copy nuance only, not a defect.)

## 3. MINOR (a) — video reads "Unable to play media" on fresh load — PASS

CDP `Accessibility.getFullAXTree` on fresh load (before any Play), local and
Preview, 1280px + 390px: video is role `Video`, name
"Demo film clip 1 of 5: Opening — starfield push", `ignored: false`,
no `disabled` flag — a proper enabled video node. `src` is present on fresh
load (`/demo/videos/hero-1-opening.mp4` local;
`https://raw.githubusercontent.com/Rtumma756/story-to-screen-studio/main/apps/web/public/demo/videos/hero-1-opening.mp4`
on Preview — the pre-existing `NEXT_PUBLIC_MEDIA_BASE` design, media from
`main`, code from this branch), `preload="metadata"`.

## 4. MINOR (b) — 5th playlist item cut off — PASS

Bounding-box measurement, local and Preview:
- 1280px: all 5 items inside the 880px container (`scrollWidth == clientWidth
  == 880`), one row of 5.
- 390px: all 5 items inside the 318px container (`scrollWidth == clientWidth
  == 318`), laid out 2+2+1 rows.
- Clicking the 5th playlist item loads `hero-5-hermitage.mp4` at both widths.
- No horizontal page overflow on load or after interactions at either width
  (`scrollWidth == innerWidth`).

## 5. Regression — PASS

- pytest (`apps/api` venv): **52 passed, 1 warning** (pre-existing Starlette
  deprecation) — matches the builder's 52.
- `npm run build` (apps/web): **passed** — 7/7 static pages generated
  (`/`, `/movies`, `/movies/[id]`, `/new`, `/settings`, `/signin`, + dynamic
  movie routes).
- Landing otherwise intact (local + Preview, both widths): hero heading,
  "Start Creating Free" CTA, storyboard strip, feature strip, demo player all
  present; no 390px overflow.
- **Production untouched:** production HTML contains **0** occurrences of
  `href="#demo-player"` and serves the old landing page ("See the demo movie
  — The Many Gitas" → `/movies`); Preview HTML contains **2** occurrences
  (`#demo-player` nav + storyboard) and exactly 1× `/movies` (footer).
  Production was never deployed to in this round.

## 6. Preview serves the fixed code — PASS

curl: Preview `/` → 200, contains `href="#demo-player"` ×2 and "Demo movie";
headless run confirms the served bundle behaves as the fixed code (nav link,
a11y node, playlist wrap, clip playback incl. remote `raw.githubusercontent`
video playing: `paused=false`, `currentTime` advancing).

## New defects found

None in the product. Two observations (not defects):
1. **Builder's verification claim is overstated for 390px:** the nav "Demo
   movie" link is `display:none` below 768px, so a real tap at 390px is
   impossible; the builder's "26/26 at 1280px + 390px" presumably used a DOM
   click there. The demo remains reachable on mobile via "Watch Demo" (verified).
2. **Egress flakiness (sandbox infra, not the site):** the VM egress proxy
   flapped repeatedly during this QA (all external hosts timing out for
   minutes at a time, then recovering). It blocked clean Preview re-checks
   for a stretch and produced the one ambiguous footer result. Also: `/tmp`
   was wiped by a service restart mid-QA (scripts rebuilt under
   `~/workspace/.qa-work/`).

## Verdict: CONDITIONAL SHIP

All four fix items verify independently — the defect, the audio flag, both
minors, regression, and production-untouched all pass on the local build and
on the Preview (49/50 Preview checks; the single Preview FAIL is the footer
→ /signin navigation, which passes locally on identical code and showed
egress-aborted RSC fetches on the Preview). Ship the Preview to the user for
live-browser UAT and his phone test.

**Condition:** before calling the Preview fully verified, re-run the footer
"My Movies" → `/signin` path on the Preview once (signed-out, desktop) when
the sandbox egress is stable — it is the one check this QA could not close
cleanly on the Preview for infrastructure reasons. No code change is
indicated; if the re-check passes, the condition lifts. Live-browser UAT
still owed (no live browser available to this QA).
