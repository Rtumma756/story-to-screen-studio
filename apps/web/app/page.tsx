"use client";

/* Hero landing (W6, TEMPLATES.md): sticky nav, hero + dual CTA, demo film
   player, storyboard strip, feature strip, 3-step how-it-works, minimal footer.
   Dark cinematic hero by design (both themes); the rest respects the app tokens.
   REAL assets only — every image/video below is a file in
   apps/web/public/demo/ (stills + hero videos), served via mediaBase().
   Scene titles/durations verified against apps/web/public/demo/screenplay.json:
   S1 "The Question Nobody Asks" 38s, S2 "The First Revelation" 31s,
   S3 "The Gita After the Gita" 34s, S4 "A Different Seeker" 44s.
   Film: 7 scenes, 64 shots, 5:00 runtime target (screenplay.json + manifest.json).
   Stills/video exist only for scenes 1-4; scenes 5-7 have no stills yet, so the
   storyboard shows scenes 1-4 and says so. No golden MP4s are referenced.
   The hero never auto-downloads video: poster frame first, play on demand
   (preload="metadata" — headers only, so the video element is a valid,
   playable element in the accessibility tree on fresh load; the media
   itself downloads only after Play); the lightest clip (hero-1-opening, 5,091,921 bytes) plays first.
   The demo film is PUBLIC: the nav "Demo movie" link points at the on-page
   player (#demo-player) and starts clip 1 — /movies is the signed-in
   library and must never be the target of a public demo link.
   "Start Creating Free" -> /new, which redirects to /signin when signed out
   (existing behaviour in app/new/page.tsx); sign-in returns to /movies. */
import Link from "next/link";
import { useRef, useState } from "react";
import { motion } from "framer-motion";
import { CinematicHero3D } from "@/app/components/hero3d/CinematicHero3D";
import { CinematicLink } from "@/app/components/CinematicTransition";
import { mmss, stillUrl, videoUrl } from "@/lib/seed";

/* Demo film playlist — the 5 hero videos in scene order, captions verbatim
   from apps/web/public/demo/stills.json ("hero_videos"). Posters are real
   stills from the same scenes. */
const CLIPS = [
  { file: "hero-1-opening.mp4", scene: "Scene 1", caption: "Opening — starfield push", poster: "s1-1.png" },
  { file: "hero-2-battlefield.mp4", scene: "Scene 2", caption: "Battlefield — armies marching", poster: "s2-1.png" },
  { file: "hero-3-chariot.mp4", scene: "Scene 2", caption: "Chariot two-shot", poster: "s2-2.png" },
  { file: "hero-4-palace.mp4", scene: "Scene 3", caption: "Palace interior, moving", poster: "s3-1.png" },
  { file: "hero-5-hermitage.mp4", scene: "Scene 4", caption: "Forest hermitage", poster: "s4-1.png" },
];

/* Storyboard scenes with real stills. Titles, locations and durations are
   verbatim from screenplay.json; still captions verbatim from stills.json. */
const SCENES = [
  {
    order: 1, title: "The Question Nobody Asks", duration_s: 38,
    location: "Night sky, then a distant battlefield silhouette",
    still: "s1-1.png", stillCaption: "Night sky, wide",
  },
  {
    order: 2, title: "The First Revelation", duration_s: 31,
    location: "Kurukshetra battlefield. Day, sunlight and dust.",
    still: "s2-2.png", stillCaption: "Krishna and Arjuna on the chariot",
  },
  {
    order: 3, title: "The Gita After the Gita", duration_s: 34,
    location: "A magnificent palace associated with the Pandavas. Warm golden sunlight.",
    still: "s3-2.png", stillCaption: "Krishna and Arjuna in the palace",
  },
  {
    order: 4, title: "A Different Seeker", duration_s: 44,
    location: "A peaceful forest hermitage. Gentle, reflective light.",
    still: "s4-2.png", stillCaption: "Krishna and Uddhava, two-shot",
  },
];

/* Every still in the film, captions verbatim from stills.json. */
const ALL_STILLS: { file: string; scene: number; caption: string }[] = [
  { file: "s1-1.png", scene: 1, caption: "Night sky, wide" },
  { file: "s1-2.png", scene: 1, caption: "Golden light on the horizon" },
  { file: "s1-3.png", scene: 1, caption: "The Question — near-black starfield, one faint golden light" },
  { file: "s1-4.png", scene: 1, caption: "The Distant Battlefield — distant night battlefield, golden horizon" },
  { file: "s2-1.png", scene: 2, caption: "Battlefield armies" },
  { file: "s2-2.png", scene: 2, caption: "Krishna and Arjuna on the chariot" },
  { file: "s2-3.png", scene: 2, caption: "The Vishwaroopa — Krishna multi-armed in golden light, Arjuna kneeling" },
  { file: "s3-1.png", scene: 3, caption: "Palace wide, reverse angle" },
  { file: "s3-2.png", scene: 3, caption: "Krishna and Arjuna in the palace" },
  { file: "s4-1.png", scene: 4, caption: "Forest hermitage clearing" },
  { file: "s4-2.png", scene: 4, caption: "Krishna and Uddhava, two-shot" },
];

const FEATURES = [
  { title: "Write or import a screenplay", text: "Type an idea, or paste a screenplay you already wrote." },
  { title: "Scene-by-scene review", text: "Accept, edit inline, or regenerate every scene. Nothing moves on until you say yes." },
  { title: "Character Bible + Scene Library", text: "Approve each character look and each location before any rendering." },
  { title: "Voice & music choices", text: "Pick narration voices and background music that fits the mood of each scene." },
  { title: "Render in the background", text: "The Studio renders while you get on with your day, and tells you when it is ready." },
];

export default function LandingPage() {
  const [clip, setClip] = useState(0);
  const [started, setStarted] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const playerRef = useRef<HTMLDivElement>(null);

  function playClip(i: number) {
    setClip(i);
    setStarted(true);
    playerRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    // The video element remounts on clip change (key); play after it mounts.
    window.setTimeout(() => { videoRef.current?.play().catch(() => {}); }, 50);
  }

  function playNext() {
    if (clip < CLIPS.length - 1) {
      const next = clip + 1;
      setClip(next);
      window.setTimeout(() => { videoRef.current?.play().catch(() => {}); }, 50);
    }
  }

  const current = CLIPS[clip];

  return (
    <div className="landing">
      {/* Sticky nav (W6) */}
      <header className="hero-nav">
        <Link className="hero-brand" href="/">
          <img src="/icon.svg" alt="" width={32} height={32} />
          <span className="hero-brand-text">Story-to-Screen Studio</span>
        </Link>
        <nav className="hero-links" aria-label="Main">
          <Link href="/new">Create</Link>
          <Link href="#features">Features</Link>
          {/* Public demo: the on-page player, NOT /movies (signed-in library).
              Clicking starts clip 1 so signed-out visitors see the demo, never /signin. */}
          <Link href="#demo-player" onClick={() => playClip(0)}>Demo movie</Link>
        </nav>
        <div className="hero-nav-actions">
          <Link className="hero-signin" href="/signin">Sign In</Link>
          <Link className="btn small hero-cta" href="/new">
            <span className="hero-cta-full">Start Creating Free</span>
            <span className="hero-cta-short">Start Free</span>
          </Link>
        </div>
      </header>

      {/* Dark cinematic hero (W6, Phase 2): headline + 3D hero stage.
          The 3D stage is Reel, the mechanical director — an original
          Studio character who transforms into a cinema camera. Poster
          first, canvas lazy; a designed 2D poster shows if 3D is off. */}
      <section className="hero-dark">
        <p className="hero-badge">✦ A production studio for animated shorts</p>
        <div className="hero-grid">
          <motion.div
            className="hero-copy"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <h1>
              From Imagination to <span className="hero-gradient">the Big Screen.</span>
            </h1>
            <p className="hero-sub">
              Create stories, build worlds, direct characters and bring your imagination
              to life with one intelligent filmmaking studio.
            </p>
            <div className="hero-ctas">
              {/* Phase 4 (§15 B): the Create Your Film entrance — a short
                  cinematic sweep before the New Film wizard opens. */}
              <CinematicLink className="btn hero-primary" href="/new" label="Opening your new film…">
                Create Your Film →
              </CinematicLink>
              <Link className="btn hero-ghost" href="/movies">Explore the Studio</Link>
            </div>
            <button className="hero-watch" type="button" onClick={() => playClip(0)}>
              ◉ Watch the demo film — The Many Gitas, scenes 1–4
            </button>
          </motion.div>
          <motion.div
            className="hero-stage-col"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.15 }}
          >
            <CinematicHero3D />
          </motion.div>
        </div>

        {/* Demo film player — the hero "monitor". Poster first, play on demand. */}
        <div className="demo-player" id="demo-player" ref={playerRef}>
          <div className="demo-frame">
            <video
              key={current.file}
              ref={videoRef}
              src={videoUrl(current.file)}
              poster={stillUrl(current.poster)}
              controls={started}
              preload="metadata"
              playsInline
              onEnded={playNext}
              aria-label={`Demo film clip ${clip + 1} of ${CLIPS.length}: ${current.caption}`}
            />
            {!started && (
              <button className="demo-play" type="button" onClick={() => playClip(0)} aria-label="Play the demo film">
                <span className="demo-play-icon">▶</span>
                <span>Play the demo film — 5 clips, scenes 1–4</span>
              </button>
            )}
          </div>
          <div className="demo-meta">
            <p className="demo-title">
              <b>Demo project: The Many Gitas</b> — One Krishna. Different moments. One eternal truth.
            </p>
            <p className="demo-facts">7 scenes · 64 shots · 5:00 · footage from scenes 1–4</p>
          </div>
          <div className="playlist" role="list" aria-label="Demo film clips">
            {CLIPS.map((c, i) => (
              <button
                key={c.file}
                type="button"
                role="listitem"
                className={i === clip ? "playlist-item active" : "playlist-item"}
                onClick={() => playClip(i)}
                aria-current={i === clip}
              >
                <span className="playlist-num">{i + 1}</span>
                <span className="playlist-text">
                  <b>{c.caption}</b>
                  <span>{c.scene}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Storyboard strip — real stills, real scene labels */}
      <section className="landing-section" id="storyboard">
        <h2>From the storyboard</h2>
        <p className="section-sub">
          Every frame below is a real still from the demo film, <Link href="#demo-player">The Many Gitas</Link>.
          Stills for scenes 5–7 are still being drawn, so scenes 1–4 are shown here.
        </p>
        <div className="scene-cards">
          {SCENES.map((s) => (
            <article className="card scene-card" key={s.order}>
              <img src={stillUrl(s.still)} alt={`${s.title} — ${s.stillCaption}`} loading="lazy" />
              <p className="scene-kicker">Scene {s.order} · {mmss(s.duration_s)}</p>
              <h3>{s.title}</h3>
              <p>{s.location}</p>
              <p className="scene-caption">{s.stillCaption}</p>
            </article>
          ))}
        </div>
        <div className="filmstrip" aria-label="All storyboard stills from the demo film">
          {ALL_STILLS.map((s) => (
            <figure key={s.file}>
              <img src={stillUrl(s.file)} alt={`Scene ${s.scene} — ${s.caption}`} loading="lazy" />
              <figcaption>Scene {s.scene} — {s.caption}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* Feature strip — real capabilities only */}
      <section className="landing-section" id="features">
        <h2>What the Studio does</h2>
        <div className="feature-strip">
          {FEATURES.map((f) => (
            <div className="feature-item" key={f.title}>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 3-step how it works (kept from the old landing, restyled) */}
      <section className="landing-section">
        <h2>How it works</h2>
        <div className="how">
          <div className="card">
            <div className="num">1</div>
            <h2>Tell the story</h2>
            <p>One idea, one genre, one feeling. Or paste a screenplay you already wrote.</p>
          </div>
          <div className="card">
            <div className="num">2</div>
            <h2>Say yes to the scenes</h2>
            <p>Review each scene, pick the characters and voices, choose the music.</p>
          </div>
          <div className="card">
            <div className="num">3</div>
            <h2>Watch it come together</h2>
            <p>The Studio renders in the background and tells you when it is ready.</p>
          </div>
        </div>
        <div className="notice">
          <b>Free, always.</b>
          No paid keys, no spending, no paywall. The demo movie is fully seeded —
          real screenplay, real stills, real Kokoro narration.
        </div>
        <p style={{ textAlign: "center" }}>
          <Link className="btn" href="/new">Start Creating Free</Link>
        </p>
      </section>

      <footer className="landing-footer">
        <Link href="/movies">My Movies</Link>
        <Link href="/new">New Movie</Link>
        <Link href="/settings">Settings</Link>
        <Link href="/signin">Sign In</Link>
      </footer>
    </div>
  );
}
