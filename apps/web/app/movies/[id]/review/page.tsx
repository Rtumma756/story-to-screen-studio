/* Scene review — Accept, Edit inline, or Regenerate, scene by scene.
   Nothing advances until every scene is accepted: the "Continue to Gates"
   button stays disabled and names the scenes still waiting. Regenerating
   one scene never discards accepted work elsewhere. */
"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getSession, readProjects } from "@/lib/store";
import type { ProjectSummary, SeedScene } from "@/lib/seed";
import { mmss } from "@/lib/seed";
import { acceptScene, editScene, regenerateScene, reviewSummary } from "@/lib/mockgen";
import {
  ensureDemoData, loadProjectData, saveProjectData, type ProjectData,
} from "@/lib/writing";

export default function ReviewPage() {
  const params = useParams();
  const router = useRouter();
  const id = String(params.id);
  const [project, setProject] = useState<ProjectSummary | null>(null);
  const [data, setData] = useState<ProjectData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editVisual, setEditVisual] = useState("");
  const [editLines, setEditLines] = useState("");
  const [busy, setBusy] = useState("");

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

  function persist(next: ProjectData) {
    saveProjectData(id, next);
    setData({ ...next });
  }

  function doAccept(order: number) {
    if (!data?.screenplay) return;
    try {
      acceptScene(data.screenplay, order);
      persist(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "That scene could not be accepted.");
    }
  }

  function startEdit(scene: SeedScene) {
    setEditing(scene.order);
    setEditTitle(scene.title);
    setEditVisual(scene.visual);
    setEditLines(scene.lines.map((ln) => `${ln.speaker.toUpperCase()}: ${ln.text}`).join("\n"));
    setError("");
  }

  function saveEdit(order: number) {
    if (!data?.screenplay) return;
    try {
      const lines = editLines
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean)
        .map((l) => {
          const m = l.match(/^([A-Za-z][A-Za-z0-9 _.'-]{0,30}):\s*(.+)$/);
          return m
            ? { speaker: m[1].trim(), text: m[2].trim(), kind: (m[1].trim().toLowerCase() === "narrator" ? "narration" : "dialogue") as "narration" | "dialogue" }
            : { speaker: "narrator", text: l, kind: "narration" as const };
        });
      editScene(data.screenplay, order, { title: editTitle.trim() || undefined, visual: editVisual.trim(), lines });
      setEditing(null);
      persist(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "That scene could not be saved.");
    }
  }

  function doRegenerate(order: number) {
    if (!data?.screenplay) return;
    setBusy(`regen-${order}`);
    try {
      regenerateScene(data.screenplay, order, { genre: data.screenplay.genre });
      persist(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "That scene could not be regenerated.");
    } finally {
      setBusy("");
    }
  }

  if (loading) {
    return <main className="page"><div className="card"><p>Opening the review…</p></div></main>;
  }
  if (!project) return null;

  const sp = data?.screenplay ?? null;
  const review = reviewSummary(sp);
  const shotsByScene = new Map<number, number>();
  (sp?.shots ?? []).forEach((s) => shotsByScene.set(s.scene, (shotsByScene.get(s.scene) ?? 0) + 1));

  return (
    <main className="page">
      <h1 style={{ marginBottom: 4 }}>Review the screenplay</h1>
      <p style={{ color: "var(--muted)", marginTop: 0 }}>{project.title}</p>

      {!sp ? (
        <div className="empty">
          <h2>No screenplay yet</h2>
          <p>Write one first — from an idea, or import your own.</p>
          <Link className="btn" href={`/movies/${id}/write`}>Write the screenplay</Link>
        </div>
      ) : (
        <>
          <div className="card">
            <div className="row between">
              <h2 style={{ margin: 0 }}>{review.accepted} of {review.total} scenes accepted</h2>
              <span className="pill">{review.allAccepted ? "Ready for gates" : "Reviewing"}</span>
            </div>
            <div className="bar" aria-hidden="true"><i style={{ width: `${review.total ? (review.accepted / review.total) * 100 : 0}%` }} /></div>
            <p>{review.message}</p>
            {sp.mock_note ? <p style={{ fontSize: 13 }}>{sp.mock_note}</p> : null}
            {sp.source === "imported" && sp.genre_pass_notes ? (
              <p style={{ fontSize: 13 }}><b>Genre notes for {sp.genre}:</b> {sp.genre_pass_notes.join(" ")}</p>
            ) : null}
          </div>

          {sp.scenes.map((scene) => {
            const accepted = scene.review_state === "accepted";
            const isEditing = editing === scene.order;
            return (
              <details className="scene" key={scene.order} open={scene.order === 1}>
                <summary>
                  Scene {scene.order} — {scene.title} · {mmss(scene.duration_s)}
                  <span className="pill" style={{ marginLeft: "auto" }}>
                    {accepted ? "Accepted" : scene.review_state === "edited" ? "Edited — accept again" : scene.review_state === "regenerated" ? "Regenerated — accept again" : "Waiting"}
                  </span>
                </summary>
                <p style={{ color: "var(--muted)" }}>{scene.location || "No location set"} · {scene.emotion || "No feeling set"}</p>
                {isEditing ? (
                  <>
                    <div className="field">
                      <label htmlFor={`title-${scene.order}`}>Scene title</label>
                      <input id={`title-${scene.order}`} value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
                    </div>
                    <div className="field">
                      <label htmlFor={`visual-${scene.order}`}>What we see</label>
                      <textarea id={`visual-${scene.order}`} rows={3} value={editVisual} onChange={(e) => setEditVisual(e.target.value)} />
                    </div>
                    <div className="field">
                      <label htmlFor={`lines-${scene.order}`}>Lines — one per line, SPEAKER: text</label>
                      <textarea id={`lines-${scene.order}`} rows={5} value={editLines} onChange={(e) => setEditLines(e.target.value)} />
                    </div>
                    <div className="btnrow">
                      <button className="btn" onClick={() => saveEdit(scene.order)}>Save changes</button>
                      <button className="btn secondary" onClick={() => setEditing(null)}>Cancel</button>
                    </div>
                  </>
                ) : (
                  <>
                    <p>{scene.visual}</p>
                    {scene.lines.map((ln, i) => (
                      <div className="line" key={i}>
                        <div className="who">{ln.speaker}</div>
                        <div>{ln.text}</div>
                      </div>
                    ))}
                    {scene.genre_notes && scene.genre_notes.length > 0 ? (
                      <p style={{ fontSize: 13, color: "var(--muted)" }}><b>Genre notes:</b> {scene.genre_notes.join(" ")}</p>
                    ) : null}
                    <p style={{ color: "var(--muted)", fontSize: 14 }}>
                      {shotsByScene.get(scene.order) ?? 0} shots · {scene.word_count} words
                    </p>
                    <div className="btnrow">
                      {!accepted ? (
                        <button className="btn" onClick={() => doAccept(scene.order)}>Accept scene</button>
                      ) : null}
                      <button className="btn secondary" onClick={() => startEdit(scene)}>Edit</button>
                      <button
                        className="btn secondary"
                        disabled={busy === `regen-${scene.order}`}
                        onClick={() => doRegenerate(scene.order)}
                      >
                        {busy === `regen-${scene.order}` ? "Regenerating…" : "Regenerate"}
                      </button>
                    </div>
                    <p style={{ fontSize: 13, color: "var(--muted)" }}>Regenerating only changes this scene — accepted scenes stay accepted.</p>
                  </>
                )}
              </details>
            );
          })}

          {error ? <p className="error" role="alert">{error}</p> : null}

          <div className="btnrow">
            <Link className="btn secondary" href={`/movies/${id}`}>Back to movie</Link>
            {review.allAccepted ? (
              <Link className="btn" href={`/movies/${id}/gates`}>Continue to Gates</Link>
            ) : (
              <button className="btn" disabled title={review.message}>Continue to Gates</button>
            )}
          </div>
          {!review.allAccepted ? (
            <p style={{ textAlign: "center", color: "var(--muted)", fontSize: 14 }}>{review.message}</p>
          ) : null}
        </>
      )}

      <nav className="bottomnav" aria-label="Main">
        <Link href="/movies">My Movies</Link>
        <Link href="/new">New Movie</Link>
        <Link href="/settings">Settings</Link>
      </nav>
    </main>
  );
}
