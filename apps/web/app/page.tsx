import Link from "next/link";

export default function LandingPage() {
  return (
    <main className="page">
      <div className="hero-landing">
        <p style={{ fontSize: 14, fontWeight: 700, color: "var(--accent)" }}>
          STORY-TO-SCREEN STUDIO
        </p>
        <h1>Make a movie. As easy as telling a story.</h1>
        <p>
          Type an idea or bring your own screenplay. The Studio writes the script,
          draws the scenes, casts the voices — and you just say yes.
        </p>
        <Link className="btn" href="/signin">
          Start your first movie
        </Link>
        <p style={{ marginTop: 12 }}>
          <Link href="/movies">See the demo movie — The Many Gitas</Link>
        </p>
      </div>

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
    </main>
  );
}
