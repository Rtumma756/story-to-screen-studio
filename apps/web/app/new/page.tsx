"use client";

/* W4 3-step wizard (TEMPLATES.md): one question per screen, big cards,
   a single Next button, step indicator naming the current step. */
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AppShell from "@/app/components/AppShell";
import { EntranceMotion } from "@/app/components/CinematicTransition";
import { addProject, getSession } from "@/lib/store";
import type { ProjectSummary } from "@/lib/seed";
import { createProjectRemote, getSupabaseSession, isSupabaseConfigured } from "@/lib/supabase";

const GENRES = ["Spiritual storytelling", "Adventure", "Comedy", "Drama", "Mythology", "Sci-fi"];
const TONES = ["Serene", "Playful", "Dramatic", "Warm"];
const RUNTIMES = [60, 180, 300, 600];

/* Save-and-resume (B5, partial): the wizard draft is saved to localStorage
   on every change, so leaving midway and coming back resumes it. Step 2
   still holds its 5 short fields — splitting it into more screens would
   break the W4 3-step wizard pattern (TEMPLATES.md), and the fields are all
   short selects with defaults. */
const DRAFT_KEY = "s2s.new-draft.v1";

/* A draft only counts as a draft once the user has entered something.
   Defaults (no mode, empty title/idea, default selects) are not content:
   writing them on mount created the B6 phantom "Draft resumed" notice. */
const DEFAULT_DRAFT: Draft = {
  step: 1,
  mode: null,
  title: "",
  genre: GENRES[0],
  tone: TONES[0],
  runtime: 300,
  audience: "General",
  idea: "",
};

function draftHasContent(d: Draft): boolean {
  return (
    d.mode !== null ||
    d.title.trim() !== "" ||
    d.idea.trim() !== "" ||
    d.genre !== DEFAULT_DRAFT.genre ||
    d.tone !== DEFAULT_DRAFT.tone ||
    d.runtime !== DEFAULT_DRAFT.runtime ||
    d.audience !== DEFAULT_DRAFT.audience
  );
}

interface Draft {
  step: number;
  mode: "A" | "B" | null;
  title: string;
  genre: string;
  tone: string;
  runtime: number;
  audience: string;
  idea: string;
}

function loadDraft(): Draft | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    return raw ? (JSON.parse(raw) as Draft) : null;
  } catch {
    return null;
  }
}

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
  const [resumed, setResumed] = useState(false);

  useEffect(() => {
    if (!getSession()) router.replace("/signin?next=/new");
  }, [router]);

  // Resume a saved draft, if one exists.
  useEffect(() => {
    const d = loadDraft();
    if (!d) return;
    if (d.mode) setMode(d.mode);
    if (d.title) setTitle(d.title);
    if (d.genre) setGenre(d.genre);
    if (d.tone) setTone(d.tone);
    if (d.runtime) setRuntime(d.runtime);
    if (d.audience) setAudience(d.audience);
    if (d.idea) setIdea(d.idea);
    if (d.step >= 1 && d.step <= 3) setStep(d.step);
    // Only announce a resume when the saved draft actually holds answers;
    // an empty/default draft (e.g. from merely visiting) is not a resume.
    if (draftHasContent(d)) setResumed(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Save the draft on every change so a midway exit resumes — but only
  // once the user has entered something (B6: never persist an empty draft).
  useEffect(() => {
    try {
      const draft: Draft = { step, mode, title, genre, tone, runtime, audience, idea };
      if (draftHasContent(draft)) {
        window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
      } else {
        window.localStorage.removeItem(DRAFT_KEY);
      }
    } catch {
      // Draft saving is best-effort; the wizard still works without it.
    }
  }, [step, mode, title, genre, tone, runtime, audience, idea]);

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

  async function create() {
    setBusy(true);
    setError("");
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
    // Supabase mode: create in the database. The summary is mirrored to
    // localStorage so the write/review/gates pages (which run on local
    // project data in this phase) can open it; My Movies itself lists
    // from the database. Demo mode: local only, as before.
    const supabaseSession = isSupabaseConfigured() ? getSupabaseSession() : null;
    let projectId = p.id;
    if (supabaseSession) {
      try {
        const remote = await createProjectRemote(supabaseSession, {
          title: p.title, mode: p.mode, genre, tone,
          runtime_target_s: runtime, audience,
        });
        projectId = remote.id;
        addProject({ ...remote, scene_count: 0, shot_count: 0 });
      } catch (e) {
        setError(e instanceof Error ? e.message : "The movie could not be created. Try again.");
        setBusy(false);
        return;
      }
    } else {
      addProject(p);
    }
    try {
      window.localStorage.removeItem(DRAFT_KEY);
    } catch {
      // ignore
    }
    // Next step is writing: the write page offers Mode A (mock, free) or
    // Mode B (import your own screenplay).
    router.push(`/movies/${projectId}/write`);
  }

  return (
    <AppShell>
      {/* Phase 4 (§15 B): the Create Your Film entrance — the wizard
          fades/slides in (nothing when reduced motion is on). */}
      <EntranceMotion>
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
      {resumed ? (
        <p className="notice" style={{ marginBottom: 16 }}>
          <b>Draft resumed.</b> Your answers from last time were saved on this
          device — pick up where you left off.
        </p>
      ) : (
        <p style={{ color: "var(--muted)", fontSize: 13, margin: "0 0 16px" }}>
          Your answers save on this device as you go — you can leave and come back to finish.
        </p>
      )}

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
          <p>Next: write the screenplay — from your idea (mock, free) or by importing your own — then review every scene.</p>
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
        {/* Cancel keeps the draft: the page promises answers save as you go
            and can be resumed, so leaving via Cancel must not discard them.
            Creating the movie is what clears the draft. */}
        <a href="/movies">Cancel — back to My Movies</a>
      </p>
      </EntranceMotion>
    </AppShell>
  );
}
