# Hero landing fix round — Dec 8, 2026

Branch: `hero-landing` (HEAD b1fa4b3 + this round). Preview ONLY — never
production, never merged. Previous Preview:
https://story-to-screen-studio-4kglwluqv-rtumma756.vercel.app

## 1. DEFECT — nav "Demo movie" sent signed-out visitors to /signin

**Cause:** the nav link was `<Link href="/movies">Demo movie</Link>` and
`/movies` is client-side auth-gated (`router.replace("/signin")` with no
session). The demo itself is public — the landing page's own player
(`#demo-player`) plays the clips with no session.

**Fix (`apps/web/app/page.tsx`):** the nav link now points at the public
player, `<Link href="#demo-player" onClick={() => playClip(0)}>Demo
movie</Link>`, so clicking scrolls to the player and starts clip 1.
The same defect existed in the storyboard paragraph ("…real still from
the demo film, The Many Gitas" linked to `/movies`); it now links to
`#demo-player` too. Footer "My Movies" still points at `/movies` —
that is the signed-in library, correctly gated. No change to `/movies`
auth gating.

**Verification:** local headless Chromium (Playwright) against a local
production build, signed-out fresh context, at 1280px and 390px:
clicking "Demo movie" stays on `/#demo-player`, never touches `/signin`,
the play overlay disappears and the video plays (`paused=false`,
`currentTime` advancing). 26/26 local checks passed (script used:
`.tmp-stt/verify-local.mjs`, removed after the round; results below).
Preview verification: **26/26 checks passed** against the new Preview
(see "Preview deployment" below) — same suite, signed-out, 1280px + 390px.

## 2. AUDIO — real transcription of all 5 hero clips

**Flag:** the UAT browser's live transcript returned fragments during
clip 2 including an unrelated line ("For more information, visit
www.fema.gov") it could not corroborate.

**Method:** local, free, no paid API. Audio extracted with ffmpeg
(16 kHz mono WAV) and transcribed with faster-whisper `base`
(`Systran/faster-whisper-base`, int8 CPU, beam 5) — model already in
the local HF cache. Pipeline validated by a control pass: the demo
narration tracks transcribe verbatim to the screenplay (see
`docs/HERO-CLIPS-TRANSCRIPTION.md`).

**Verdict: browser mis-hearing — flag closed, no clip or claim changed.**
All five 10 s clips carry music-only audio (mean volume −41 to −57 dB);
Whisper found zero speech segments in clips 2–5 and only one
low-confidence fragment ("I", 0.0–2.0 s, avg logprob −1.335 — a
non-speech hallucination on music) in clip 1. Clip 2 re-run with auto
language detection also returned zero segments. The FEMA line is
nowhere in the audio. The page's "real Kokoro narration" claim stands:
it refers to the per-scene narration tracks
(`narration-en-s*.mp3`), which the control pass confirms match the
screenplay — not to the 10 s hero clips, which are silent visuals
with music. Seed copies are md5-identical to the served copies, so
the transcription covers both. Full per-clip transcriptions:
`docs/HERO-CLIPS-TRANSCRIPTION.md`.

## 3. MINOR (a) — video read as "Unable to play media" (disabled) on fresh load

**Cause:** before Play was clicked the `<video>` had no `src`
(`src={started ? videoUrl(...) : undefined}`) and `preload="none"`,
so Chromium exposed it in the accessibility tree as an unplayable
element.

**Fix (`apps/web/app/page.tsx`):** the video now always carries its
`src` with `preload="metadata"` (headers only — the media itself
still downloads only after Play, preserving the no-auto-download
intent). The overlay Play button and `controls={started}` behaviour
are unchanged.

**Verification:** CDP `Accessibility.getFullAXTree` on fresh load,
1280px and 390px: the video now appears as role `Video`, name
"Demo film clip 1 of 5: Opening — starfield push", `ignored: false`,
no `disabled` flag — a proper enabled video node, not "Unable to
play media".

## 4. MINOR (b) — 5th playlist item cut off at the container edge

**Cause:** `.playlist` was `display:flex` with `overflow-x:auto` and
a hidden scrollbar; the 5th item sat past the container edge until
scrolled.

**Fix (`apps/web/app/globals.css`):** the playlist now wraps
(`flex-wrap: wrap`, items `flex: 1 1 150px`, no horizontal scroll).
All 5 items are visible without scrolling: one row of 5 at desktop
width, 2+2+1 rows at 390px.

**Verification:** bounding-box measurement in the same headless run:
at 1280px all 5 items sit inside the 880px container
(`scrollWidth == clientWidth == 880`); at 390px all 5 sit inside the
318px container (`scrollWidth == clientWidth == 318`).

## Test / build evidence (local)

- pytest (`apps/api`, venv per `apps/api/requirements.txt`): **52 passed**,
  1 warning (pre-existing Starlette `BlockingPortal` deprecation).
- `npm run build` (apps/web): **passed** — 7/7 static pages generated,
  routes `/`, `/movies`, `/movies/[id]`, `/new`, `/settings`, `/signin`.
- Headless verification vs local production build (`next start`,
  signed-out): **26/26 checks passed** (items 1, 3, 4 at 1280px + 390px).
- Live-browser UAT: **not run** — no live browser available to this
  builder; owed by the parent agent.

## Preview deployment

- **New Preview URL:** https://story-to-screen-studio-pvc19wxfn-rtumma756.vercel.app
- **Deployment ID:** `dpl_4mxYqxbPBfjuteWkVhfU4eqXXU9S` (READY, target preview)
- **Source:** `create_deployment` with `gitSource { type: github,
  org: Rtumma756, repo: story-to-screen-studio, ref: hero-landing }`,
  commit `22cec0c` (meta `githubCommitRef: hero-landing`,
  `githubCommitSha: 22cec0c096ec56848d1ea182f7b8b82e827ab5b7`).
  Alias: `story-to-screen-studio-git-hero-landing-rtumma756.vercel.app`.
- **First attempt failed and was superseded:** `dpl_3KUFRjXTWgwxty31kyB22CpKs7CB`
  (ERROR). The git clone worked, but Vercel built at the repo root, where
  there is no `pages`/`app` directory — the Next app lives in `apps/web`
  and the project had no root directory set. Retry with
  `projectSettings: { rootDirectory: "apps/web", framework: "nextjs" }`
  built cleanly. Note: that call persists `rootDirectory: apps/web` on
  the project — the truthful value for this monorepo layout; file-upload
  deploys (`scripts/deploy_vercel.py`) are unaffected, and future git
  deploys will now build the right directory. Production was never
  touched: `https://story-to-screen-studio-rtumma756.vercel.app` still
  serves the old build (0 occurrences of `href="#demo-player"`).
- **Preview verification (headless Chromium, signed-out, 1280px + 390px):
  26/26 checks passed** — nav link is `#demo-player`, click never
  reaches `/signin` and the video plays, fresh-load video is an enabled
  `Video` node in the a11y tree, all 5 playlist items inside the
  container with no overflow. curl: landing 200, video 200. Note: on the
  Preview the video `src` is the `raw.githubusercontent.com/.../main/...`
  URL from the project's `NEXT_PUBLIC_MEDIA_BASE` env (pre-existing
  design — media served from `main`, code from this branch); the clip
  still played in the headless run. Headless access to the remote
  Preview needed a local egress relay (Chromium cannot complete this
  VM's egress-proxy auth handshake); relay was ephemeral and stopped
  after verification.
