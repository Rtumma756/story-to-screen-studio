/** Shared types — used by apps/web and apps/api (plan §6 packages/shared). */

export type ProjectStatus = "drafting" | "gates" | "rendering" | "ready";
export type ProjectMode = "A" | "B";
export type ReviewState = "pending" | "accepted" | "edited" | "regenerated";
export type JobStatus =
  | "queued"
  | "drawing"
  | "voicing"
  | "assembling"
  | "done"
  | "failed"
  | "qc-flagged";

export interface Project {
  id: string;
  owner: string;
  title: string;
  mode: ProjectMode;
  genre: string;
  tone: string;
  runtime_target_s: number;
  audience: string;
  status: ProjectStatus;
  tier: "free" | "budget" | "balanced" | "premium";
  cost_cap_usd: number;
  cost_estimate_usd: number;
}

export interface Scene {
  id: string;
  project_id: string;
  screenplay_version: number;
  order: number;
  title: string;
  summary: string;
  mood: string;
  music_choice: { track?: string; alternates?: string[]; reason?: string };
  review_state: ReviewState;
}

export interface Shot {
  id: string;
  scene_id: string;
  shot_number: number;
  duration_s: number;
  visual_description: string;
  dialogue: string;
  speaker: string;
  camera: string;
  mood: string;
  scene_still_id: string | null;
  character_refs: string[];
  render_state: string;
}

/** Approval gates (Weeks 2-4). Gate 3 arrives in Weeks 4-6. */
export type GateKey = "gate1" | "gate2" | "gate3";
export type GateStatusValue = "pending" | "approved";

export interface GateCheck {
  gate: number;
  name: string;
  complete: boolean;
  approved: boolean;
  missing: string[];
  message: string;
}

export interface ProjectCharacter {
  key: string;
  name: string;
  role: string;
  look: string;
  costume: string;
  personality: string;
  voice_style: string;
  image_url?: string | null;
  locked: boolean;
  locked_reference: string | null;
  source: string;
}

export interface LibraryStill {
  id: string;
  file: string;
  scene: number;
  caption: string;
  role: string;
  location: string;
  source: "library";
}

export interface LibraryLocation {
  key: string;
  name: string;
  description: string;
  mood: string;
}

/** Structured edit action (Editor + Prompt Bar, Weeks 9-12). */
export type EditAction =
  | { type: "reorder"; shot_id: string; to_index: number }
  | { type: "trim"; shot_id: string; start_s: number; end_s: number }
  | { type: "split"; shot_id: string; at_s: number }
  | { type: "duplicate"; shot_id: string }
  | { type: "delete"; shot_id: string }
  | { type: "swap-still"; shot_id: string; still_id: string }
  | { type: "set-duration"; shot_id: string; duration_s: number }
  | { type: "set-voice"; line_id: string; voice: string; pace: number; pitch: number }
  | { type: "set-music"; scene_order: number; track_id: string };
