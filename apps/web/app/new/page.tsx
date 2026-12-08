"use client";

/* W4 3-step wizard (TEMPLATES.md): one question per screen, big cards,
   a single Next button, step indicator naming the current step. */
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { addProject, getSession } from "@/lib/store";
import type { ProjectSummary } from "@/lib/seed";

const GENRES = ["Spiritual storytelling", "Adventure", "Comedy", "Drama", "Mythology", "Sci-fi"];
const TONES = ["Serene", "Playful", "Dramatic", "Warm"];
const RUNTIMES = [60, 180, 300, 600];

export default function NewMoviePage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [mode, setMode] = useState<"A" | "B" | null>(null);
  const [title, setTitle] = useState("");
  const [genre, setGenre] = useState(GENRES[0]);
  const [tone, setTone] = useState(TONES[0]);
  const [runtime, setRuntime] = useState(300);
  const [audience, setAudience] = useState("General");
  const [idea, setIdea] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!getSession()) router.replace("/signin");
  }, [router]);

  function next() {
    setError("");
    if (step === 1 && !mode) {
      setError("Pick how to start — an idea, or your own screenplay.");
      return;
    }
    if (step === 2 && !title.trim()) {
      setError("Give the movie a title.");
      return;
    }
    setStep((s) => Math.min(3, s + 1));
  }

  function create() {
    setBusy(true);
    const p: ProjectSummary = {
      id: `proj-${Date.now().toString(36)}`,
      title: title.trim(),
      mode: mode || "A",
      genre,
      tone,
      runtime_target_s: runtime,
      audience,
      status: "drafting",
      tier: "free",
      scene_count: 0,
      shot_count: 0,
      created_at: new Date().toISOString(),
    };
    addProject(p);
    router.push(`/movies/${p.id}`);
  }

  return (
    <main className="page">
      <h1 style={{ marginBottom: 4 }}>New Movie</h1>
      <div className="steps" aria-hidden="true">
        <div className={`step${step >= 1 ? " done" : ""}`} />
        <div className={`step${step >= 2 ? " done" : ""}`} />
        <div className={`step${step >= 3 ? " done" : ""}`} />
      </div>
      <p className="stepname">
        Step <b>{step} of 3</b> —{" "}
        {step === 1 ? "How do you want to start?" : step === 2 ? "Tell us about the story" : "Check it, then create it"}
      </p>

      {step === 1 && (
        <>
          <button className={`choice${mode === "A" ? " selected" : ""}`} onClick={() => setMode("A")}>
            <h3>Start with an idea</h3>
            <p>Type a story idea, genre and feeling. The Studio writes the screenplay for you.</p>
          </button>
          <button className={`choice${mode === "B" ? " selected" : ""}`} onClick={() => setMode("B")}>
            <h3>Bring my own screenplay</h3>
            <p>Paste or upload a screenplay. The Studio keeps your structure and adds depth and pacing.</p>
          </button>
          <div className="field" style={{ marginTop: 16 }}>
            <label htmlFor="idea">Your idea {mode === "B" ? "(or paste the first lines)" : ""}</label>
            <textarea
              id="idea"
              rows={3}
              placeholder="e.g. A quiet monk discovers the hardest battle is inside his own mind…"
              value={idea}
              onChange={(e) => setIdea(e.target.value)}
            />
          </div>
        </>
      )}

      {step === 2 && (
        <>
          <div className="field">
            <label htmlFor="title">Movie title</label>
            <input id="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. The River of Light" />
          </div>
          <div className="field">
            <label htmlFor="genre">Genre</label>
            <select id="genre" value={genre} onChange={(e) => setGenre(e.target.value)}>
              {GENRES.map((g) => <option key={g}>{g}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="tone">Feeling</label>
            <select id="tone" value={tone} onChange={(e) => setTone(e.target.value)}>
              {TONES.map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="runtime">How long?</label>
            <select id="runtime" value={runtime} onChange={(e) => setRuntime(Number(e.target.value))}>
              {RUNTIMES.map((r) => <option key={r} value={r}>{r / 60} minute{r === 60 ? "" : "s"}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="audience">Who is it for?</label>
            <select id="audience" value={audience} onChange={(e) => setAudience(e.target.value)}>
              {["General", "Children", "Families", "Adults"].map((a) => <option key={a}>{a}</option>)}
            </select>
          </div>
        </>
      )}

      {step === 3 && (
        <div className="card">
          <h2>{title || "Untitled movie"}</h2>
          <div className="kv">
            <div><div className="k">Start</div><div className="v">{mode === "A" ? "From an idea" : "My screenplay"}</div></div>
            <div><div className="k">Genre</div><div className="v">{genre}</div></div>
            <div><div className="k">Feeling</div><div className="v">{tone}</div></div>
            <div><div className="k">Length</div><div className="v">{runtime / 60} min</div></div>
            <div><div className="k">Audience</div><div className="v">{audience}</div></div>
            <div><div className="k">Cost</div><div className="v">Free — mock generation</div></div>
          </div>
          {idea ? <p>“{idea}”</p> : null}
          <p>Screenplay writing lands in Weeks 2–4. For now the project is created as a draft you can open.</p>
        </div>
      )}

      {error ? <p className="error" role="alert">{error}</p> : null}

      <div className="btnrow">
        {step > 1 ? (
          <button className="btn secondary" onClick={() => setStep((s) => s - 1)}>Back</button>
        ) : null}
        {step < 3 ? (
          <button className="btn" onClick={next}>Next</button>
        ) : (
          <button className="btn" onClick={create} disabled={busy}>
            {busy ? "Creating…" : "Create movie"}
          </button>
        )}
      </div>
      <p style={{ textAlign: "center", marginTop: 12 }}>
        <a href="/movies">Cancel — back to My Movies</a>
      </p>
    </main>
  );
}
