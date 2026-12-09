/* Final Films (Phase 3, directive §14) — the cinema-style viewing
   experience, upgraded from the Phase 1 page. A finished film gets a
   large player card with title, synopsis, duration and format,
   full-screen and playback controls, and export/download and sharing
   where they are supported. Today it is honestly empty: no film has
   been rendered — no render pipeline exists yet (Weeks 6–8) — so the
   page says so, shows where every film stands and what its next step
   is, and points at the demo film's real preview footage on the
   landing page. It never borrows preview clips as if they were a
   finished film. */
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AppShell from "@/app/components/AppShell";
import { ensureSeeded, getSession, readProjects } from "@/lib/store";
import type { ProjectSummary } from "@/lib/seed";
import { STATUS_LABELS, mmss, stillUrl } from "@/lib/seed";
import { reviewSummary } from "@/lib/mockgen";
import { loadProjectData } from "@/lib/writing";

export default function FinalFilmsPage() {
  const router = useRouter();
  const [session, setSession] = useState<{ email: string; name: string } | null>(null);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const s = getSession();
    if (!s) {
      router.replace("/signin");
      return;
    }
    setSession(s);
    ensureSeeded()
      .then(setProjects)
      .catch(() => setError("Your films could not be loaded. Check your connection and try again."))
      .finally(() => setLoading(false));
  }, [router]);

  if (!session) return null;

  const ready = projects.filter((p) => p.status === "ready");

  // Where each unfinished film stands, and its honest next step.
  function nextStepFor(p: ProjectSummary): { label: string; href: string } {
    try {
      const d = loadProjectData(p.id);
      const sp = d?.screenplay ?? null;
      if (!sp) return { label: "Write the screenplay", href: `/movies/${p.id}/write` };
      const review = reviewSummary(sp);
      if (!review.allAccepted) return { label: `Review scenes — ${review.pendingOrders.length} to go`, href: `/movies/${p.id}/review` };
      return { label: "Continue at the gates", href: `/movies/${p.id}/gates` };
    } catch {
      return { label: "Open the film", href: `/movies/${p.id}` };
    }
  }

  return (
    <AppShell>
      <h1 style={{ marginBottom: 4 }}>Final Films</h1>
      <p style={{ color: "var(--muted)", marginTop: 0 }}>Finished films, ready to watch and share.</p>

      {loading ? (
        <div className="card"><p>Loading your finished films…</p></div>
      ) : error ? (
        <div className="empty">
          <h2>Could not load films</h2>
          <p>{error}</p>
          <button className="btn" onClick={() => window.location.reload()}>Try again</button>
        </div>
      ) : ready.length === 0 ? (
        <>
          <div className="empty">
            <h2>No finished films yet</h2>
            <p>
              A film lands here once it has been rendered. Rendering arrives in
              Weeks 6–8 — until then, every film is still being written, reviewed
              or gated. Nothing here is a finished film, and nothing pretends to be one.
            </p>
          </div>

          <h2>Where your films stand</h2>
          {projects.map((p) => {
            const next = nextStepFor(p);
            return (
              <div className="card" key={p.id}>
                <div className="row between">
                  <h3 className="title" style={{ margin: 0 }}>{p.title}</h3>
                  <span className={`pill ${p.status}`}>{STATUS_LABELS[p.status]}</span>
                </div>
                <p>
                  {p.genre || "No genre yet"} · {mmss(p.runtime_target_s)} target
                  {p.scene_count ? ` · ${p.scene_count} scenes · ${p.shot_count} shots` : ""}
                </p>
                <div className="btnrow">
                  <Link className="btn secondary" href={`/movies/${p.id}`}>Open film</Link>
                  <Link className="btn" href={next.href}>{next.label} →</Link>
                </div>
              </div>
            );
          })}

          <div className="card">
            <img className="thumb" src={stillUrl("s1-3.png")} alt="The Many Gitas — a starfield with one faint golden light" />
            <h2 style={{ marginTop: 0 }}>Meanwhile — watch the demo film&apos;s previews</h2>
            <p>
              The Many Gitas has 5 hero preview clips (scenes 1–4) with ambient sound, on the
              landing page player — preview footage, not a finished film. Full-screen and
              playback controls live on that player; finished films will get the same player here.
            </p>
            <div className="btnrow">
              <Link className="btn" href="/#demo-player">Watch the demo film</Link>
            </div>
            <p style={{ fontSize: 14 }}>
              Export, download and sharing arrive with the render pipeline — a finished film will
              offer MP4, separate stems (voice, music, effects), SRT subtitles, and a share link.
            </p>
          </div>
        </>
      ) : (
        <>
          <p className="count">
            {ready.length} {ready.length === 1 ? "finished film" : "finished films"}
          </p>
          {ready.map((p) => (
            <article className="card" key={p.id}>
              {p.id === "demo-four-gitas" ? (
                <img className="thumb" src={stillUrl("s1-3.png")} alt="The Many Gitas — a starfield with one faint golden light" />
              ) : null}
              <div className="row between">
                <h2 className="title">{p.title}</h2>
                <span className={`pill ${p.status}`}>{STATUS_LABELS[p.status]}</span>
              </div>
              <p>
                {p.genre || "No genre yet"} · {mmss(p.runtime_target_s)} · {p.scene_count ? `${p.scene_count} scenes · ${p.shot_count} shots` : ""}
              </p>
              <p style={{ fontSize: 14 }}>
                Format: MP4 (when rendered). Export and sharing arrive with the render pipeline —
                no finished file is attached to this film yet.
              </p>
              <div className="btnrow">
                <Link className="btn" href={`/movies/${p.id}`}>Open</Link>
              </div>
            </article>
          ))}
        </>
      )}
    </AppShell>
  );
}
