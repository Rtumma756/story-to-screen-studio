/* Per-project writing + gates data (Weeks 2-4) — demo-mode store.
   The API (apps/api/app/store.py) is the same model server-side; this is
   the in-browser twin that runs while no Supabase project exists. One
   localStorage key per project; the demo project's data is seeded from
   /demo/*.json on first use (characters locked, approved shots linked). */
"use client";

import type { ProjectSummary, SeedScreenplay } from "./seed";
import { CHARACTER_BIBLE, stillById, type LibraryCharacter } from "./libraries";
import { generateMockScreenplay, importScreenplay, reviewSummary } from "./mockgen";
import { loadDemoDetail, loadJson } from "./store";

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

export interface UploadedAsset {
  id: string;
  name: string;
  kind: "still" | "video" | "voice" | "music";
  data_url: string;
}

export interface GateState {
  status: "pending" | "approved";
}

export interface ProjectData {
  screenplay: SeedScreenplay | null;
  characters: ProjectCharacter[];
  gates: { gate1: GateState; gate2: GateState };
  uploads: UploadedAsset[];
}

const KEY_PREFIX = "s2s.project-data.v1.";
export const MAX_UPLOAD_BYTES = 2_000_000;

function key(id: string): string {
  return `${KEY_PREFIX}${id}`;
}

export function loadProjectData(id: string): ProjectData | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key(id));
    return raw ? (JSON.parse(raw) as ProjectData) : null;
  } catch {
    return null;
  }
}

export function saveProjectData(id: string, data: ProjectData): void {
  window.localStorage.setItem(key(id), JSON.stringify(data));
}

export function emptyProjectData(): ProjectData {
  return { screenplay: null, characters: [], gates: { gate1: { status: "pending" }, gate2: { status: "pending" } }, uploads: [] };
}

function bibleCharacter(c: LibraryCharacter, locked: boolean): ProjectCharacter {
  return {
    key: c.key, name: c.name, role: c.role, look: c.look, costume: c.costume,
    personality: c.personality, voice_style: c.voice_style,
    image_url: null, locked, locked_reference: locked ? `library-character:${c.key}` : null,
    source: "library-default",
  };
}

/** Demo project data, built from the seed files on first use. */
export async function ensureDemoData(): Promise<ProjectData> {
  const existing = loadProjectData("demo-four-gitas");
  if (existing) return existing;
  const [sp, chars] = await Promise.all([
    loadDemoDetail(),
    loadJson<{ characters: LibraryCharacter[] }>("characters.json"),
  ]);
  // Approved shots already link to their still; planned shots (S5–S7)
  // have none — Gate 2 names them until one is linked.
  const shots = sp.shots.map((s) => ({
    ...s,
    scene_still_id: s.source && s.source_status === "approved"
      ? `lib-still-${s.source.replace(".png", "").replace(".mp4", "")}`
      : null,
  }));
  const data: ProjectData = {
    screenplay: { ...sp, shots },
    characters: (chars.characters.length ? chars.characters : CHARACTER_BIBLE).map((c) => bibleCharacter(c, true)),
    gates: { gate1: { status: "pending" }, gate2: { status: "pending" } },
    uploads: [],
  };
  saveProjectData("demo-four-gitas", data);
  return data;
}

// -- scene order (Storyboard Studio, Phase 3) ---------------------------

/** Move one scene one step earlier (-1) or later (+1) in the film.
    The two scenes swap order numbers, their shots follow them, and the
    timeline (scene + shot start/end times) is recomputed from durations.
    Persisted by the caller with saveProjectData. */
export function moveScene(data: ProjectData, order: number, direction: -1 | 1): void {
  const sp = data.screenplay;
  if (!sp) throw new Error("No screenplay yet — write one first.");
  const scenes = [...sp.scenes].sort((a, b) => a.order - b.order);
  const idx = scenes.findIndex((s) => s.order === order);
  const swapIdx = idx + direction;
  if (idx < 0 || swapIdx < 0 || swapIdx >= scenes.length) {
    throw new Error("That scene cannot move any further in that direction.");
  }
  const a = scenes[idx];
  const b = scenes[swapIdx];
  // Shots follow their scene, not the order number: remap first.
  for (const shot of sp.shots) {
    if (shot.scene === a.order) shot.scene = b.order;
    else if (shot.scene === b.order) shot.scene = a.order;
  }
  const tmp = a.order;
  a.order = b.order;
  b.order = tmp;
  sp.scenes.sort((x, y) => x.order - y.order);
  let t = 0;
  for (const sc of sp.scenes) {
    sc.start_s = t;
    sc.end_s = t + sc.duration_s;
    t = sc.end_s;
    let st = sc.start_s;
    for (const shot of sp.shots
      .filter((s) => s.scene === sc.order)
      .sort((x, y) => x.number - y.number)) {
      shot.start_s = st;
      st += shot.duration_s;
    }
  }
}

/** Per-character appearances from the screenplay's dialogue lines,
    keyed by the speaker name lower-cased (matches character keys). */
export function characterAppearances(
  sp: SeedScreenplay | null,
): Record<string, { scenes: number[]; lines: number }> {
  const out: Record<string, { scenes: number[]; lines: number }> = {};
  if (!sp) return out;
  for (const scene of sp.scenes) {
    for (const ln of scene.lines) {
      const key = ln.speaker.trim().toLowerCase();
      const entry = out[key] ?? { scenes: [], lines: 0 };
      entry.lines += 1;
      if (!entry.scenes.includes(scene.order)) entry.scenes.push(scene.order);
      out[key] = entry;
    }
  }
  return out;
}

// -- writing ---------------------------------------------------------------

export function generateForProject(
  project: ProjectSummary, idea: string, genre: string, tone: string, runtime: number, audience: string,
): ProjectData {
  const sp = generateMockScreenplay({
    title: project.title, idea, genre, tone, runtime_target_s: runtime, audience,
  });
  const data: ProjectData = {
    screenplay: sp,
    characters: (sp.cast ?? []).map((c) => ({
      key: c.key, name: c.name, role: c.role, look: "", costume: "",
      personality: "", voice_style: "", image_url: null,
      locked: false, locked_reference: null, source: "mock-cast",
    })),
    gates: { gate1: { status: "pending" }, gate2: { status: "pending" } },
    uploads: loadProjectData(project.id)?.uploads ?? [],
  };
  saveProjectData(project.id, data);
  return data;
}

export function importForProject(project: ProjectSummary, text: string, genre: string): ProjectData {
  const sp = importScreenplay(text, { title: project.title, genre });
  const data: ProjectData = {
    screenplay: sp,
    characters: CHARACTER_BIBLE.map((c) => bibleCharacter(c, false)),
    gates: { gate1: { status: "pending" }, gate2: { status: "pending" } },
    uploads: loadProjectData(project.id)?.uploads ?? [],
  };
  saveProjectData(project.id, data);
  return data;
}

// -- characters ------------------------------------------------------------

export function updateCharacter(data: ProjectData, charKey: string, updates: Partial<ProjectCharacter>): ProjectData {
  const char = data.characters.find((c) => c.key === charKey);
  if (!char) throw new Error(`Character '${charKey}' is not in this project.`);
  // Only a real change unlocks a locked look (QA B4): saving with no
  // edits, or with the same values, keeps the lock.
  let changed = false;
  for (const field of ["name", "look", "costume", "personality", "voice_style", "image_url"] as const) {
    if (updates[field] !== undefined && char[field] !== updates[field]) {
      (char as unknown as Record<string, unknown>)[field] = updates[field];
      changed = true;
    }
  }
  // Editing a locked character unlocks the look — it must be locked again.
  if (changed && char.locked) {
    char.locked = false;
    char.locked_reference = null;
  }
  return data;
}

export function addCharacter(data: ProjectData, name: string, look: string): ProjectCharacter {
  const cleanName = name.trim();
  if (!cleanName) throw new Error("A character needs a name.");
  const charKey = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  if (data.characters.some((c) => c.key === charKey)) throw new Error(`A character called '${cleanName}' is already in this project.`);
  const char: ProjectCharacter = {
    key: charKey, name: cleanName, role: "", look: look.trim(), costume: "",
    personality: "", voice_style: "", image_url: null,
    locked: false, locked_reference: null, source: "custom",
  };
  data.characters.push(char);
  return char;
}

export function addBibleCharacter(data: ProjectData, bibleKey: string): ProjectCharacter {
  const found = CHARACTER_BIBLE.find((c) => c.key === bibleKey);
  if (!found) throw new Error("That Character Bible entry was not found.");
  if (data.characters.some((c) => c.key === bibleKey)) throw new Error(`'${found.name}' is already in this project.`);
  const char = bibleCharacter(found, false);
  data.characters.push(char);
  return char;
}

export function lockCharacterLook(data: ProjectData, charKey: string): ProjectCharacter {
  const char = data.characters.find((c) => c.key === charKey);
  if (!char) throw new Error(`Character '${charKey}' is not in this project.`);
  if (!char.look.trim()) throw new Error(`Give ${char.name} a look first — describe how they look, then lock it.`);
  char.locked = true;
  char.locked_reference = char.locked_reference || `character:${charKey}`;
  return char;
}

// -- stills + uploads ------------------------------------------------------

export function linkShotStill(data: ProjectData, shotId: string, stillId: string): void {
  const sp = data.screenplay;
  if (!sp) throw new Error("No screenplay yet — write one first.");
  const shot = sp.shots.find((s) => s.shot === shotId);
  if (!shot) throw new Error(`Shot ${shotId} was not found in this screenplay.`);
  // The still must exist — in the library or the project's uploads (QA B6,
  // mirroring the Python check). The gates page only offers real stills,
  // so this is a guard, not a flow change.
  const known = stillById(stillId) ?? data.uploads.find((u) => u.id === stillId);
  if (!known) throw new Error(`Still '${stillId}' was not found in the library or your uploads.`);
  shot.scene_still_id = stillId;
  shot.source_status = "approved";
}

export function linkMatchingStills(data: ProjectData): number {
  const sp = data.screenplay;
  if (!sp) return 0;
  let linked = 0;
  const byLocation: Record<string, string> = {
    battlefield: "lib-still-s2-1", forest: "lib-still-s4-1", palace: "lib-still-s3-1",
    ashram: "lib-still-s4-1", "night-sky": "lib-still-s1-1",
  };
  for (const shot of sp.shots) {
    if (shot.scene_still_id) continue;
    const scene = sp.scenes.find((s) => s.order === shot.scene);
    const stillId = scene ? byLocation[scene.location] : undefined;
    if (stillId) {
      shot.scene_still_id = stillId;
      shot.source_status = "approved";
      linked++;
    }
  }
  return linked;
}

export function addUpload(data: ProjectData, name: string, kind: UploadedAsset["kind"], dataUrl: string): UploadedAsset {
  if (!dataUrl.startsWith("data:")) throw new Error("The upload did not arrive as a file — try again.");
  if (dataUrl.length > (MAX_UPLOAD_BYTES * 4) / 3 + 100) throw new Error("That file is too large for a demo upload — keep it under 2 MB.");
  const asset: UploadedAsset = {
    id: `upload-${Math.random().toString(36).slice(2, 10)}`,
    name, kind, data_url: dataUrl,
  };
  data.uploads.push(asset);
  return asset;
}

// -- gates -----------------------------------------------------------------

export interface GateCheck {
  gate: number;
  name: string;
  complete: boolean;
  approved: boolean;
  missing: string[];
  message: string;
}

export function gateStatus(data: ProjectData): {
  allScenesAccepted: boolean;
  gate1: GateCheck;
  gate2: GateCheck;
  gate3: GateCheck;
  renderBlocked: boolean;
  renderReason: string;
} {
  const sp = data.screenplay;
  const review = reviewSummary(sp);
  const unlocked = data.characters.filter((c) => !c.locked).map((c) => c.name);
  const gate1: GateCheck = {
    gate: 1,
    name: "Character stills",
    complete: data.characters.length > 0 && unlocked.length === 0,
    approved: data.gates.gate1.status === "approved" && data.characters.length > 0 && unlocked.length === 0,
    missing: unlocked,
    message: !data.characters.length
      ? "No characters yet — write the screenplay first."
      : unlocked.length === 0
        ? "Every character has a locked look."
        : `These characters still need a locked look: ${unlocked.join(", ")}.`,
  };
  const missingShots = (sp?.shots ?? [])
    .filter((s) => !s.scene_still_id && !(s.source && s.source_status === "approved"))
    .map((s) => s.shot);
  const gate2: GateCheck = {
    gate: 2,
    name: "Scene stills",
    complete: (sp?.shots.length ?? 0) > 0 && missingShots.length === 0,
    approved: data.gates.gate2.status === "approved" && (sp?.shots.length ?? 0) > 0 && missingShots.length === 0,
    missing: missingShots,
    message: !(sp?.shots.length)
      ? "No shots yet — write the screenplay first."
      : missingShots.length === 0
        ? "Every shot links to a scene still."
        : `${missingShots.length} shot(s) still need a scene still: ${missingShots.slice(0, 12).join(", ")}${missingShots.length > 12 ? "…" : ""}.`,
  };
  const gate3: GateCheck = {
    gate: 3,
    name: "Dialogue and music",
    complete: false,
    approved: false,
    missing: ["voice options", "music choices"],
    message: "Gate 3 (voices and music) arrives in Weeks 4–6 — it cannot be approved yet.",
  };
  const reasons: string[] = [];
  if (!review.allAccepted) reasons.push("not every scene is accepted yet");
  if (!gate1.approved) reasons.push("Gate 1 (character stills) is not approved");
  if (!gate2.approved) reasons.push("Gate 2 (scene stills) is not approved");
  if (!gate3.approved) reasons.push("Gate 3 (dialogue and music) is not approved yet");
  return {
    allScenesAccepted: review.allAccepted,
    gate1,
    gate2,
    gate3,
    renderBlocked: !(gate1.approved && gate2.approved && gate3.approved),
    renderReason: `Rendering is locked until all three gates are approved. Still waiting: ${reasons.join("; ")}.`,
  };
}

export function approveGate(data: ProjectData, gate: 1 | 2): void {
  if (!data.screenplay) throw new Error("No screenplay yet — write one first.");
  const status = gateStatus(data);
  if (!status.allScenesAccepted) {
    throw new Error("Every scene must be accepted before a gate can be approved. Finish the scene review first.");
  }
  // Gate 2 cannot be approved before Gate 1 (same rule as the API — QA B1).
  if (gate === 2 && !status.gate1.approved) {
    throw new Error("Gate 1 (character stills) must be approved before Gate 2.");
  }
  const check = gate === 1 ? status.gate1 : status.gate2;
  if (!check.complete) throw new Error(check.message);
  data.gates[`gate${gate}`] = { status: "approved" };
}
