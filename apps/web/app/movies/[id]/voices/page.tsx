/* Voice & Music — Gate 3's home (Phase 1 rebuild, new page).
   Shows the real state: the three voice-over options and the licensed
   music library, with real audio where it exists (the demo film's Kokoro
   narration and licensed tracks), and the Gate 3 status. Choosing and
   approving a voice or a track is Gate 3 work — it arrives in Weeks 4–6,
   so the pick buttons are honestly disabled, never fake. One track plays
   at a time: starting one pauses any other. */
"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AppShell from "@/app/components/AppShell";
import { getSession, loadJson, readProjects } from "@/lib/store";
import type { ProjectSummary } from "@/lib/seed";
import { audioUrl, mmss } from "@/lib/seed";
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
}

interface MusicTrack {
  key: string;
  title: string;
  artist: string;
  source: string;
  licence: string;
  licence_status: string;
  duration_s: number;
  file: string | null;
  character: string;
  role: string;
}

export default function VoicesPage() {
  const params = useParams();
  const router = useRouter();
  const id = String(params.id);
  const [project, setProject] = useState<ProjectSummary | null>(null);
  const [data, setData] = useState<ProjectData | null>(null);
  const [voices, setVoices] = useState<VoiceOption[]>([]);
  const [voiceNotes, setVoiceNotes] = useState("");
  const [tracks, setTracks] = useState<MusicTrack[]>([]);
  const [perScene, setPerScene] = useState<Record<string, string>>({});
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
    const dataP = id === "demo-four-gitas" ? ensureDemoData() : Promise.resolve(loadProjectData(id));
    Promise.all([
      dataP,
      loadJson<{ options: VoiceOption[]; notes?: string }>("voice-options.json"),
      loadJson<{ tracks: MusicTrack[]; per_scene_reason?: Record<string, string> }>("music.json"),
    ])
      .then(([d, v, m]) => {
        setData(d);
        setVoices(v.options);
        setVoiceNotes(v.notes ?? "");
        setTracks(m.tracks);
        setPerScene(m.per_scene_reason ?? {});
      })
      .catch(() => setError("Voice and music could not be loaded. Check your connection and try again."))
      .finally(() => setLoading(false));
  }, [id, router]);

  function pauseOtherMedia(current: HTMLAudioElement) {
    document.querySelectorAll<HTMLAudioElement | HTMLVideoElement>("audio, video").forEach((m) => {
      if (m !== current) m.pause();
    });
  }

  if (loading) {
    return <AppShell projectId={id}><div className="card"><p>Opening voice &amp; music…</p></div></AppShell>;
  }
  if (!project) return null;

  const isDemo = project.id === "demo-four-gitas";
  const gates = data ? gateStatus(data) : null;

  return (
    <AppShell projectId={id}>
      <h1 style={{ marginBottom: 4 }}>Voice &amp; Music</h1>
      <p style={{ color: "var(--muted)", marginTop: 0 }}>{project.title}</p>

      {error ? <p className="error" role="alert">{error}</p> : null}

      <div className="card">
        <div className="row between">
          <h2 style={{ margin: 0 }}>Gate 3 — Dialogue and music</h2>
          <span className="pill">Weeks 4–6</span>
        </div>
        <p>{gates ? gates.gate3.message : "Write the screenplay first — Gate 3 needs scenes and shots to check."}</p>
        <p style={{ fontSize: 14 }}>
          Picking a voice and a track for each scene — and approving them — is Gate 3 work.
          Until it lands, listen below and compare; nothing here is presented as chosen.
        </p>
      </div>

      <h2>Voice-over options — 3</h2>
      {voiceNotes ? <p style={{ color: "var(--muted)" }}>{voiceNotes}</p> : null}
      {voices.map((v) => (
        <div className="card" key={v.key}>
          <div className="row between">
            <h3 style={{ margin: 0 }}>{v.name}</h3>
            <span className="pill">{v.status === "reference" ? "Reference — real audio" : "Mock option"}</span>
          </div>
          <p>{v.style}</p>
          <p style={{ fontSize: 14 }}>
            Narrator: {v.cast.narrator?.voice} · Krishna: {v.cast.krishna?.voice} · Arjuna: {v.cast.arjuna?.voice}
          </p>
          <button className="btn secondary" disabled title="Voice choices are approved at Gate 3, which arrives in Weeks 4–6.">
            Choose this voice — Gate 3
          </button>
        </div>
      ))}
      {isDemo && voices[0]?.status === "reference" ? (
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
      ) : (
        <p style={{ color: "var(--muted)", fontSize: 14 }}>
          No narration is recorded for this film yet. Hear the reference cast on the demo film,{" "}
          <Link href="/movies/demo-four-gitas">The Many Gitas</Link>.
        </p>
      )}

      <h2>Music — licensed library</h2>
      {tracks.map((t) => (
        <div className="card" key={t.key}>
          <div className="row between">
            <h3 style={{ margin: 0 }}>{t.title} — {t.artist}</h3>
            <span className="pill">{t.licence}</span>
          </div>
          <p>{t.character}</p>
          <p style={{ fontSize: 14 }}>{t.role}</p>
          <p style={{ fontSize: 13, color: "var(--muted)" }}>
            {t.source} · {t.licence_status} · {mmss(t.duration_s)}
          </p>
          {t.file ? (
            <audio controls preload="metadata" onPlay={(e) => pauseOtherMedia(e.currentTarget)} src={audioUrl(t.file)} />
          ) : (
            <p style={{ fontSize: 14, color: "var(--muted)" }}>No audio file shipped for this track — it is kept aside as an alternate.</p>
          )}
          <button className="btn secondary" disabled title="Music choices are approved at Gate 3, which arrives in Weeks 4–6.">
            Choose this track — Gate 3
          </button>
        </div>
      ))}
      {isDemo ? (
        <div className="card">
          <h3 style={{ margin: "0 0 8px" }}>Why this music, scene by scene</h3>
          {Object.entries(perScene).map(([scene, reason]) => (
            <p key={scene} style={{ fontSize: 14 }}>
              <b>Scene {scene}:</b> {reason}
            </p>
          ))}
        </div>
      ) : (
        <p style={{ color: "var(--muted)", fontSize: 14 }}>
          Per-scene music reasons are written for the demo film —{" "}
          <Link href="/movies/demo-four-gitas">The Many Gitas</Link> shows how the choice is explained.
        </p>
      )}

      <div className="btnrow">
        <Link className="btn secondary" href={`/movies/${id}`}>Back to movie</Link>
        <Link className="btn" href={`/movies/${id}/production`}>Production →</Link>
      </div>
    </AppShell>
  );
}
