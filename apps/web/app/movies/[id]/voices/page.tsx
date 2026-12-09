/* Voice & Music workspace (Phase 3, directive §12) — upgraded from the
   Phase 1 page. Character voice selection with the real cast, voice
   previews (the demo film's Kokoro narration is real audio), the
   dialogue-to-audio relationship per scene, an audio timeline with
   narration timings and per-scene music, volume controls that really
   change playback volume, and the Gate 3 status. Choosing and approving
   a voice or a track is Gate 3 work — it arrives in Weeks 4–6, so the
   pick buttons stay honestly disabled, never fake. One track plays at a
   time: starting one pauses any other. */
"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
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
  narration_en_s: Record<string, number>;
  narration_hi_s: Record<string, number>;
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

/* Music assignment per scene, from the tracks' own role text in
   music.json: Krishna Flute opens the film (S1–S3) and returns for S7;
   Inspiring Krishna Light carries the rising arc (S4–S5); S6 keeps the
   scripted near-silence (gain 0.05) — no track. */
const MUSIC_BY_SCENE: Record<number, string> = {
  1: "krishna-flute", 2: "krishna-flute", 3: "krishna-flute",
  4: "inspiring-krishna-light", 5: "inspiring-krishna-light",
  7: "krishna-flute",
};

/* Narration files actually shipped in public/demo/audio. Scenes 5–7
   have measured timings in voice-options.json but no audio file yet. */
const SHIPPED_NARRATION = [1, 2, 3, 4];

/** An audio player with a real volume slider (0–100) that sets the
    element's volume, plus the shared one-at-a-time pause behaviour. */
function AudioWithVolume({
  src, label, pauseOthers,
}: {
  src: string;
  label: string;
  pauseOthers: (current: HTMLAudioElement) => void;
}) {
  const ref = useRef<HTMLAudioElement | null>(null);
  const [volume, setVolume] = useState(100);
  return (
    <div>
      <p style={{ marginBottom: 0 }}>{label}</p>
      <audio
        ref={ref}
        controls
        preload="metadata"
        onPlay={(e) => pauseOthers(e.currentTarget)}
        src={src}
      />
      <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, color: "var(--muted)" }}>
        Volume
        <input
          type="range"
          min={0}
          max={100}
          value={volume}
          aria-label={`Volume for ${label}`}
          onChange={(e) => {
            const v = Number(e.target.value);
            setVolume(v);
            if (ref.current) ref.current.volume = v / 100;
          }}
          style={{ flex: 1, minHeight: 44 }}
        />
        <span style={{ minWidth: 36, textAlign: "right" }}>{volume}%</span>
      </label>
    </div>
  );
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
  const sp = data?.screenplay ?? null;
  const scenes = sp?.scenes ?? [];
  const refVoice = voices.find((v) => v.status === "reference") ?? voices[0] ?? null;
  const trackByKey = new Map(tracks.map((t) => [t.key, t]));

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

      {/* Audio timeline — scene by scene, dialogue to audio. */}
      <h2>Audio timeline — scene by scene</h2>
      {!sp ? (
        <div className="card"><p>No screenplay yet — the audio timeline is drawn from its scenes.</p></div>
      ) : !isDemo ? (
        <div className="card">
          <p>
            No narration is recorded for this film yet. The timeline below is the demo film&apos;s —
            hear the reference cast on <Link href="/movies/demo-four-gitas">The Many Gitas</Link>.
          </p>
        </div>
      ) : (
        scenes.map((scene) => {
          const en = refVoice?.narration_en_s?.[String(scene.order)];
          const hi = refVoice?.narration_hi_s?.[String(scene.order)];
          const musicKey = MUSIC_BY_SCENE[scene.order];
          const music = musicKey ? trackByKey.get(musicKey) : undefined;
          const lines = scene.lines.length;
          return (
            <div className="card" key={scene.order}>
              <div className="row between">
                <h3 style={{ margin: 0 }}>Scene {scene.order} — {scene.title}</h3>
                <span className="pill">{mmss(scene.duration_s)}</span>
              </div>
              <p style={{ fontSize: 14 }}>
                {lines} line{lines === 1 ? "" : "s"} in the screenplay
                {en !== undefined ? ` · English narration ${mmss(en)}` : ""}
                {hi !== undefined ? ` · Hindi narration ${mmss(hi)}` : ""}
              </p>
              <p style={{ fontSize: 14 }}>
                <b>Music:</b>{" "}
                {music ? `${music.title} — ${music.artist}` : "Near-silence (gain 0.05) — the scripted silence before the Bhikshu's key lines"}
              </p>
              {perScene[String(scene.order)] ? (
                <p style={{ fontSize: 14, color: "var(--muted)" }}>Why: {perScene[String(scene.order)]}</p>
              ) : null}
              {SHIPPED_NARRATION.includes(scene.order) ? (
                <>
                  <AudioWithVolume src={audioUrl(`narration-en-s${scene.order}.mp3`)} label={`English narration — Scene ${scene.order} · am_michael`} pauseOthers={pauseOtherMedia} />
                  <AudioWithVolume src={audioUrl(`narration-hi-s${scene.order}.mp3`)} label={`Hindi narration — Scene ${scene.order} · hm_psi`} pauseOthers={pauseOtherMedia} />
                </>
              ) : (
                <p style={{ fontSize: 14, color: "var(--muted)" }}>
                  Timings are measured ({en !== undefined ? `EN ${mmss(en)}` : "—"}{hi !== undefined ? ` · HI ${mmss(hi)}` : ""}) but no narration
                  audio file is shipped for this scene yet.
                </p>
              )}
            </div>
          );
        })
      )}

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
            {v.cast.uddhava ? ` · Uddhava: ${v.cast.uddhava.voice}` : ""}
            {v.cast.bhikshu ? ` · Bhikshu: ${v.cast.bhikshu.voice}` : ""}
          </p>
          <p style={{ fontSize: 14, color: "var(--muted)" }}>
            Voice consistency — one voice per character across every scene:
            {Object.entries(v.cast).map(([who, c]) => ` ${who}: ${c.voice} (pace ${c.speed}×)`).join("; ")}
          </p>
          <button className="btn secondary" disabled title="Voice choices are approved at Gate 3, which arrives in Weeks 4–6.">
            Choose this voice — Gate 3
          </button>
        </div>
      ))}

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
            <AudioWithVolume src={audioUrl(t.file)} label={`${t.title} — preview`} pauseOthers={pauseOtherMedia} />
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

      <div className="card">
        <h2 style={{ marginTop: 0 }}>What is not here yet</h2>
        <p>
          Sound effects (wind, temple bells, water), per-character volume mixing and the voice
          mixer, and voice cloning or uploads are not built yet — they arrive with Gate 3 and the
          Post Studio. Volume above controls playback on this device only; it is not a mix.
        </p>
      </div>

      <div className="btnrow">
        <Link className="btn secondary" href={`/movies/${id}`}>Back to movie</Link>
        <Link className="btn" href={`/movies/${id}/production`}>Production →</Link>
      </div>
    </AppShell>
  );
}
