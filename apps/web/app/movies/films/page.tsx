/* Final Films — finished films only (Phase 1 rebuild, new page).
   Lists projects whose status is Ready. A film becomes Ready only when
   it has been rendered — no render pipeline exists yet (Weeks 6–8), so
   today this list is honestly empty, and the page says so instead of
   borrowing the demo film's preview clips as if they were a finished
   film. The demo film's real preview footage lives on the landing page. */
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AppShell from "@/app/components/AppShell";
import { ensureSeeded, getSession, readProjects } from "@/lib/store";
import type { ProjectSummary } from "@/lib/seed";
import { STATUS_LABELS, mmss, stillUrl } from "@/lib/seed";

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
        <div className="empty">
          <h2>No finished films yet</h2>
          <p>
            A film lands here once it has been rendered. Rendering arrives in
            Weeks 6–8 — until then, every film is still being written, reviewed
            or gated. The demo film&apos;s preview footage (5 clips, scenes 1–4)
            is on the landing page.
          </p>
          <Link className="btn" href="/#demo-player">Watch the demo film</Link>
          <p style={{ marginTop: 16 }}>
            <Link href="/movies">Back to My Movies</Link>
          </p>
        </div>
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
                {p.genre || "No genre yet"} · {mmss(p.runtime_target_s)} target
                {p.scene_count ? ` · ${p.scene_count} scenes · ${p.shot_count} shots` : ""}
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
