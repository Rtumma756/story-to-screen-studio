/* App shell (Phase 1 rebuild, nav re-routed in Phase 3) — directive §6 primary navigation:
   My Projects, New Film, Story & Screenplay, Storyboard, Characters,
   Scene Library, Voice & Music, Production, Final Films, Settings.
   Characters and Scene Library now point at their Phase 3 workspaces
   (/movies/[id]/characters, /movies/[id]/library); the gates wizard
   (/movies/[id]/gates) is still where approval happens and is linked
   from the workspaces. A gates page open on step 1 or 2 still lights
   the matching nav item. */

   Project-scoped items resolve to the film in the URL (/movies/[id]/…).
   Anywhere else they resolve to the last film opened on this device
   (localStorage `s2s.last-project.v1`, set whenever a film page opens);
   with no film open yet they go to /movies — the film picker — and the
   shell says so, so no nav item is ever a dead link. The sidebar film
   card is the persistent return to the project overview; its progress
   bar reads the film's real review state (accepted scenes / total).
   Desktop: fixed sidebar. Phone/tablet: sticky top bar + scrollable
   nav strip with all 10 items. The public landing (/) and /signin do
   not use this shell — they keep their own nav. */
"use client";

import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getSession, readProjects, signOut } from "@/lib/store";
import { STATUS_LABELS } from "@/lib/seed";
import { loadProjectData } from "@/lib/writing";
import { reviewSummary } from "@/lib/mockgen";

const LAST_PROJECT_KEY = "s2s.last-project.v1";

interface NavItem {
  label: string;
  group: "studio" | "film";
  href: (pid: string | null) => string;
  /** Path prefix that marks this item active (pathname match). */
  active: (pathname: string, gatesStep: number | null) => boolean;
  /** Gates step links use a plain <a> so a step change reloads the gates
      page — the gates page reads ?step= on mount (soft nav would not
      re-run its mount effect). */
  plainAnchor?: boolean;
}

const NAV: NavItem[] = [
  { label: "My Projects", group: "studio", href: () => "/movies",
    active: (p) => p === "/movies" },
  { label: "New Film", group: "studio", href: () => "/new",
    active: (p) => p === "/new" },
  { label: "Story & Screenplay", group: "film", href: (pid) => (pid ? `/movies/${pid}/story` : "/movies"),
    active: (p) => p.endsWith("/story") || p.endsWith("/review") || p.endsWith("/write") },
  { label: "Storyboard", group: "film", href: (pid) => (pid ? `/movies/${pid}/storyboard` : "/movies"),
    active: (p) => p.endsWith("/storyboard") },
  { label: "Characters", group: "film", href: (pid) => (pid ? `/movies/${pid}/characters` : "/movies"),
    active: (p, s) => p.endsWith("/characters") || (p.endsWith("/gates") && s === 1) },
  { label: "Scene Library", group: "film", href: (pid) => (pid ? `/movies/${pid}/library` : "/movies"),
    active: (p, s) => p.endsWith("/library") || (p.endsWith("/gates") && s === 2) },
  { label: "Voice & Music", group: "film", href: (pid) => (pid ? `/movies/${pid}/voices` : "/movies"),
    active: (p) => p.endsWith("/voices") },
  { label: "Production", group: "film", href: (pid) => (pid ? `/movies/${pid}/production` : "/movies"),
    active: (p) => p.endsWith("/production") },
  { label: "Final Films", group: "studio", href: () => "/movies/films",
    active: (p) => p === "/movies/films" },
  { label: "Settings", group: "studio", href: () => "/settings",
    active: (p) => p === "/settings" },
];

export default function AppShell({
  children,
  projectId,
}: {
  children: React.ReactNode;
  projectId?: string;
}) {
  const pathname = usePathname();
  const params = useParams();
  const router = useRouter();
  const [session, setSession] = useState<{ email: string; name: string } | null>(null);
  const [checked, setChecked] = useState(false);
  const [pid, setPid] = useState<string | null>(null);
  const [gatesStep, setGatesStep] = useState<number | null>(null);

  // The film in context: the URL wins (/movies/[id]/…); otherwise the
  // last film opened on this device. The gates step comes from ?step=.
  useEffect(() => {
    setSession(getSession());
    setChecked(true);
    const fromUrl = (projectId ?? (typeof params.id === "string" ? params.id : null)) || null;
    if (fromUrl) {
      try { window.localStorage.setItem(LAST_PROJECT_KEY, fromUrl); } catch { /* best-effort */ }
      setPid(fromUrl);
    } else {
      try { setPid(window.localStorage.getItem(LAST_PROJECT_KEY)); } catch { setPid(null); }
    }
    try {
      const step = new URLSearchParams(window.location.search).get("step");
      setGatesStep(step === "1" || step === "2" || step === "3" ? Number(step) : null);
    } catch { setGatesStep(null); }
  }, [projectId, params.id, pathname]);

  const project = pid ? readProjects().find((p) => p.id === pid) ?? null : null;
  // Real review progress for the film card (local data; null until the
  // film's writing data has been loaded once — then it stays cached).
  let accepted: number | null = null;
  let total: number | null = null;
  if (project) {
    try {
      const data = loadProjectData(project.id);
      if (data?.screenplay) {
        const r = reviewSummary(data.screenplay);
        accepted = r.accepted;
        total = r.total;
      }
    } catch { /* no cached writing data yet — show counts only */ }
  }

  function doSignOut() {
    signOut();
    router.replace("/signin");
  }

  const studioItems = NAV.filter((n) => n.group === "studio");
  const filmItems = NAV.filter((n) => n.group === "film");

  function renderItem(item: NavItem, key: string) {
    const isActive = item.active(pathname, gatesStep);
    const cls = "shell-nav-item";
    if (item.plainAnchor) {
      return (
        <a key={key} className={isActive ? `${cls} active` : cls} href={item.href(pid)} aria-current={isActive ? "page" : undefined}>
          {item.label}
        </a>
      );
    }
    return (
      <Link key={key} className={isActive ? `${cls} active` : cls} href={item.href(pid)} aria-current={isActive ? "page" : undefined}>
        {item.label}
      </Link>
    );
  }

  // Mobile nav strip uses the same items as compact chips.
  function renderStripItem(item: NavItem, key: string) {
    const isActive = item.active(pathname, gatesStep);
    if (item.plainAnchor) {
      return (
        <a key={key} className={isActive ? "active" : undefined} href={item.href(pid)} aria-current={isActive ? "page" : undefined}>
          {item.label}
        </a>
      );
    }
    return (
      <Link key={key} className={isActive ? "active" : undefined} href={item.href(pid)} aria-current={isActive ? "page" : undefined}>
        {item.label}
      </Link>
    );
  }

  // Sliver fix (Phase 2 nit): before the session check runs, the shell
  // used to flash its top bar + nav strip for a frame while the page
  // redirected to /signin — a transient ~14px sliver under the top bar.
  // Until the check completes, or when signed out, render a blank shell
  // (the page itself still redirects); no chrome ever flashes.
  if (!checked || !session) {
    return <div className="shell" aria-hidden="true" />;
  }

  return (
    <div className="shell">
      {/* Desktop sidebar */}
      <aside className="shell-sidebar" aria-label="Studio navigation">
        <Link className="shell-brand" href="/movies">
          <img src="/icon.svg" alt="" width={30} height={30} />
          Story Studio
        </Link>

        <nav className="shell-nav" aria-label="Studio">
          <div className="shell-nav-group">Studio</div>
          {studioItems.map((item) => renderItem(item, `d-${item.label}`))}
          <div className="shell-nav-group">This film</div>
          {filmItems.map((item) => renderItem(item, `d-${item.label}`))}
        </nav>

        {project ? (
          <div className="shell-film">
            <div className="k">This film</div>
            <div className="t">{project.title}</div>
            <span className={`pill ${project.status}`}>{STATUS_LABELS[project.status]}</span>
            {accepted !== null && total !== null && total > 0 ? (
              <>
                <div className="bar" aria-hidden="true">
                  <i style={{ width: `${(accepted / total) * 100}%` }} />
                </div>
                <p style={{ fontSize: 13, margin: "4px 0 8px" }}>
                  {accepted} of {total} scenes accepted
                </p>
              </>
            ) : (
              <p style={{ fontSize: 13, margin: "8px 0" }}>
                {project.scene_count ? `${project.scene_count} scenes · ${project.shot_count} shots` : "No screenplay yet"}
              </p>
            )}
            <Link href={`/movies/${project.id}`}>Open overview →</Link>
          </div>
        ) : (
          <div className="shell-film">
            <div className="k">This film</div>
            <p style={{ fontSize: 13, margin: "8px 0" }}>
              No film open yet — the story, storyboard, character and voice sections open the last film you worked on.
            </p>
            <Link href="/movies">Pick a film →</Link>
          </div>
        )}

        <div className="shell-user">
          <span>{session ? `Signed in as ${session.name}` : "Story Studio"}</span>
          {session ? (
            <button className="linkbtn" type="button" onClick={doSignOut}>Sign out</button>
          ) : null}
        </div>
      </aside>

      {/* Phone/tablet top bar + nav strip */}
      <header className="shell-topbar">
        <Link className="shell-brand" href="/movies">
          <img src="/icon.svg" alt="" width={30} height={30} />
          Story Studio
        </Link>
        {project ? <span className="shell-film-name">{project.title}</span> : null}
        {session ? (
          <button className="linkbtn" type="button" onClick={doSignOut}>Sign out</button>
        ) : null}
      </header>
      <nav className="shell-navstrip" aria-label="Studio">
        {NAV.map((item) => renderStripItem(item, `m-${item.label}`))}
      </nav>
      {!pid ? (
        <p className="shell-nav-note">
          Story, storyboard, character and voice sections open the last film you worked on — <Link href="/movies">pick a film</Link> to start.
        </p>
      ) : null}

      <div className="shell-main">
        <main className="page">{children}</main>
      </div>
    </div>
  );
}
