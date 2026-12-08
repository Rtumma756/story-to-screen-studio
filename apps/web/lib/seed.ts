/* Shared types — mirrors packages/shared (plan §6) and the seed JSON shape. */

export interface SeedLine {
  speaker: string;
  text: string;
  kind: "narration" | "dialogue";
}

export interface SeedScene {
  order: number;
  title: string;
  start_s: number;
  end_s: number;
  duration_s: number;
  location: string;
  emotion: string;
  visual: string;
  camera: string;
  music_sfx: string;
  transition: string;
  on_screen: string | null;
  word_count: number;
  estimated_speech_s: number;
  review_state: string;
  lines: SeedLine[];
}

export interface SeedShot {
  shot: string;
  scene: number;
  number: number;
  start_s: number;
  duration_s: number;
  type: string;
  speaker?: string;
  text?: string;
  source: string | null;
  source_status: "approved" | "planned";
  source_kind?: "still" | "video";
  note?: string;
}

export interface SeedScreenplay {
  id: string;
  title: string;
  subtitle: string;
  mode: "A" | "B";
  genre: string;
  tone: string;
  runtime_target_s: number;
  audience: string;
  status: string;
  tier: string;
  cost_cap_usd: number;
  source: string;
  screenplay_word_count: number;
  reference_render: string;
  scenes: SeedScene[];
  shots: SeedShot[];
}

export interface ProjectSummary {
  id: string;
  title: string;
  mode: "A" | "B";
  genre: string;
  tone: string;
  runtime_target_s: number;
  audience: string;
  status: "drafting" | "gates" | "rendering" | "ready";
  tier: string;
  scene_count: number;
  shot_count: number;
  word_count?: number;
  created_at: string;
}

export const STATUS_LABELS: Record<ProjectSummary["status"], string> = {
  drafting: "Drafting",
  gates: "In review",
  rendering: "Rendering",
  ready: "Ready",
};

export function mmss(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = Math.round(totalSeconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function mediaBase(): string {
  // Weeks 1-2 preview: heavy media (stills, narration, music) lives in the
  // public GitHub repo and is served from raw.githubusercontent.com until
  // Supabase Storage is wired (docs/SUPABASE-SETUP.md). Set
  // NEXT_PUBLIC_MEDIA_BASE to the Storage URL when it exists; unset means
  // relative /demo/... paths (local dev).
  if (typeof process !== "undefined" && process.env.NEXT_PUBLIC_MEDIA_BASE) {
    return process.env.NEXT_PUBLIC_MEDIA_BASE.replace(/\/$/, "");
  }
  return "";
}

export function stillUrl(file: string): string {
  return `${mediaBase()}/demo/stills/${file}`;
}

export function audioUrl(file: string): string {
  return `${mediaBase()}/demo/audio/${file}`;
}

export function videoUrl(file: string): string {
  return `${mediaBase()}/demo/videos/${file}`;
}
