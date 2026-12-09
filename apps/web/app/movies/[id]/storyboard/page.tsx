/* Storyboard Studio (Phase 3, directive §9) — the timed shot grid for
   one film, upgraded from the Phase 1 page. Per scene: number, title,
   location/environment, characters present, camera angle, shot type,
   camera movement, lighting/atmosphere, action, dialogue/narration,
   duration, visual reference, generated image/video, production status.
   A visual timeline shows every scene sized by duration; scenes can be
   reordered (the order, timeline and shots are saved); tapping a shot
   opens its inspector. Every visual here is a 2D reference still — a
   still is never presented as an interactive 3D environment. The
   interactive 3D scene preview is Phase 4 (built: a preview stage
   with Reel in a procedural set, labelled as such — the demo project
   has no scene 3D assets). */
"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AppShell from "@/app/components/AppShell";
import { CinematicLink } from "@/app/components/CinematicTransition";
import { CinematicScenePreview } from "@/app/components/viewer/CinematicScenePreview";
import { getSession, readProjects } from "@/lib/store";
import type { ProjectSummary } from "@/lib/seed";
import { mmss, stillUrl } from "@/lib/seed";
import { LIBRARY_STILLS } from "@/lib/libraries";
import {
  ensureDemoData, loadProjectData, moveScene, saveProjectData, type ProjectData,
} from "@/lib/writing";

export default function StoryboardPage() {
  const params = useParams();
  const router = useRouter();
  const id = String(params.id);
  const [project, setProject] = useState<ProjectSummary | null>(null);
  const [data, setData] = useState<ProjectData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [selectedShot, setSelectedShot] = useState<string | null>(null);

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

  function doMove(order: number, direction: -1 | 1) {
    if (!data) return;
    // Capture the title before the move; the notice names the scene's NEW
    // position (order + direction), not the stale pre-move number.
    const movedTitle = data.screenplay?.scenes.find((s) => s.order === order)?.title;
    try {
      moveScene(data, order, direction);
      persist(data);
      setNotice(`Scene ${order + direction}${movedTitle ? ` — “${movedTitle}”` : ""} moved ${direction === -1 ? "earlier" : "later"} — timeline and shots updated.`);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "That scene could not be moved.");
    }
  }

  if (loading) {
    return <AppShell projectId={id}><div className="card"><p>Opening the storyboard…</p></div></AppShell>;
  }
  if (!project) return null;

  const sp = data?.screenplay ?? null;
  const shots = sp?.shots ?? [];
  const scenes = sp?.scenes ?? [];
  const totalDuration = scenes.reduce((t, s) => t + s.duration_s, 0);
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
  const selected = selectedShot ? shots.find((s) => s.shot === selectedShot) ?? null : null;
  const selectedScene = selected ? scenes.find((s) => s.order === selected.scene) ?? null : null;

  return (
    <AppShell projectId={id}>
      <h1 style={{ marginBottom: 4 }}>Storyboard</h1>
      <p style={{ color: "var(--muted)", marginTop: 0 }}>{project.title}</p>

      {error ? <p className="error" role="alert">{error}</p> : null}
      {notice ? <div className="notice" role="status">{notice}</div> : null}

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
              <h2 style={{ margin: 0 }}>{shots.length} shots · {scenes.length} scenes · {mmss(totalDuration)}</h2>
              <span className="pill">{linked} of {shots.length} have stills</span>
            </div>
            <p>
              {linked === shots.length
                ? "Every shot links to a scene still."
                : `${shots.length - linked} shot(s) still need a scene still — link them at Gate 2.`}
              {" "}All visuals below are 2D reference stills, not interactive 3D scenes.
            </p>
            {/* Visual timeline — each scene sized by its share of the film. */}
            <div className="timeline" role="list" aria-label="Film timeline by scene">
              {scenes.map((s) => (
                <a
                  key={s.order}
                  role="listitem"
                  className="timeline-seg"
                  href={`#scene-${s.order}`}
                  style={{ flexGrow: Math.max(1, s.duration_s) }}
                  title={`Scene ${s.order} — ${s.title}, ${mmss(s.duration_s)}`}
                >
                  S{s.order}
                </a>
              ))}
            </div>
            <p style={{ fontSize: 13, color: "var(--muted)" }}>
              Timeline — tap a scene to jump to it. Scenes can be reordered below; the timeline, shot order and timings update together.
            </p>
            <div className="btnrow">
              <Link className="btn secondary" href={`/movies/${id}/review`}>Review scenes</Link>
              <Link className="btn secondary" href={`/movies/${id}/gates?step=2`}>Scene Library — Gate 2</Link>
              <CinematicLink className="btn" href={`/movies/${id}/production`} label="Entering the production floor…">
                Enter Production →
              </CinematicLink>
            </div>
          </div>

          {/* Phase 4 — 3D scene preview (preview stage, not the scene).
              One 2D still per scene, for the side-by-side reference. */}
          <CinematicScenePreview
            scenes={scenes.map((s) => {
              const firstShot = (shotsByScene.get(s.order) ?? [])[0];
              const still = firstShot ? stillFor(firstShot.scene_still_id) : { url: null, caption: "No still yet" };
              const libStill = !still.url ? LIBRARY_STILLS.find((l) => l.scene === s.order) : null;
              return {
                order: s.order,
                title: s.title,
                location: s.location || "No location set",
                stillUrl: still.url ?? (libStill ? stillUrl(libStill.file) : null),
                stillCaption: still.url ? still.caption : libStill ? libStill.caption : "No still yet",
              };
            })}
          />

          {scenes.map((scene, idx) => {
            const sceneShots = shotsByScene.get(scene.order) ?? [];
            const sceneLinked = sceneShots.filter((s) => s.scene_still_id).length;
            const speakers = [...new Set(scene.lines.map((l) => l.speaker))];
            return (
              <section key={scene.order} id={`scene-${scene.order}`} style={{ marginBottom: 24 }}>
                <div className="row between">
                  <h2 style={{ marginBottom: 4 }}>
                    Scene {scene.order} — {scene.title} · {mmss(scene.duration_s)}
                  </h2>
                  <span className="pill">{scene.review_state === "accepted" ? "Accepted" : "Needs review"}</span>
                </div>
                <p style={{ color: "var(--muted)", marginTop: 0, marginBottom: 8 }}>
                  {scene.location || "No location set"} · {sceneShots.length} shots · {sceneLinked} with stills
                </p>
                <div className="card" style={{ marginBottom: 12 }}>
                  <p style={{ fontSize: 14, margin: "2px 0" }}><b>Action:</b> {scene.visual}</p>
                  <p style={{ fontSize: 14, margin: "2px 0" }}><b>Camera:</b> {scene.camera}</p>
                  <p style={{ fontSize: 14, margin: "2px 0" }}><b>Lighting &amp; atmosphere:</b> {scene.emotion}{scene.music_sfx ? ` · Sound: ${scene.music_sfx}` : ""}</p>
                  <p style={{ fontSize: 14, margin: "2px 0" }}>
                    <b>Characters present:</b> {speakers.length ? speakers.join(", ") : "None — narration only"}
                    {` · ${scene.lines.length} lines`}
                  </p>
                  {scene.on_screen ? <p style={{ fontSize: 14, margin: "2px 0" }}><b>On screen:</b> {scene.on_screen}</p> : null}
                  {scene.transition ? <p style={{ fontSize: 14, margin: "2px 0" }}><b>Transition:</b> {scene.transition}</p> : null}
                  <div className="btnrow">
                    <button className="btn secondary small" type="button" disabled={idx === 0} onClick={() => doMove(scene.order, -1)}>
                      ↑ Move earlier
                    </button>
                    <button className="btn secondary small" type="button" disabled={idx === scenes.length - 1} onClick={() => doMove(scene.order, 1)}>
                      ↓ Move later
                    </button>
                  </div>
                </div>
                <div className="shotgrid">
                  {sceneShots.map((shot) => {
                    const still = stillFor(shot.scene_still_id);
                    return (
                      <article className="shotcard" key={shot.shot}>
                        <button
                          type="button"
                          onClick={() => setSelectedShot(selectedShot === shot.shot ? null : shot.shot)}
                          style={{ display: "block", width: "100%", padding: 0, border: "none", background: "none", textAlign: "left", cursor: "pointer" }}
                          aria-expanded={selectedShot === shot.shot}
                          aria-label={`Inspect shot ${shot.shot}`}
                        >
                          {still.url ? (
                            <img src={still.url} alt={still.caption} loading="lazy" />
                          ) : (
                            <div className="shot-missing">No still yet — link one at Gate 2</div>
                          )}
                        </button>
                        <div className="body">
                          <b>{shot.shot} · {shot.duration_s}s · {shot.type}</b>
                          <p>{shot.text || shot.note || "—"}</p>
                          <p style={{ color: "var(--muted)", fontSize: 13, marginTop: 4 }}>
                            {shot.scene_still_id ? `Still: ${still.caption}` : "No still linked"}
                            {" · "}
                            {shot.source_status === "approved" ? "Ready" : "Planned"}
                          </p>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            );
          })}

          {/* Shot inspector — the selected shot, in full. */}
          {selected && selectedScene ? (
            <div className="card" role="region" aria-label={`Shot ${selected.shot} details`}>
              <div className="row between">
                <h2 style={{ margin: 0 }}>Shot {selected.shot} — inspector</h2>
                <button className="linkbtn" type="button" onClick={() => setSelectedShot(null)}>Close</button>
              </div>
              <div className="kv">
                <div><div className="k">Scene</div><div className="v">Scene {selected.scene} — {selectedScene.title}</div></div>
                <div><div className="k">Shot type</div><div className="v">{selected.type}</div></div>
                <div><div className="k">Duration</div><div className="v">{selected.duration_s}s · starts {mmss(selected.start_s)}</div></div>
                <div><div className="k">Production status</div><div className="v">{selected.source_status === "approved" ? "Ready — still approved" : "Planned"}</div></div>
                <div><div className="k">Speaker</div><div className="v">{selected.speaker || "—"}</div></div>
                <div><div className="k">Camera</div><div className="v">{selectedScene.camera}</div></div>
              </div>
              <p><b>Dialogue / narration:</b> {selected.text || "—"}</p>
              {selected.note ? <p><b>Note:</b> {selected.note}</p> : null}
              <p>
                <b>Visual reference:</b>{" "}
                {selected.scene_still_id
                  ? `${stillFor(selected.scene_still_id).caption} — a 2D reference still. It is not an interactive 3D environment; the 3D scene preview stage is above.`
                  : "No still linked yet — link one at Gate 2."}
              </p>
              {selected.source_kind === "video" ? <p><b>Generated video:</b> this shot is planned as video, not a still.</p> : null}
              <div className="btnrow">
                <Link className="btn secondary" href={`/movies/${id}/gates?step=2`}>Link a still — Gate 2</Link>
                <Link className="btn" href={`/movies/${id}/voices`}>Voice &amp; Music →</Link>
              </div>
            </div>
          ) : null}

          <div className="btnrow">
            <Link className="btn secondary" href={`/movies/${id}`}>Back to movie</Link>
            <Link className="btn" href={`/movies/${id}/voices`}>Voice &amp; Music →</Link>
          </div>
        </>
      )}
    </AppShell>
  );
}
