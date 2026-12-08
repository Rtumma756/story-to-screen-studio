"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ensureSeeded, getSession, readProjects, signOut } from "@/lib/store";
import type { ProjectSummary } from "@/lib/seed";
import { STATUS_LABELS, mmss, stillUrl } from "@/lib/seed";
import { getSupabaseSession, isSupabaseConfigured, listProjectsRemote } from "@/lib/supabase";

const FILTERS = ["All", "Drafting", "Rendering", "Ready"] as const;

export default function MoviesPage() {
  const router = useRouter();
  const [session, setSession] = useState<{ email: string; name: string } | null>(null);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const s = getSession();
    if (!s) {
      router.replace("/signin");
      return;
    }
    setSession(s);
    // Supabase mode: list from the database when configured and signed in.
    // Any failure falls back to the local demo list — the page never blanks.
    const supabaseSession = isSupabaseConfigured() ? getSupabaseSession() : null;
    const remote = supabaseSession
      ? listProjectsRemote(supabaseSession).catch(() => null)
      : Promise.resolve(null);
    remote
      .then((remoteProjects) => {
        if (remoteProjects) {
          // Supabase rows carry no scene/shot counts — the counts live in
          // the on-device mirror updated by the write page (QA B8). Merge
          // them in so the cards show the real numbers on this device.
          // Full remote persistence of writing/gates data is still owed
          // (needs the API live) — this only fixes the card display.
          const local = readProjects();
          const merged = remoteProjects.map((p) => {
            const mirror = local.find((l) => l.id === p.id);
            return mirror
              ? { ...p, scene_count: mirror.scene_count ?? 0, shot_count: mirror.shot_count ?? 0,
                  word_count: mirror.word_count ?? p.word_count }
              : p;
          });
          setProjects(merged);
          setLoading(false);
          return;
        }
        return ensureSeeded().then(setProjects);
      })
      .catch(() => setError("The demo movie could not be loaded. Check your connection and try again."))
      .finally(() => setLoading(false));
  }, [router]);

  if (!session) return null;

  const visible = projects.filter((p) => {
    const hit =
      p.title.toLowerCase().includes(query.toLowerCase()) ||
      p.genre.toLowerCase().includes(query.toLowerCase());
    const statusOk = filter === "All" || STATUS_LABELS[p.status] === filter;
    return hit && statusOk;
  });

  return (
    <main className="page">
      <header className="topbar">
        <div>
          <div className="brand">
            <img src="/icon.svg" alt="" />
            Story Studio
          </div>
          <div className="hello">Hello, {session.name} — what story today?</div>
        </div>
        <button className="linkbtn" onClick={() => { signOut(); router.replace("/signin"); }}>
          Sign out
        </button>
      </header>

      <input
        className="search"
        type="search"
        placeholder="Search your movies…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        aria-label="Search your movies"
      />

      <div className="chips" role="tablist" aria-label="Filter by status">
        {FILTERS.map((f) => (
          <button
            key={f}
            className={`chip${filter === f ? " active" : ""}`}
            role="tab"
            aria-selected={filter === f}
            onClick={() => setFilter(f)}
          >
            {f}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="card"><p>Loading your movies…</p></div>
      ) : error ? (
        <div className="empty">
          <h2>Could not load movies</h2>
          <p>{error}</p>
          <button className="btn" onClick={() => window.location.reload()}>Try again</button>
        </div>
      ) : visible.length === 0 ? (
        <div className="empty">
          <h2>{projects.length === 0 ? "No movies yet" : "Nothing matches"}</h2>
          <p>
            {projects.length === 0
              ? "Your first movie is three steps away."
              : "Try a different search, or clear the filter."}
          </p>
          <Link className="btn" href="/new">New Movie</Link>
        </div>
      ) : (
        <>
          <p className="count">
            {visible.length} {visible.length === 1 ? "movie" : "movies"}
            {filter !== "All" ? ` · ${filter}` : ""}
          </p>
          {visible.map((p) => (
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
                {p.word_count ? ` · ${p.word_count} words` : ""}
              </p>
              <div className="btnrow">
                <Link className="btn" href={`/movies/${p.id}`}>
                  Open
                </Link>
              </div>
              {p.id === "demo-four-gitas" ? (
                <p style={{ marginTop: 8 }}>Demo — real screenplay, stills and Kokoro narration.</p>
              ) : null}
            </article>
          ))}
        </>
      )}

      {/* The empty state above already offers "New Movie"; a second one
          here stacked directly under it in the empty-filter case. */}
      {visible.length > 0 ? (
        <div className="btnrow">
          <Link className="btn" href="/new">+ New Movie</Link>
        </div>
      ) : null}

      <nav className="bottomnav" aria-label="Main">
        <Link href="/movies" className="active">My Movies</Link>
        <Link href="/new">New Movie</Link>
        <Link href="/settings">Settings</Link>
      </nav>
    </main>
  );
}
