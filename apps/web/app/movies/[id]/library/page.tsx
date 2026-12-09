/* Scene Library (Phase 3, directive §11) — the reusable environment
   and visual asset library, built on the existing Gate 2 Scene Library.
   The five built-in locations and eleven library stills are the same
   constants Gate 2 uses; each still shows which shots in this film
   already reuse it, so a still approved once is reused, not remade.
   Your uploads appear here too. The library is shared on this device
   (client-side constants + per-project uploads); a database-backed
   shared library is not built yet — library rows with no project have
   no RLS path yet (audit §6). */
"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AppShell from "@/app/components/AppShell";
import { getSession, readProjects } from "@/lib/store";
import type { ProjectSummary } from "@/lib/seed";
import { stillUrl } from "@/lib/seed";
import { LIBRARY_STILLS, LOCATIONS } from "@/lib/libraries";
import {
  ensureDemoData, gateStatus, loadProjectData, type ProjectData,
} from "@/lib/writing";

export default function LibraryPage() {
  const params = useParams();
  const router = useRouter();
  const id = String(params.id);
  const [project, setProject] = useState<ProjectSummary | null>(null);
  const [data, setData] = useState<ProjectData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<string>("all");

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
    return <AppShell projectId={id}><div className="card"><p>Opening the scene library…</p></div></AppShell>;
  }
  if (!project) return null;

  const sp = data?.screenplay ?? null;
  const shots = sp?.shots ?? [];
  const gates = data ? gateStatus(data) : null;
  const linked = shots.filter((s) => s.scene_still_id).length;

  // Which shots reuse each still, so reuse is visible, not assumed.
  const useOf = (stillId: string): string[] =>
    shots.filter((s) => s.scene_still_id === stillId).map((s) => s.shot);

  const visibleStills = filter === "all"
    ? LIBRARY_STILLS
    : LIBRARY_STILLS.filter((s) => s.location === filter);
  const uploads = data?.uploads ?? [];

  return (
    <AppShell projectId={id}>
      <h1 style={{ marginBottom: 4 }}>Scene Library</h1>
      <p style={{ color: "var(--muted)", marginTop: 0 }}>{project.title}</p>

      {error ? <p className="error" role="alert">{error}</p> : null}

      <div className="card">
        <div className="row between">
          <h2 style={{ margin: 0 }}>{LIBRARY_STILLS.length} library stills · {LOCATIONS.length} locations</h2>
          <span className="pill">{sp ? `${linked} of ${shots.length} shots linked` : "No screenplay yet"}</span>
        </div>
        <p>
          Every still here is a reusable 2D visual reference — a still, not a 3D environment.
          Link one to a shot and it stays linked; shots that reuse the same still are listed under it.
          {gates ? ` ${gates.gate2.message}` : ""}
        </p>
        <div className="btnrow">
          <Link className="btn secondary" href={`/movies/${id}/gates?step=2`}>Link stills at Gate 2</Link>
          <Link className="btn" href={`/movies/${id}/storyboard`}>Open Storyboard</Link>
        </div>
      </div>

      <h2>Locations &amp; environments</h2>
      {LOCATIONS.map((loc) => {
        const count = LIBRARY_STILLS.filter((s) => s.location === loc.key).length;
        const used = shots.filter((s) => {
          const scene = sp?.scenes.find((sc) => sc.order === s.scene);
          return scene?.location.toLowerCase().includes(loc.name.toLowerCase());
        }).length;
        return (
          <div className="card" key={loc.key}>
            <div className="row between">
              <h3 style={{ margin: 0 }}>{loc.name}</h3>
              <span className="pill">{count} still{count === 1 ? "" : "s"}</span>
            </div>
            <p>{loc.description}</p>
            <p style={{ fontSize: 14 }}>Mood: {loc.mood}{sp ? ` · ${used} shot${used === 1 ? "" : "s"} in this film use this setting` : ""}</p>
            <button className="btn secondary small" type="button" onClick={() => setFilter(loc.key)}>
              Show {loc.name} stills
            </button>
          </div>
        );
      })}

      <h2>Visual references — stills</h2>
      <div className="chips" role="group" aria-label="Filter stills by location">
        <button className={filter === "all" ? "chip active" : "chip"} type="button" onClick={() => setFilter("all")}>All locations</button>
        {LOCATIONS.map((loc) => (
          <button key={loc.key} className={filter === loc.key ? "chip active" : "chip"} type="button" onClick={() => setFilter(loc.key)}>
            {loc.name}
          </button>
        ))}
      </div>
      <div className="shotgrid">
        {visibleStills.map((s) => {
          const usedBy = useOf(s.id);
          return (
            <article className="shotcard" key={s.id}>
              <img src={stillUrl(s.file)} alt={s.caption} loading="lazy" />
              <div className="body">
                <b>{s.caption}</b>
                <p>Scene {s.scene} · {LOCATIONS.find((l) => l.key === s.location)?.name ?? s.location} · {s.role}</p>
                <p style={{ color: "var(--muted)", fontSize: 13, marginTop: 4 }}>
                  {usedBy.length > 0 ? `Reused by shot${usedBy.length === 1 ? "" : "s"}: ${usedBy.join(", ")}` : "Not linked to any shot in this film yet"}
                </p>
              </div>
            </article>
          );
        })}
      </div>
      {visibleStills.length === 0 ? <p style={{ color: "var(--muted)" }}>No stills for this location yet.</p> : null}

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Your uploads</h2>
        {uploads.length === 0 ? (
          <p>
            No uploads in this film yet. Uploads (still, video, voice or music, under 2&nbsp;MB) are
            added at Gate 2 and then appear here for reuse.
          </p>
        ) : (
          uploads.map((u) => (
            <p key={u.id} style={{ fontSize: 14 }}>
              <b>{u.name}</b> · {u.kind}
              {useOf(u.id).length > 0 ? ` · Reused by: ${useOf(u.id).join(", ")}` : " · Not linked to a shot yet"}
            </p>
          ))
        )}
        <div className="btnrow">
          <Link className="btn secondary" href={`/movies/${id}/gates?step=2`}>Upload at Gate 2</Link>
        </div>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>What is not here yet</h2>
        <p>
          Lighting references, textures and visual-style presets beyond the stills above are not
          built yet — lighting and atmosphere live per scene in the Storyboard (camera, mood,
          music &amp; sound). A shared cross-project library backed by the database is also not
          built yet; today the library is the built-in set plus this film&apos;s uploads, on this device.
        </p>
      </div>

      <div className="btnrow">
        <Link className="btn secondary" href={`/movies/${id}`}>Back to movie</Link>
        <Link className="btn" href={`/movies/${id}/voices`}>Voice &amp; Music →</Link>
      </div>
    </AppShell>
  );
}
