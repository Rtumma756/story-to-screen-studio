"use client";

/* P6 detail (TEMPLATES.md): hero visual, title + status, labelled key strip,
   short plain-language reason, accordions for the rest, sticky thumb-reach CTA. */
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AppShell from "@/app/components/AppShell";
import { getSession, loadDemoDetail, loadJson, readProjects } from "@/lib/store";
import type { ProjectSummary, SeedScreenplay, SeedShot } from "@/lib/seed";
import { STATUS_LABELS, audioUrl, mmss, stillUrl, videoUrl } from "@/lib/seed";
import { reviewSummary } from "@/lib/mockgen";
import {
  ensureDemoData, gateStatus, loadProjectData, type ProjectData,
} from "@/lib/writing";

interface VoiceOption {
  key: string;
  name: string;
  style: string;
  status: string;
  audio: string;
  cast: Record<string, { voice: string; speed: number }>;
  narration_en_s: Record<string, number>;
  narration_hi_s: Record<string, number>;
  audio_files?: Record<string, string>;
}

interface StillsFile {
  stills: { file: string; scene: number; caption: string; role: string }[];
  hero_videos: { file: string; scene: number; caption: string; role: string }[];
}

export default function ProjectDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = String(params.id);
  const [project, setProject] = useState<ProjectSummary | null>(null);
  const [screenplay, setScreenplay] = useState<SeedScreenplay | null>(null);
  const [voices, setVoices] = useState<VoiceOption[]>([]);
  const [stills, setStills] = useState<StillsFile | null>(null);
  const [pdata, setPdata] = useState<ProjectData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!getSession()) {
      router.replace("/signin");
      return;
    }
    const found = readProjects().find((p) => p.id === id);
    if (!found) {
      setError("That movie was not found.");
      setLoading(false);
      return;
    }
    setProject(found);
    if (found.id === "demo-four-gitas") {
      Promise.all([
        loadDemoDetail(),
        loadJson<{ options: VoiceOption[] }>("voice-options.json"),
        loadJson<StillsFile>("stills.json"),
        ensureDemoData(),
      ])
        .then(([sp, v, s, d]) => {
          setScreenplay(sp);
          setVoices(v.options);
          setStills(s);
          setPdata(d);
        })
        .catch(() => setError("The demo movie could not be loaded. Check your connection and try again."))
        .finally(() => setLoading(false));
    } else {
      setPdata(loadProjectData(id));
      setLoading(false);
    }
  }, [id, router]);

  if (loading) {
    return <AppShell projectId={id}><div className="card"><p>Opening the movie…</p></div></AppShell>;
  }
  if (error || !project) {
    return (
      <AppShell projectId={id}>
        <div className="empty">
          <h2>Could not open this movie</h2>
          <p>{error || "Something went wrong."}</p>
          <Link className="btn" href="/movies">Back to My Movies</Link>
        </div>
      </AppShell>
    );
  }

  const isDemo = project.id === "demo-four-gitas";
  const shotsByScene = new Map<number, SeedShot[]>();

  /* Single active playback: starting one track pauses any other, so
     narration, music and hero videos can never play over each other. */
  function pauseOtherMedia(current: HTMLAudioElement | HTMLVideoElement) {
    document.querySelectorAll<HTMLAudioElement | HTMLVideoElement>("audio, video").forEach((m) => {
      if (m !== current) m.pause();
    });
  }
  if (screenplay) {
    for (const sh of screenplay.shots) {
      const list = shotsByScene.get(sh.scene) ?? [];
      list.push(sh);
      shotsByScene.set(sh.scene, list);
    }
  }

  /* Weeks 2-4: writing + gates state for this project (demo data included). */
  const myScreenplay = pdata?.screenplay ?? (isDemo ? screenplay : null);
  const review = reviewSummary(myScreenplay);
  const gates = pdata ? gateStatus(pdata) : null;

  /* Phase 3 dashboard: production journey + resume-where-you-left-off,
     computed from the same real state. */
  const journey = [
    { name: "Story & screenplay", done: !!myScreenplay, href: `/movies/${project.id}/story` },
    { name: "Scene review", done: review.allAccepted, href: `/movies/${project.id}/review` },
    { name: "Gate 1 — characters", done: gates?.gate1.approved ?? false, href: `/movies/${project.id}/gates?step=1` },
    { name: "Gate 2 — scene stills", done: gates?.gate2.approved ?? false, href: `/movies/${project.id}/gates?step=2` },
    { name: "Gate 3 — voices & music", done: false, href: `/movies/${project.id}/voices` },
    { name: "Render", done: false, href: `/movies/${project.id}/production` },
    { name: "Final film", done: project.status === "ready", href: "/movies/films" },
  ];
  const nextStep = !myScreenplay
    ? { label: "Write the screenplay", href: `/movies/${project.id}/write`, why: "Nothing is written yet — start from an idea or import your own." }
    : !review.allAccepted
      ? { label: `Review scenes — ${review.pendingOrders.length} to go`, href: `/movies/${project.id}/review`, why: review.message }
      : !(gates?.gate1.approved)
        ? { label: "Approve Gate 1 — characters", href: `/movies/${project.id}/gates?step=1`, why: gates?.gate1.message ?? "" }
        : !(gates?.gate2.approved)
          ? { label: "Approve Gate 2 — scene stills", href: `/movies/${project.id}/gates?step=2`, why: gates?.gate2.message ?? "" }
          : { label: "Open Voice & Music — Gate 3", href: `/movies/${project.id}/voices`, why: "Gates 1 and 2 are approved. Gate 3 arrives in Weeks 4–6 — listen and compare meanwhile." };
  // Audio progress: scenes with a shipped English narration file, from
  // the voice-options data (Kokoro EN/HI ships for scenes 1–4 today).
  const narrationShipped = isDemo ? Object.keys(voices[0]?.audio_files ?? {}).length : 0;
  const audioProgress = myScreenplay ? (myScreenplay.scenes.length ? narrationShipped / myScreenplay.scenes.length : 0) : 0;

  return (
    <AppShell projectId={id}>
      {isDemo ? (
        <img className="hero" src={stillUrl("s1-3.png")} alt="The Many Gitas — a starfield with one faint golden light" />
      ) : null}
      <div className="row between">
        <h1 style={{ margin: 0, fontSize: 26 }}>{project.title}</h1>
        <span className={`pill ${project.status}`}>{STATUS_LABELS[project.status]}</span>
      </div>
      <p style={{ color: "var(--muted)" }}>
        {project.genre || "No genre yet"} · {project.tone || "No feeling set"} · {mmss(project.runtime_target_s)} target
      </p>

      <div className="kv">
        <div><div className="k">Scenes</div><div className="v">{project.scene_count || "—"}</div></div>
        <div><div className="k">Shots</div><div className="v">{project.shot_count || "—"}</div></div>
        <div><div className="k">Words</div><div className="v">{project.word_count ?? "—"}</div></div>
        <div><div className="k">Cost so far</div><div className="v">$0 — free tier</div></div>
      </div>

      {/* Phase 3 dashboard: resume where you left off + the journey. */}
      <div className="card">
        <h2 style={{ marginTop: 0 }}>Resume where you left off</h2>
        <p>{nextStep.why}</p>
        <div className="btnrow">
          <Link className="btn" href={nextStep.href}>{nextStep.label} →</Link>
        </div>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Production journey</h2>
        <ul className="journey">
          {journey.map((stage) => (
            <li key={stage.name} className={stage.done ? "done" : ""}>
              <b>{stage.done ? "✓ " : "○ "}{stage.name}</b>
              <span><Link href={stage.href}>Open →</Link></span>
            </li>
          ))}
        </ul>
        <p style={{ fontSize: 14 }}>
          {gates ? gates.renderReason : "Write the screenplay first — production needs scenes and shots to check."}
        </p>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Progress</h2>
        <p style={{ fontSize: 14, marginBottom: 4 }}>
          Storyboard — {review.accepted} of {review.total} scenes accepted
        </p>
        <div className="bar" aria-hidden="true"><i style={{ width: `${review.total ? (review.accepted / review.total) * 100 : 0}%` }} /></div>
        <p style={{ fontSize: 14, marginBottom: 4 }}>
          Audio — {narrationShipped} of {myScreenplay?.scenes.length ?? 0} scenes have narration audio
        </p>
        <div className="bar" aria-hidden="true"><i style={{ width: `${audioProgress * 100}%` }} /></div>
        <p style={{ fontSize: 14 }}>
          Render status: {project.status === "ready" ? "Ready" : "Not rendered — rendering is locked until all three gates pass, and the render pipeline arrives in Weeks 6–8."}
        </p>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Latest output</h2>
        {isDemo && stills ? (
          <p>
            {stills.hero_videos.length} hero preview clips (scenes 1–4) and {stills.stills.length} approved
            scene stills — reference media made earlier, not a finished film. Watch the clips on the{" "}
            <Link href="/#demo-player">landing page player</Link>.
          </p>
        ) : (
          <p>No output yet — the first output appears once scenes are reviewed and stills are linked.</p>
        )}
      </div>

      {!myScreenplay ? (
        <div className="empty">
          <h2>No screenplay yet</h2>
          <p>
            Write one from an idea (mock, free) or import your own screenplay —
            then review every scene and pass the gates before anything can render.
          </p>
          <Link className="btn" href={`/movies/${project.id}/write`}>Write the screenplay</Link>
        </div>
      ) : (
        <div className="card">
          <div className="row between">
            <h2 style={{ margin: 0 }}>Writing &amp; gates</h2>
            <span className="pill">{review.allAccepted ? "Reviewed" : "Reviewing"}</span>
          </div>
          <p>{review.message}</p>
          {gates ? (
            <p style={{ fontSize: 14 }}>
              Gate 1 (characters): {gates.gate1.approved ? "Approved" : gates.gate1.complete ? "Ready to approve" : "Waiting"} ·{" "}
              Gate 2 (scene stills): {gates.gate2.approved ? "Approved" : gates.gate2.complete ? "Ready to approve" : "Waiting"} ·{" "}
              Gate 3 (voices &amp; music): Weeks 4–6
            </p>
          ) : null}
          <div className="btnrow">
            <Link className="btn" href={`/movies/${project.id}/review`}>Review scenes</Link>
            <Link className="btn secondary" href={`/movies/${project.id}/gates`}>Approval gates</Link>
          </div>
          <div className="btnrow">
            <button className="btn secondary" disabled title={gates?.renderReason ?? "Rendering is locked until all three gates are approved."}>
              Render — locked until all three gates pass
            </button>
          </div>
          <p style={{ fontSize: 13, color: "var(--muted)" }}>
            No render pipeline exists yet — nothing can render before acceptance, by design.
          </p>
        </div>
      )}
      {isDemo && screenplay ? (
        <>
          <div className="notice">
            <b>Demo movie — The Many Gitas.</b>
            {screenplay.source} Reference render: {screenplay.reference_render}
          </div>

          <h2>Screenplay — {screenplay.screenplay_word_count} words, {mmss(screenplay.runtime_target_s)}</h2>
          {screenplay.scenes.map((scene) => (
            <details className="scene" key={scene.order} open={scene.order === 1}>
              <summary>
                Scene {scene.order} — {scene.title} · {mmss(scene.duration_s)}
              </summary>
              <p style={{ color: "var(--muted)" }}>{scene.location} · {scene.emotion}</p>
              <p>{scene.visual}</p>
              {scene.lines.map((ln, i) => (
                <div className="line" key={i}>
                  <div className="who">{ln.speaker}</div>
                  <div>{ln.text}</div>
                </div>
              ))}
              {scene.on_screen ? <p><b>On screen:</b> {scene.on_screen}</p> : null}
              <p style={{ color: "var(--muted)", fontSize: 14 }}>
                {(shotsByScene.get(scene.order) ?? []).length} shots ·{" "}
                {(shotsByScene.get(scene.order) ?? []).every((s) => s.source_status === "approved")
                  ? "stills approved"
                  : "stills planned — to be generated in Weeks 2–4"}
              </p>
            </details>
          ))}

          <h2>Scene stills — 11 approved</h2>
          <div className="stills">
            {(stills?.stills ?? []).map((s) => (
              <figure key={s.file}>
                <img src={stillUrl(s.file)} alt={s.caption} loading="lazy" />
                <figcaption>Scene {s.scene} — {s.caption}</figcaption>
              </figure>
            ))}
          </div>

          <h2>Voices — 3 options</h2>
          {voices.map((v) => (
            <div className="card" key={v.key}>
              <h3 style={{ margin: "0 0 4px" }}>{v.name}</h3>
              <p>{v.style}</p>
              <p style={{ fontSize: 14 }}>
                Narrator: {v.cast.narrator?.voice} · Krishna: {v.cast.krishna?.voice} · Arjuna: {v.cast.arjuna?.voice}
              </p>
              <span className="pill">{v.status === "reference" ? "Reference — real audio" : "Mock option"}</span>
            </div>
          ))}
          {voices[0]?.status === "reference" ? (
            <div className="card">
              <h3 style={{ margin: "0 0 4px" }}>Listen — English narration (Kokoro, real audio)</h3>
              <p>Scene 1 · {mmss(29.08)} · am_michael</p>
              <audio controls preload="metadata" onPlay={(e) => pauseOtherMedia(e.currentTarget)} src={audioUrl("narration-en-s1.mp3")} />
              <p>Scene 2 · {mmss(30.48)} · am_michael</p>
              <audio controls preload="metadata" onPlay={(e) => pauseOtherMedia(e.currentTarget)} src={audioUrl("narration-en-s2.mp3")} />
              <h3 style={{ margin: "16px 0 4px" }}>Listen — Hindi narration (Kokoro, real audio)</h3>
              <p>Scene 1 · {mmss(24.6)} · hm_psi</p>
              <audio controls preload="metadata" onPlay={(e) => pauseOtherMedia(e.currentTarget)} src={audioUrl("narration-hi-s1.mp3")} />
            </div>
          ) : null}

          <h2>Music — licensed, rights on file</h2>
          <div className="card">
            <h3 style={{ margin: "0 0 4px" }}>Krishna Flute — echoes_of_lumen</h3>
            <p>Pixabay Content License — verified Dec 7, 2026. Opens the film (Scenes 1–3) and returns for Scene 7.</p>
            <audio controls preload="metadata" onPlay={(e) => pauseOtherMedia(e.currentTarget)} src={audioUrl("track-scene-start-swear-on-thunder.mp3")} />
            <h3 style={{ margin: "16px 0 4px" }}>Inspiring Krishna Light — Krasnoshchok</h3>
            <p>Pixabay Content License — verified Dec 7, 2026. Carries the rising arc (Scenes 4–5).</p>
            <audio controls preload="metadata" onPlay={(e) => pauseOtherMedia(e.currentTarget)} src={audioUrl("track-buildup-inspiring-krishna-light.mp3")} />
          </div>

          <h2>Hero videos — 5 clips</h2>
          <p style={{ color: "var(--muted)" }}>
            Draft HD clips from the film, ambient sound only. Starting one
            pauses any narration or music that is playing.
          </p>
          {(stills?.hero_videos ?? []).map((v) => {
            const poster = stills?.stills.find((s) => s.scene === v.scene)?.file;
            return (
              <figure key={v.file} style={{ margin: "0 0 16px" }}>
                <video
                  controls
                  preload="metadata"
                  poster={poster ? stillUrl(poster) : undefined}
                  onPlay={(e) => pauseOtherMedia(e.currentTarget)}
                  src={videoUrl(v.file)}
                />
                <figcaption style={{ fontSize: 13, color: "var(--muted)", paddingTop: 4 }}>
                  Scene {v.scene} — {v.caption}
                  {v.role !== "Hero video" ? ` · ${v.role}` : ""}
                </figcaption>
              </figure>
            );
          })}
        </>
      ) : null}
    </AppShell>
  );
}
