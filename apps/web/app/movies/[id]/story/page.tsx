/* Story & Screenplay Studio (Phase 3, directive §8) — the professional
   writing environment, built on the existing write/review flow.
   Concept and premise, story structure (acts are a reading aid derived
   from scene position — beginning / middle / end — not stored data),
   scene breakdown, the full screenplay with dialogue and narration,
   character voice and personality, and version history. Editing still
   happens where it already works: Write (generate/import) and Review
   (accept / edit inline / regenerate per scene). Version history is
   honest: edits in Review overwrite the working copy — no version
   snapshots are recorded yet, so there is nothing to list here. */
"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AppShell from "@/app/components/AppShell";
import { getSession, readProjects } from "@/lib/store";
import type { ProjectSummary } from "@/lib/seed";
import { mmss } from "@/lib/seed";
import { reviewSummary } from "@/lib/mockgen";
import {
  characterAppearances, ensureDemoData, loadProjectData, type ProjectData,
} from "@/lib/writing";

export default function StoryPage() {
  const params = useParams();
  const router = useRouter();
  const id = String(params.id);
  const [project, setProject] = useState<ProjectSummary | null>(null);
  const [data, setData] = useState<ProjectData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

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
    if (id === "demo-four-gitas") {
      ensureDemoData()
        .then((d) => setData(d))
        .catch(() => setError("The demo movie could not be loaded. Check your connection and try again."))
        .finally(() => setLoading(false));
    } else {
      setData(loadProjectData(id));
      setLoading(false);
    }
  }, [id, router]);

  if (loading) {
    return <AppShell projectId={id}><div className="card"><p>Opening the story studio…</p></div></AppShell>;
  }
  if (!project) return null;

  const sp = data?.screenplay ?? null;
  const review = reviewSummary(sp);
  const appearances = characterAppearances(sp);
  const scenes = sp?.scenes ?? [];
  // Acts are a reading aid: the film's scenes split into even thirds by
  // position (beginning, middle, end). They are not stored anywhere.
  // Boundaries round to the nearest scene so no act is a single scene
  // while the others hold three (7 scenes -> 2 / 3 / 2, not 3 / 1 / 3).
  const actOf = (i: number, n: number): string => {
    if (n <= 1) return "Act I";
    const first = Math.round(n / 3);
    const second = Math.round((2 * n) / 3);
    return i < first ? "Act I — Beginning" : i < second ? "Act II — Middle" : "Act III — End";
  };
  const acts = ["Act I — Beginning", "Act II — Middle", "Act III — End"];

  return (
    <AppShell projectId={id}>
      <h1 style={{ marginBottom: 4 }}>Story &amp; Screenplay</h1>
      <p style={{ color: "var(--muted)", marginTop: 0 }}>{project.title}</p>

      {error ? <p className="error" role="alert">{error}</p> : null}

      {!sp ? (
        <div className="empty">
          <h2>No screenplay yet</h2>
          <p>Start from an idea (mock generation, free) or import your own screenplay — then review every scene.</p>
          <Link className="btn" href={`/movies/${id}/write`}>Write the screenplay</Link>
        </div>
      ) : (
        <>
          {/* Concept / premise */}
          <div className="card">
            <div className="row between">
              <h2 style={{ margin: 0 }}>Concept &amp; premise</h2>
              <span className="pill">{sp.mode === "A" ? "Mode A — mock generation" : "Mode B — imported screenplay"}</span>
            </div>
            <p style={{ color: "var(--text)", fontSize: 17 }}>{sp.subtitle || sp.title}</p>
            <div className="kv">
              <div><div className="k">Genre</div><div className="v">{sp.genre || "—"}</div></div>
              <div><div className="k">Tone</div><div className="v">{sp.tone || "—"}</div></div>
              <div><div className="k">Audience</div><div className="v">{sp.audience || "—"}</div></div>
              <div><div className="k">Target runtime</div><div className="v">{mmss(sp.runtime_target_s)}</div></div>
            </div>
            <p style={{ fontSize: 14 }}>{sp.source}</p>
            {sp.mock_note ? <p style={{ fontSize: 14 }}>Mock generation — {sp.mock_note}</p> : null}
            <div className="btnrow">
              <Link className="btn secondary" href={`/movies/${id}/write`}>Rewrite / re-import</Link>
              <Link className="btn" href={`/movies/${id}/review`}>Review scenes →</Link>
            </div>
          </div>

          {/* Story structure */}
          <div className="card">
            <h2 style={{ marginTop: 0 }}>Story structure</h2>
            <p>
              {scenes.length} scenes · {sp.shots.length} shots · {sp.screenplay_word_count} words · {mmss(sp.runtime_target_s)} target.
              Acts below are a reading aid from scene position — beginning, middle, end, split into even thirds — not stored data.
            </p>
            {acts.map((act) => {
              const inAct = scenes.filter((_, i) => actOf(i, scenes.length) === act);
              if (!inAct.length) return null;
              return (
                <div key={act} style={{ marginBottom: 12 }}>
                  <h3 style={{ margin: "8px 0 4px" }}>{act}</h3>
                  {inAct.map((s) => (
                    <p key={s.order} style={{ fontSize: 14, margin: "2px 0" }}>
                      Scene {s.order} — {s.title} · {mmss(s.duration_s)} · {s.location}
                    </p>
                  ))}
                </div>
              );
            })}
            <div className="bar" aria-hidden="true"><i style={{ width: `${review.total ? (review.accepted / review.total) * 100 : 0}%` }} /></div>
            <p style={{ fontSize: 14 }}>{review.message}</p>
          </div>

          {/* Scene breakdown */}
          <h2>Scene breakdown</h2>
          {scenes.map((s) => {
            const lines = s.lines.length;
            const narration = s.lines.filter((l) => l.kind === "narration").length;
            const dialogue = lines - narration;
            return (
              <details className="scene" key={s.order}>
                <summary>
                  Scene {s.order} — {s.title} · {mmss(s.duration_s)}
                  {s.review_state === "accepted" ? " · Accepted" : " · Needs review"}
                </summary>
                <p style={{ color: "var(--muted)" }}>{s.location} · {s.emotion}</p>
                <p>{s.visual}</p>
                <p style={{ fontSize: 14, color: "var(--muted)" }}>
                  Camera: {s.camera} · {lines} lines ({narration} narration, {dialogue} dialogue) · {s.word_count} words · speech ≈ {mmss(s.estimated_speech_s)}
                </p>
                {s.music_sfx ? <p style={{ fontSize: 14 }}>Music &amp; sound: {s.music_sfx}</p> : null}
                {s.transition ? <p style={{ fontSize: 14 }}>Transition: {s.transition}</p> : null}
                {s.lines.map((ln, i) => (
                  <div className="line" key={i}>
                    <div className="who">{ln.speaker} · {ln.kind}</div>
                    <div>{ln.text}</div>
                  </div>
                ))}
                <div className="btnrow">
                  <Link className="btn secondary small" href={`/movies/${id}/review`}>Edit in Review</Link>
                  <Link className="btn secondary small" href={`/movies/${id}/storyboard`}>See in Storyboard</Link>
                </div>
              </details>
            );
          })}

          {/* Character voice & personality */}
          <div className="card">
            <h2 style={{ marginTop: 0 }}>Character voice &amp; personality</h2>
            {(data?.characters ?? []).length === 0 ? (
              <p>No characters yet — they arrive with the screenplay&apos;s cast.</p>
            ) : (
              (data?.characters ?? []).map((c) => {
                const app = appearances[c.key] ?? { scenes: [], lines: 0 };
                return (
                  <p key={c.key} style={{ fontSize: 14 }}>
                    <b>{c.name}</b> — {c.personality || c.role || "No personality note yet"}
                    {c.voice_style ? ` · Voice: ${c.voice_style}` : ""}
                    {app.lines > 0 ? ` · ${app.lines} lines in scene${app.scenes.length === 1 ? "" : "s"} ${app.scenes.join(", ")}` : " · No lines yet"}
                  </p>
                );
              })
            )}
            <div className="btnrow">
              <Link className="btn secondary" href={`/movies/${id}/characters`}>Open Character Studio</Link>
            </div>
          </div>

          {/* Version history — honest: not recorded yet */}
          <div className="card">
            <h2 style={{ marginTop: 0 }}>Version history</h2>
            <p>
              No versions are recorded yet. Editing a scene in Review overwrites the working copy —
              the screenplay is kept as one current version. Version snapshots (one saved copy per
              edit, with restore) are not built yet.
            </p>
            <p style={{ fontSize: 14 }}>
              {sp.genre_pass_notes?.length ? `Genre notes kept with this version: ${sp.genre_pass_notes.join(" ")}` : ""}
              {sp.full_text ? " The original imported text is kept with the screenplay." : ""}
            </p>
          </div>

          <div className="btnrow">
            <Link className="btn secondary" href={`/movies/${id}`}>Back to movie</Link>
            <Link className="btn" href={`/movies/${id}/storyboard`}>Storyboard →</Link>
          </div>
        </>
      )}
    </AppShell>
  );
}
