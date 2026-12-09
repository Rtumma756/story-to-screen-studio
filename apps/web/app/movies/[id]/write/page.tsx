/* Write the screenplay — Mode A (mock generation) or Mode B (import).
   W4 3-step wizard (TEMPLATES.md): one question per screen, big cards,
   a single Next button. Mock generation is canned content, $0, no real LLM;
   import keeps the creator's structure and only adds genre notes.
   Save-and-resume (QA B7): the wizard draft is saved to localStorage on
   every change (same pattern as the New Movie wizard), so leaving midway
   and coming back restores the typed idea / pasted text. */
"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AppShell from "@/app/components/AppShell";
import { getSession, readProjects, writeProjects } from "@/lib/store";
import type { ProjectSummary } from "@/lib/seed";
import { mmss } from "@/lib/seed";
import { generateForProject, importForProject, loadProjectData } from "@/lib/writing";

const GENRES = ["Spiritual storytelling", "Adventure", "Comedy", "Drama", "Mythology", "Sci-fi"];
const TONES = ["Serene", "Playful", "Dramatic", "Warm"];
const RUNTIMES = [60, 180, 300, 600];

interface Draft {
  step: number;
  mode: "A" | "B";
  idea: string;
  text: string;
  genre: string;
  tone: string;
  runtime: number;
  audience: string;
}

const DRAFT_KEY_PREFIX = "s2s.write-draft.v1.";

/* A draft only counts as a draft once the user has entered something —
   a typed idea, pasted text, or progress past step 1. */
function draftHasContent(d: Draft): boolean {
  return d.idea.trim() !== "" || d.text.trim() !== "" || d.step > 1;
}

function loadDraft(id: string): Draft | null {
  try {
    const raw = window.localStorage.getItem(`${DRAFT_KEY_PREFIX}${id}`);
    return raw ? (JSON.parse(raw) as Draft) : null;
  } catch {
    return null;
  }
}

export default function WritePage() {
  const params = useParams();
  const router = useRouter();
  const id = String(params.id);
  const [project, setProject] = useState<ProjectSummary | null>(null);
  const [hasScreenplay, setHasScreenplay] = useState(false);
  const [step, setStep] = useState(1);
  const [mode, setMode] = useState<"A" | "B">("A");
  const [idea, setIdea] = useState("");
  const [text, setText] = useState("");
  const [genre, setGenre] = useState(GENRES[0]);
  const [tone, setTone] = useState(TONES[0]);
  const [runtime, setRuntime] = useState(300);
  const [audience, setAudience] = useState("General");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [resumed, setResumed] = useState(false);

  useEffect(() => {
    if (!getSession()) {
      router.replace("/signin");
      return;
    }
    const found = readProjects().find((p) => p.id === id);
    if (!found) {
      router.replace("/movies");
      return;
    }
    setProject(found);
    setMode(found.mode);
    setGenre(found.genre || GENRES[0]);
    setTone(found.tone || TONES[0]);
    setRuntime(found.runtime_target_s || 300);
    setAudience(found.audience || "General");
    const data = loadProjectData(id);
    setHasScreenplay(!!data?.screenplay);
    // Resume a saved draft, if one exists.
    const d = loadDraft(id);
    if (d) {
      if (d.mode) setMode(d.mode);
      if (d.idea) setIdea(d.idea);
      if (d.text) setText(d.text);
      if (d.genre) setGenre(d.genre);
      if (d.tone) setTone(d.tone);
      if (d.runtime) setRuntime(d.runtime);
      if (d.audience) setAudience(d.audience);
      if (d.step >= 1 && d.step <= 3) setStep(d.step);
      // Only announce a resume when the saved draft actually holds answers;
      // an empty/default draft (e.g. from merely visiting) is not a resume.
      if (draftHasContent(d)) setResumed(true);
    }
  }, [id, router]);

  // Save the draft on every change so a midway exit resumes — but only
  // once the user has entered something (never persist an empty draft).
  useEffect(() => {
    try {
      const draft: Draft = { step, mode, idea, text, genre, tone, runtime, audience };
      if (draftHasContent(draft)) {
        window.localStorage.setItem(`${DRAFT_KEY_PREFIX}${id}`, JSON.stringify(draft));
      } else {
        window.localStorage.removeItem(`${DRAFT_KEY_PREFIX}${id}`);
      }
    } catch {
      // Draft saving is best-effort; the wizard still works without it.
    }
  }, [id, step, mode, idea, text, genre, tone, runtime, audience]);

  function onFile(file: File | undefined) {
    if (!file) return;
    if (!/\.txt$|\.md$|\.fountain$/i.test(file.name) && file.type !== "text/plain") {
      setError("That file does not look like a screenplay — use a .txt, .md or .fountain file.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setText(String(reader.result || ""));
    reader.onerror = () => setError("That file could not be read. Try again, or paste the text instead.");
    reader.readAsText(file);
  }

  function next() {
    setError("");
    if (step === 1 && !mode) {
      setError("Pick how to start — an idea, or your own screenplay.");
      return;
    }
    if (step === 2 && mode === "B" && !text.trim()) {
      setError("Paste your screenplay, or upload a file, before moving on.");
      return;
    }
    setStep((s) => Math.min(3, s + 1));
  }

  function write() {
    if (!project) return;
    setBusy(true);
    setError("");
    try {
      const data = mode === "A"
        ? generateForProject(project, idea, genre, tone, runtime, audience)
        : importForProject(project, text, genre);
      const sp = data.screenplay;
      if (!sp) throw new Error("The screenplay could not be written. Try again.");
      // Keep the My Movies card in sync — one source of truth.
      const all = readProjects().map((p) =>
        p.id === project.id
          ? { ...p, genre: sp.genre, tone: sp.tone, runtime_target_s: sp.runtime_target_s, status: "gates" as const,
              scene_count: sp.scenes.length, shot_count: sp.shots.length, word_count: sp.screenplay_word_count }
          : p,
      );
      writeProjects(all);
      // The screenplay is written — the draft has served its purpose.
      try {
        window.localStorage.removeItem(`${DRAFT_KEY_PREFIX}${project.id}`);
      } catch {
        // Best-effort; a stale draft is harmless.
      }
      router.push(`/movies/${project.id}/review`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The screenplay could not be written. Try again.");
      setBusy(false);
    }
  }

  if (!project) {
    return <AppShell projectId={id}><div className="card"><p>Opening the movie…</p></div></AppShell>;
  }

  return (
    <AppShell projectId={id}>
      <h1 style={{ marginBottom: 4 }}>Write the screenplay</h1>
      <p style={{ color: "var(--muted)", marginTop: 0 }}>{project.title}</p>
      <div className="steps" aria-hidden="true">
        <div className={`step${step >= 1 ? " done" : ""}`} />
        <div className={`step${step >= 2 ? " done" : ""}`} />
        <div className={`step${step >= 3 ? " done" : ""}`} />
      </div>
      <p className="stepname">
        Step <b>{step} of 3</b> —{" "}
        {step === 1 ? "How do you want to start?" : step === 2 ? "Tell us about the story" : "Check it, then write it"}
      </p>

      {hasScreenplay ? (
        <p className="notice">
          <b>This movie already has a screenplay.</b>
          Writing again replaces it — scenes you already accepted will need accepting again.
        </p>
      ) : null}
      <p className="notice">
        <b>Mock writing — free.</b>
        Mode A writes from canned mock content ($0, no real AI yet). Mode B keeps your screenplay exactly as written and only adds genre notes.
      </p>
      {resumed ? (
        <p className="notice">
          <b>Your earlier draft was restored.</b> Pick up where you left off — nothing you typed was lost.
        </p>
      ) : null}

      {step === 1 && (
        <>
          <button className={`choice${mode === "A" ? " selected" : ""}`} onClick={() => setMode("A")}>
            <h3>Start with an idea</h3>
            <p>Type a story idea, genre and feeling. The Studio writes a screenplay and timed storyboard for you.</p>
          </button>
          <button className={`choice${mode === "B" ? " selected" : ""}`} onClick={() => setMode("B")}>
            <h3>Bring my own screenplay</h3>
            <p>Paste or upload a screenplay or storyboard. The Studio keeps your structure and adds depth and pacing for your genre.</p>
          </button>
        </>
      )}

      {step === 2 && mode === "A" && (
        <>
          <div className="field">
            <label htmlFor="idea">Your idea</label>
            <textarea
              id="idea" rows={4} value={idea} onChange={(e) => setIdea(e.target.value)}
              placeholder="e.g. A quiet monk discovers the hardest battle is inside his own mind…"
            />
            <p className="hint">One or two sentences is enough — the first line opens Scene 1.</p>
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

      {step === 2 && mode === "B" && (
        <>
          <div className="field">
            <label htmlFor="paste">Paste your screenplay</label>
            <textarea
              id="paste" rows={12} value={text} onChange={(e) => setText(e.target.value)}
              placeholder={"SCENE 1 - The Old House\nNARRATOR: The house had been empty for years.\nMARA: I am not afraid."}
            />
            <p className="hint">Scene headings (SCENE 1, INT./EXT.), speaker lines (MARA: …) and SHOT lines are recognised. Anything else becomes narration.</p>
          </div>
          <div className="field">
            <label htmlFor="upload">Or upload a file (.txt, .md, .fountain)</label>
            <input id="upload" type="file" accept=".txt,.md,.fountain,text/plain" onChange={(e) => onFile(e.target.files?.[0])} />
          </div>
          <div className="field">
            <label htmlFor="genre-b">Genre — for the depth and pacing notes</label>
            <select id="genre-b" value={genre} onChange={(e) => setGenre(e.target.value)}>
              {GENRES.map((g) => <option key={g}>{g}</option>)}
            </select>
          </div>
        </>
      )}

      {step === 3 && (
        <div className="card">
          <h2>{project.title}</h2>
          <div className="kv">
            <div><div className="k">Start</div><div className="v">{mode === "A" ? "From an idea" : "My screenplay"}</div></div>
            <div><div className="k">Genre</div><div className="v">{genre}</div></div>
            <div><div className="k">Feeling</div><div className="v">{mode === "A" ? tone : "—"}</div></div>
            <div><div className="k">Length</div><div className="v">{mode === "A" ? mmss(runtime) : "From your text"}</div></div>
            <div><div className="k">Audience</div><div className="v">{mode === "A" ? audience : "—"}</div></div>
            <div><div className="k">Cost</div><div className="v">Free — mock writing</div></div>
          </div>
          {mode === "A" && idea ? <p>“{idea}”</p> : null}
          {mode === "B" ? <p>{text.trim().split("\n").length} lines pasted — your scenes, order and words are kept as written.</p> : null}
          <p>Next you review every scene — Accept, Edit, or Regenerate — before anything else can happen.</p>
        </div>
      )}

      {error ? <p className="error" role="alert">{error}</p> : null}

      <div className="btnrow">
        {step > 1 ? <button className="btn secondary" onClick={() => setStep((s) => s - 1)}>Back</button> : null}
        {step < 3 ? (
          <button className="btn" onClick={next}>Next</button>
        ) : (
          <button className="btn" onClick={write} disabled={busy}>
            {busy ? "Writing…" : "Write the screenplay"}
          </button>
        )}
      </div>
      <p style={{ textAlign: "center", marginTop: 12 }}>
        <Link href={`/movies/${project.id}`}>Cancel — back to the movie</Link>
      </p>
    </AppShell>
  );
}
