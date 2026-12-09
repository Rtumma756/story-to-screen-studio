/* Storyboard — the timed shot grid for one film (Phase 1 rebuild, new page).
   Every shot in scene order with its linked scene still (or an honest
   "No still yet" tile), duration, shot type and line. Still thumbnails
   resolve exactly as the gates page does (library stills + uploads).
   Nothing here invents footage: a shot with no linked still says so,
   and the page points at Gate 2 to fix it. */
"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AppShell from "@/app/components/AppShell";
import { getSession, readProjects } from "@/lib/store";
import type { ProjectSummary } from "@/lib/seed";
import { mmss, stillUrl } from "@/lib/seed";
import { LIBRARY_STILLS } from "@/lib/libraries";
import {
  ensureDemoData, loadProjectData, type ProjectData,
} from "@/lib/writing";

export default function StoryboardPage() {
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
    return <AppShell projectId={id}><div className="card"><p>Opening the storyboard…</p></div></AppShell>;
  }
  if (!project) return null;

  const sp = data?.screenplay ?? null;
  const shots = sp?.shots ?? [];
  const shotsByScene = new Map<number, typeof shots>();
  shots.forEach((s) => {
    const list = shotsByScene.get(s.scene) ?? [];
    list.push(s);
    shotsByScene.set(s.scene, list);
  });

  // Same resolution as the gates page: library stills, then uploads.
  function stillFor(shotId: string | null | undefined): { url: string | null; caption: string } {
    if (!shotId) return { url: null, caption: "No still yet" };
    const lib = LIBRARY_STILLS.find((s) => s.id === shotId);
    if (lib) return { url: stillUrl(lib.file), caption: lib.caption };
    const up = (data?.uploads ?? []).find((u) => u.id === shotId);
    if (up) return { url: up.data_url, caption: up.name };
    return { url: null, caption: "No still yet" };
  }

  const linked = shots.filter((s) => s.scene_still_id).length;

  return (
    <AppShell projectId={id}>
      <h1 style={{ marginBottom: 4 }}>Storyboard</h1>
      <p style={{ color: "var(--muted)", marginTop: 0 }}>{project.title}</p>

      {!sp ? (
        <div className="empty">
          <h2>No screenplay yet</h2>
          <p>The storyboard is drawn from the screenplay — write one first.</p>
          <Link className="btn" href={`/movies/${id}/write`}>Write the screenplay</Link>
        </div>
      ) : (
        <>
          <div className="card">
            <div className="row between">
              <h2 style={{ margin: 0 }}>{shots.length} shots · {sp.scenes.length} scenes</h2>
              <span className="pill">{linked} of {shots.length} have stills</span>
            </div>
            <p>
              {linked === shots.length
                ? "Every shot links to a scene still."
                : `${shots.length - linked} shot(s) still need a scene still — link them at Gate 2.`}
            </p>
            <div className="btnrow">
              <Link className="btn secondary" href={`/movies/${id}/review`}>Review scenes</Link>
              <Link className="btn" href={`/movies/${id}/gates?step=2`}>Scene Library — Gate 2</Link>
            </div>
          </div>

          {sp.scenes.map((scene) => (
            <section key={scene.order} style={{ marginBottom: 24 }}>
              <h2 style={{ marginBottom: 4 }}>
                Scene {scene.order} — {scene.title} · {mmss(scene.duration_s)}
              </h2>
              <p style={{ color: "var(--muted)", marginTop: 0, marginBottom: 12 }}>
                {scene.location || "No location set"}
              </p>
              <div className="shotgrid">
                {(shotsByScene.get(scene.order) ?? []).map((shot) => {
                  const still = stillFor(shot.scene_still_id);
                  return (
                    <article className="shotcard" key={shot.shot}>
                      {still.url ? (
                        <img src={still.url} alt={still.caption} loading="lazy" />
                      ) : (
                        <div className="shot-missing">No still yet — link one at Gate 2</div>
                      )}
                      <div className="body">
                        <b>{shot.shot} · {shot.duration_s}s · {shot.type}</b>
                        <p>{shot.text || shot.note || "—"}</p>
                        <p style={{ color: "var(--muted)", fontSize: 13, marginTop: 4 }}>
                          {shot.scene_still_id ? `Still: ${still.caption}` : "No still linked"}
                        </p>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}

          {error ? <p className="error" role="alert">{error}</p> : null}

          <div className="btnrow">
            <Link className="btn secondary" href={`/movies/${id}`}>Back to movie</Link>
            <Link className="btn" href={`/movies/${id}/voices`}>Voice &amp; Music →</Link>
          </div>
        </>
      )}
    </AppShell>
  );
}
