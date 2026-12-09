/* Production — render plan, progress and cost (Phase 1 rebuild, new page).
   Everything here is real state, nothing is simulated: gate status from
   the film's actual data, shot counts from its screenplay, cost from its
   free tier. The render pipeline does not exist yet (Weeks 6–8), so there
   is no fake progress bar and no fake time estimate — the page says what
   is ready, what is still waiting, and what happens next. */
"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AppShell from "@/app/components/AppShell";
import { getSession, readProjects } from "@/lib/store";
import type { ProjectSummary } from "@/lib/seed";
import { STATUS_LABELS, mmss } from "@/lib/seed";
import { reviewSummary } from "@/lib/mockgen";
import {
  ensureDemoData, gateStatus, loadProjectData, type ProjectData,
} from "@/lib/writing";

export default function ProductionPage() {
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
    return <AppShell projectId={id}><div className="card"><p>Opening production…</p></div></AppShell>;
  }
  if (!project) return null;

  const sp = data?.screenplay ?? null;
  const review = reviewSummary(sp);
  const gates = data ? gateStatus(data) : null;
  const shots = sp?.shots ?? [];
  const approvedShots = shots.filter((s) => s.source_status === "approved").length;
  const plannedShots = shots.length - approvedShots;

  return (
    <AppShell projectId={id}>
      <h1 style={{ marginBottom: 4 }}>Production</h1>
      <p style={{ color: "var(--muted)", marginTop: 0 }}>{project.title}</p>

      {error ? <p className="error" role="alert">{error}</p> : null}

      <div className="card">
        <div className="row between">
          <h2 style={{ margin: 0 }}>Where this film stands</h2>
          <span className={`pill ${project.status}`}>{STATUS_LABELS[project.status]}</span>
        </div>
        <div className="kv">
          <div><div className="k">Scenes accepted</div><div className="v">{sp ? `${review.accepted} of ${review.total}` : "—"}</div></div>
          <div><div className="k">Shots</div><div className="v">{shots.length ? `${shots.length} (${approvedShots} ready · ${plannedShots} planned)` : "—"}</div></div>
          <div><div className="k">Gate 1 — Characters</div><div className="v">{gates ? (gates.gate1.approved ? "Approved" : "Not approved") : "—"}</div></div>
          <div><div className="k">Gate 2 — Scene stills</div><div className="v">{gates ? (gates.gate2.approved ? "Approved" : "Not approved") : "—"}</div></div>
          <div><div className="k">Gate 3 — Voices &amp; music</div><div className="v">Weeks 4–6</div></div>
          <div><div className="k">Runtime target</div><div className="v">{mmss(project.runtime_target_s)}</div></div>
        </div>
        <p>{gates ? gates.renderReason : "Write the screenplay first — production needs scenes and shots to check."}</p>
        {gates && !gates.allScenesAccepted ? (
          <div className="btnrow">
            <Link className="btn" href={`/movies/${id}/review`}>Finish the scene review</Link>
          </div>
        ) : null}
        {gates && gates.allScenesAccepted && !gates.gate1.approved ? (
          <div className="btnrow">
            <Link className="btn" href={`/movies/${id}/gates?step=1`}>Approve Gate 1 — characters</Link>
          </div>
        ) : null}
        {gates && gates.gate1.approved && !gates.gate2.approved ? (
          <div className="btnrow">
            <Link className="btn" href={`/movies/${id}/gates?step=2`}>Approve Gate 2 — scene stills</Link>
          </div>
        ) : null}
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Cost &amp; time plan</h2>
        <div className="kv">
          <div><div className="k">Tier</div><div className="v">Free</div></div>
          <div><div className="k">Cost so far</div><div className="v">$0</div></div>
          <div><div className="k">Render estimate</div><div className="v">Not yet available</div></div>
          <div><div className="k">Cost cap</div><div className="v">$0 — free tier</div></div>
        </div>
        <p>
          There is no render pipeline yet — it arrives in Weeks 6–8 with Budget,
          Balanced and Premium modes, a plain time-and-cost estimate before
          rendering, and a per-project cost cap. Nothing here charges anything:
          the Studio is free, always.
        </p>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Render this film</h2>
        <p>{gates ? gates.renderReason : "Rendering is locked until all three gates are approved."}</p>
        <button className="btn" disabled title={gates?.renderReason ?? "Rendering is locked until all three gates are approved."}>
          Render — locked until all three gates pass
        </button>
        <p style={{ fontSize: 13, color: "var(--muted)" }}>
          When rendering lands, each shot renders as its own job with live
          status (Queued, Drawing, Done), automatic retries for failed shots,
          and a notification when the film is ready. Edits re-render only the
          changed shots, never the whole film.
        </p>
      </div>

      <div className="btnrow">
        <Link className="btn secondary" href={`/movies/${id}`}>Back to movie</Link>
        <Link className="btn" href="/movies/films">Final Films →</Link>
      </div>
    </AppShell>
  );
}
