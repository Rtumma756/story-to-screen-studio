/* Production workspace (Phase 3, directive §13) — upgraded from the
   Phase 1 page. Everything here is real state, nothing is simulated:
   gate status from the film's actual data, shot counts from its
   screenplay, per-shot production status, the warnings that block
   rendering, and export readiness. The render pipeline does not exist
   yet (Weeks 6–8), so there are no jobs, no failed jobs to retry, no
   fake progress bar and no fake time estimate — the page says what is
   ready, what is still waiting, and what happens next. When jobs do
   exist, this is where retrying a failed shot without losing completed
   work will live. */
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
  const scenes = sp?.scenes ?? [];
  const approvedShots = shots.filter((s) => s.source_status === "approved").length;
  const plannedShots = shots.length - approvedShots;
  const linkedShots = shots.filter((s) => s.scene_still_id).length;

  // Production warnings — the real blockers, named one by one.
  const warnings: { text: string; href: string; label: string }[] = [];
  if (sp && !review.allAccepted) {
    warnings.push({
      text: `${review.pendingOrders.length} scene(s) still need accepting: ${review.pendingOrders.map((o) => `Scene ${o}`).join(", ")}.`,
      href: `/movies/${id}/review`, label: "Finish the scene review",
    });
  }
  if (gates && !gates.gate1.approved) {
    warnings.push({
      text: gates.gate1.complete
        ? "Gate 1 is ready to approve — every character has a locked look."
        : gates.gate1.message,
      href: `/movies/${id}/gates?step=1`, label: "Approve Gate 1 — characters",
    });
  }
  if (gates && !gates.gate2.approved) {
    warnings.push({
      text: gates.gate2.complete
        ? "Gate 2 is ready to approve — every shot links to a scene still."
        : gates.gate2.message,
      href: `/movies/${id}/gates?step=2`, label: "Approve Gate 2 — scene stills",
    });
  }
  if (gates && !gates.gate3.approved) {
    warnings.push({
      text: "Gate 3 (voices & music) cannot be approved yet — it arrives in Weeks 4–6.",
      href: `/movies/${id}/voices`, label: "See Voice & Music",
    });
  }
  if (sp && linkedShots < shots.length) {
    warnings.push({
      text: `${shots.length - linkedShots} shot(s) have no scene still linked.`,
      href: `/movies/${id}/gates?step=2`, label: "Link stills at Gate 2",
    });
  }

  const journey = [
    { name: "Story & screenplay", done: !!sp, note: sp ? `${sp.screenplay_word_count} words` : "Not written yet" },
    { name: "Scene review", done: review.allAccepted, note: sp ? `${review.accepted} of ${review.total} scenes accepted` : "—" },
    { name: "Gate 1 — characters", done: gates?.gate1.approved ?? false, note: gates?.gate1.message ?? "—" },
    { name: "Gate 2 — scene stills", done: gates?.gate2.approved ?? false, note: gates?.gate2.message ?? "—" },
    { name: "Gate 3 — voices & music", done: false, note: "Weeks 4–6" },
    { name: "Render", done: false, note: "No render pipeline yet (Weeks 6–8)" },
    { name: "Final film", done: project.status === "ready", note: project.status === "ready" ? "Ready to watch" : "Not rendered yet" },
  ];

  return (
    <AppShell projectId={id}>
      <h1 style={{ marginBottom: 4 }}>Production</h1>
      <p style={{ color: "var(--muted)", marginTop: 0 }}>{project.title}</p>

      {error ? <p className="error" role="alert">{error}</p> : null}

      {/* Production timeline — the journey, with real status per stage. */}
      <div className="card">
        <h2 style={{ marginTop: 0 }}>Production timeline</h2>
        <ul className="journey">
          {journey.map((stage) => (
            <li key={stage.name} className={stage.done ? "done" : ""}>
              <b>{stage.done ? "✓ " : "○ "}{stage.name}</b>
              <span>{stage.note}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="card">
        <div className="row between">
          <h2 style={{ margin: 0 }}>Where this film stands</h2>
          <span className={`pill ${project.status}`}>{STATUS_LABELS[project.status]}</span>
        </div>
        <div className="kv">
          <div><div className="k">Scenes accepted</div><div className="v">{sp ? `${review.accepted} of ${review.total}` : "—"}</div></div>
          <div><div className="k">Shots</div><div className="v">{shots.length ? `${shots.length} (${approvedShots} ready · ${plannedShots} planned)` : "—"}</div></div>
          <div><div className="k">Stills linked</div><div className="v">{shots.length ? `${linkedShots} of ${shots.length}` : "—"}</div></div>
          <div><div className="k">Gate 1 — Characters</div><div className="v">{gates ? (gates.gate1.approved ? "Approved" : "Not approved") : "—"}</div></div>
          <div><div className="k">Gate 2 — Scene stills</div><div className="v">{gates ? (gates.gate2.approved ? "Approved" : "Not approved") : "—"}</div></div>
          <div><div className="k">Gate 3 — Voices &amp; music</div><div className="v">Weeks 4–6</div></div>
          <div><div className="k">Runtime target</div><div className="v">{mmss(project.runtime_target_s)}</div></div>
        </div>
        <p>{gates ? gates.renderReason : "Write the screenplay first — production needs scenes and shots to check."}</p>
      </div>

      {/* Production warnings — what needs attention, with the next step. */}
      <div className="card">
        <h2 style={{ marginTop: 0 }}>Production warnings — {warnings.length === 0 ? "none" : warnings.length}</h2>
        {warnings.length === 0 ? (
          <p>Nothing is blocking this film. (That also means the gates are approved — rendering still waits for the pipeline.)</p>
        ) : (
          warnings.map((w, i) => (
            <div key={i} style={{ marginBottom: 12 }}>
              <p style={{ margin: "4px 0" }}>{w.text}</p>
              <Link className="btn secondary small" href={w.href}>{w.label}</Link>
            </div>
          ))
        )}
      </div>

      {/* Generation status, per shot — ready vs still waiting. */}
      <h2>Generation status — per shot</h2>
      {!sp ? (
        <div className="card"><p>No screenplay yet — there are no shots to track.</p></div>
      ) : (
        scenes.map((scene) => {
          const sceneShots = shots.filter((s) => s.scene === scene.order);
          const ready = sceneShots.filter((s) => s.scene_still_id).length;
          return (
            <div className="card" key={scene.order}>
              <div className="row between">
                <h3 style={{ margin: 0 }}>Scene {scene.order} — {scene.title}</h3>
                <span className="pill">{ready} of {sceneShots.length} ready</span>
              </div>
              {sceneShots.map((s) => (
                <p key={s.shot} style={{ fontSize: 14, margin: "4px 0" }}>
                  <b>{s.shot}</b> · {s.type} · {s.duration_s}s ·{" "}
                  {s.scene_still_id ? "Still linked — ready" : "Awaiting visual asset"}
                  {s.source_status === "approved" ? " · Approved" : " · Planned"}
                </p>
              ))}
            </div>
          );
        })
      )}

      {/* Jobs — none exist yet, honestly. */}
      <div className="card">
        <h2 style={{ marginTop: 0 }}>Render jobs</h2>
        <p>
          No jobs have run for this film. There is no render pipeline yet — it arrives in Weeks 6–8
          with one job per shot, live status (Queued, Drawing, Done), automatic retries for failed
          shots, and a notification when the film is ready. Because no job has ever failed, there is
          nothing to retry here — retry controls will appear next to a failed job when one exists,
          and retrying will never lose completed work.
        </p>
        <h2 style={{ marginTop: 16 }}>Failed jobs — none</h2>
        <p>No failed operations. The demo film&apos;s 5 hero clips and 11 stills are reference media made earlier, not render jobs.</p>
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

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Export readiness</h2>
        <ul className="journey">
          <li className={sp ? "done" : ""}><b>{sp ? "✓ " : "○ "}Screenplay</b><span>{sp ? `${sp.screenplay_word_count} words` : "Not written yet"}</span></li>
          <li className={shots.length > 0 && linkedShots === shots.length ? "done" : ""}><b>{shots.length > 0 && linkedShots === shots.length ? "✓ " : "○ "}Scene stills for every shot</b><span>{shots.length ? `${linkedShots} of ${shots.length} linked` : "—"}</span></li>
          <li><b>○ Narration audio</b><span>{project.id === "demo-four-gitas" ? "Kokoro EN/HI, scenes 1–4 shipped" : "No narration recorded yet"}</span></li>
          <li><b>○ Rendered film</b><span>No render pipeline yet — export (MP4, stems, subtitles) arrives with it</span></li>
        </ul>
      </div>

      <div className="btnrow">
        <Link className="btn secondary" href={`/movies/${id}`}>Back to movie</Link>
        <Link className="btn" href="/movies/films">Final Films →</Link>
      </div>
    </AppShell>
  );
}
