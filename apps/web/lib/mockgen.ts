/* Mock writing engine (Weeks 2-4, Mode A + Mode B) — the web's demo-mode
   engine. It mirrors apps/api/app/services/writing.py exactly (same beats,
   same scene/shots counts, same shape as the demo seed) so the in-browser
   demo and the API agree. $0, no real LLM: canned, deterministic content.
   When the API lands, the web calls it instead; the shape is identical. */

import type { SeedScene, SeedScreenplay, SeedShot } from "./seed";

export interface MockCastMember {
  key: string;
  name: string;
  role: string;
}

interface Flavour {
  locations: string[];
  moods: string[];
  cast: MockCastMember[];
  opener: string;
  closer: string;
}

const GENRE_FLAVOUR: Record<string, Flavour> = {
  "Spiritual storytelling": {
    locations: ["night-sky", "ashram", "forest", "palace", "ashram", "forest", "night-sky"],
    moods: ["Mystery, curiosity", "Calm, wonder", "Quiet tension", "Deep listening", "Gentle challenge", "Stillness", "Sorrow, then peace", "Luminous, peaceful"],
    cast: [
      { key: "narrator", name: "Narrator", role: "The voice of the film" },
      { key: "teacher", name: "Teacher", role: "The one who knows" },
      { key: "seeker", name: "Seeker", role: "The one who asks" },
    ],
    opener: "Complete darkness. A single point of light grows slowly.",
    closer: "The light settles. The question is answered by silence.",
  },
  Mythology: {
    locations: ["battlefield", "palace", "forest", "battlefield", "palace", "forest", "night-sky"],
    moods: ["Epic, fateful", "Regal, tense", "Wonder, danger", "Awe", "Dread, then courage", "Sacrifice", "Grief, resolve", "Triumph, peace"],
    cast: [
      { key: "narrator", name: "Narrator", role: "The voice of the film" },
      { key: "hero", name: "Hero", role: "The one the story follows" },
      { key: "guide", name: "Guide", role: "The one who shows the way" },
    ],
    opener: "A vast sky. Below it, a world on the edge of a great change.",
    closer: "The old world is gone. A new one begins in the quiet after.",
  },
  Adventure: {
    locations: ["forest", "battlefield", "palace", "forest", "night-sky", "battlefield", "forest"],
    moods: ["Excitement, curiosity", "Bold, bright", "Danger, quick thinking", "Wonder", "Fear, then grit", "Triumph", "Loss, resolve", "Home, changed"],
    cast: [
      { key: "narrator", name: "Narrator", role: "The voice of the film" },
      { key: "hero", name: "Hero", role: "The one the story follows" },
      { key: "friend", name: "Friend", role: "The loyal companion" },
    ],
    opener: "A map, a road, and a hero who cannot stay home any longer.",
    closer: "The road ends where it began — but the hero is not the same.",
  },
  Comedy: {
    locations: ["palace", "forest", "ashram", "palace", "forest", "night-sky", "palace"],
    moods: ["Playful, bright", "Silly, warm", "Awkward, funny", "Surprise", "Chaos, laughter", "Embarrassment, then honesty", "Warm, forgiving", "Joyful, light"],
    cast: [
      { key: "narrator", name: "Narrator", role: "The voice of the film" },
      { key: "hero", name: "Hero", role: "The one the story follows" },
      { key: "friend", name: "Friend", role: "The one who always makes it worse — then better" },
    ],
    opener: "A perfectly normal day. It does not stay normal for long.",
    closer: "Everyone laughs — including the one who started the trouble.",
  },
  Drama: {
    locations: ["palace", "forest", "ashram", "palace", "forest", "night-sky", "forest"],
    moods: ["Quiet, tense", "Warm, then uneasy", "Hurt, unsaid", "Confrontation", "Silence, then honesty", "Grief", "Forgiveness", "Peace, earned"],
    cast: [
      { key: "narrator", name: "Narrator", role: "The voice of the film" },
      { key: "mother", name: "Mother", role: "The one holding the family together" },
      { key: "son", name: "Son", role: "The one who left — and came back" },
    ],
    opener: "A room where nobody says what they mean. Yet.",
    closer: "The truth is finally spoken. The room can breathe again.",
  },
  "Sci-fi": {
    locations: ["night-sky", "palace", "forest", "night-sky", "battlefield", "forest", "night-sky"],
    moods: ["Wonder, unease", "Bright, strange", "Tension, discovery", "Awe", "Danger, quick thinking", "Sacrifice", "Loss, resolve", "Hope, new world"],
    cast: [
      { key: "narrator", name: "Narrator", role: "The voice of the film" },
      { key: "pilot", name: "Pilot", role: "The one flying into the unknown" },
      { key: "scientist", name: "Scientist", role: "The one who understands — too late" },
    ],
    opener: "A signal from somewhere no signal should come from.",
    closer: "The stars look different now. So does everyone looking at them.",
  },
};

const BEATS: [string, string, string][] = [
  ["The Question", "What if everything we assumed was wrong?", "The story opens on a question that will not go away."],
  ["The World We Know", "Life as it has always been — until today.", "We meet the world, and the people who live in it."],
  ["The Spark", "Something small changes everything.", "A moment arrives that cannot be ignored."],
  ["The Choice", "There is no going back now.", "A decision must be made, and it will cost something."],
  ["The Test", "The hardest part is not what anyone expected.", "What was learned is tested — and found wanting."],
  ["The Turn", "The truth arrives sideways.", "Everything looks different from the other side."],
  ["The Cost", "What was lost, and what it was worth.", "The price is paid in full, and understood at last."],
  ["The Return", "Home — but nothing is the same.", "The story ends where it began, changed."],
];

export const GENRE_NOTES: Record<string, string[]> = {
  Drama: [
    "Pacing: let the silence land — hold the reaction shot a beat longer before the reply.",
    "Dialogue depth: give the second speaker a line that reveals what they are afraid to say.",
  ],
  Comedy: [
    "Pacing: tighten the exchange — cut one beat so the joke lands faster.",
    "Dialogue depth: sharpen the contrast between the two speakers; the straight line makes the joke.",
  ],
  Adventure: [
    "Pacing: keep the scene moving — one new piece of ground per shot, no lingering.",
    "Dialogue depth: let action carry the scene; dialogue should name the choice, not explain it.",
  ],
  Mythology: [
    "Pacing: give the big moments room — a slow wide shot before the revelation.",
    "Dialogue depth: keep the teacher's lines short and plain; weight comes from few words.",
  ],
  "Spiritual storytelling": [
    "Pacing: slow down — a quiet shot after each teaching lets it land.",
    "Dialogue depth: the seeker's questions should sound like the audience's own questions.",
  ],
  "Sci-fi": [
    "Pacing: explain nothing twice — show the strange thing once, clearly, and move on.",
    "Dialogue depth: let the scientist name the problem in one plain sentence; wonder does the rest.",
  ],
};

export const DEFAULT_GENRE_NOTES = [
  "Pacing: one clear beat per shot — if a shot does two jobs, split it.",
  "Dialogue depth: every line should either reveal character or move the story.",
];

export function genreNotes(genre: string): string[] {
  return [...(GENRE_NOTES[genre] ?? DEFAULT_GENRE_NOTES)];
}

const SHOT_TYPES = ["establishing", "wide", "narration", "dialogue", "close-up", "reaction", "detail", "reveal", "statement"];
const WORDS_PER_SECOND = 2.5;

function words(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function firstSentence(text: string): string {
  const t = (text || "").trim();
  if (!t) return "";
  return t.split(/(?<=[.!?])\s+/)[0].trim();
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

function flavour(genre: string): Flavour {
  return GENRE_FLAVOUR[genre] ?? GENRE_FLAVOUR.Adventure;
}

function sceneDurations(runtimeS: number, nScenes: number): number[] {
  const weights = [1.0, 1.0, 1.1, 1.2, 1.2, 1.1, 1.0, 0.9].slice(0, nScenes);
  const total = weights.reduce((a, b) => a + b, 0);
  const durations = weights.map((w) => Math.max(15, Math.round((runtimeS * w) / total)));
  durations[durations.length - 1] += runtimeS - durations.reduce((a, b) => a + b, 0);
  return durations;
}

function buildScene(
  order: number, startS: number, durationS: number, beat: [string, string, string],
  fl: Flavour, idea: string, title: string, tone: string, isLast: boolean,
): { scene: SeedScene; shots: SeedShot[] } {
  const [beatTitle, beatMood, beatLine] = beat;
  const location = fl.locations[(order - 1) % fl.locations.length];
  const mood = fl.moods[(order - 1) % fl.moods.length];
  const cast = fl.cast;
  const ideaSentence = firstSentence(idea);
  let visual: string;
  if (order === 1 && ideaSentence) visual = `${fl.opener} ${ideaSentence}`;
  else if (isLast) visual = `${beatLine} ${fl.closer}`;
  else visual = beatLine;

  const lines: { speaker: string; text: string; kind: "narration" | "dialogue" }[] = [];
  if (order === 1 && ideaSentence) {
    lines.push({ speaker: "narrator", text: ideaSentence, kind: "narration" });
    lines.push({ speaker: "narrator", text: `That is where this story begins — ${tone.toLowerCase()} and unhurried.`, kind: "narration" });
  } else {
    lines.push({ speaker: "narrator", text: beatLine, kind: "narration" });
  }
  if (order === 2 || order === 3 || order === 5) {
    lines.push({ speaker: cast[1].key, text: `${beatMood} — and so it begins.`, kind: "dialogue" });
  }
  if (isLast) {
    lines.push({ speaker: "narrator", text: "And that is the whole of it. The rest is yours to carry.", kind: "narration" });
  }

  const wordCount = lines.reduce((a, ln) => a + words(ln.text), 0);
  const scene: SeedScene = {
    order,
    title: beatTitle,
    start_s: startS,
    end_s: startS + durationS,
    duration_s: durationS,
    location,
    emotion: mood,
    visual,
    camera: order === 1 ? "Slow push-in, then hold on the speaker." : "Steady wide, then close on the moment.",
    music_sfx: "Soft ambient bed under the narration.",
    transition: "Dissolve to the next scene.",
    on_screen: order === 1 ? title : null,
    word_count: wordCount,
    estimated_speech_s: Math.round((wordCount / WORDS_PER_SECOND) * 10) / 10,
    review_state: "pending",
    lines,
    genre_notes: [],
  };

  const nShots = clamp(Math.round(durationS / 5), 3, 12);
  const base = Math.floor(durationS / nShots);
  const extra = durationS - base * nShots;
  const shots: SeedShot[] = [];
  let t = startS;
  for (let i = 0; i < nShots; i++) {
    const dur = base + (i < extra ? 1 : 0);
    const type = i === 0 ? "establishing" : SHOT_TYPES[(i + order) % SHOT_TYPES.length];
    const line = lines[Math.min(i, lines.length - 1)];
    shots.push({
      shot: `S${order}-${String(i + 1).padStart(2, "0")}`,
      scene: order,
      number: i + 1,
      start_s: t,
      duration_s: dur,
      type,
      speaker: line.speaker,
      text: line.text,
      source: null,
      source_status: "planned",
      source_kind: undefined,
      scene_still_id: null,
      note: `Mock shot — ${type}, ${dur}s.`,
    });
    t += dur;
  }
  return { scene, shots };
}

export interface GenerateInputs {
  title: string;
  idea?: string;
  genre?: string;
  tone?: string;
  runtime_target_s?: number;
  audience?: string;
}

export function generateMockScreenplay(inputs: GenerateInputs): SeedScreenplay {
  const title = (inputs.title || "").trim();
  if (!title) throw new Error("Give the movie a title.");
  const idea = (inputs.idea || "").trim();
  const genre = inputs.genre || "Adventure";
  const tone = inputs.tone || "Warm";
  const audience = inputs.audience || "General";
  const runtime = inputs.runtime_target_s ?? 300;
  if (runtime < 60 || runtime > 3600) throw new Error("Length must be between 60 seconds and 60 minutes.");

  const fl = flavour(genre);
  const nScenes = clamp(Math.round(runtime / 45), 3, 8);
  const durations = sceneDurations(runtime, nScenes);

  const scenes: SeedScene[] = [];
  const shots: SeedShot[] = [];
  let t = 0;
  for (let order = 1; order <= nScenes; order++) {
    const { scene, shots: ss } = buildScene(order, t, durations[order - 1], BEATS[order - 1], fl, idea, title, tone, order === nScenes);
    scenes.push(scene);
    shots.push(...ss);
    t += durations[order - 1];
  }

  return {
    id: `mock-${Math.random().toString(36).slice(2, 10)}`,
    title,
    subtitle: idea ? firstSentence(idea).slice(0, 120) : "",
    mode: "A",
    genre,
    tone,
    runtime_target_s: runtime,
    audience,
    status: "drafting",
    tier: "free",
    cost_cap_usd: 0,
    source: "mock-generated",
    screenplay_word_count: scenes.reduce((a, s) => a + s.word_count, 0),
    reference_render: "",
    scenes,
    shots,
    cast: fl.cast,
    mock_note: "Mock screenplay — canned content, $0. A real LLM writes the screenplay in a later phase (free tier, mock fallback).",
  };
}

// ---------------------------------------------------------------------------
// Mode B import
// ---------------------------------------------------------------------------

const SCENE_HEADING = /^(?:SCENE|Scene)\s+(\d+)[\s:.\-–—]*(.*)$/;
const INT_EXT = /^(?:INT|EXT)\.?\s*[-–—]?\s*(.+)$/;
const MD_HEADING = /^#{1,3}\s+(.+)$/;
const SPEAKER_LINE = /^([A-Z][A-Z0-9 .'\-()]{1,30}):\s*(.+)$/;
const SHOT_LINE = /^(?:SHOT|Shot)\s+(\d+)[\s:.\-–—]*(.+)$/;
const DURATION_HINT = /\((\d+)\s*s(?:ec)?s?\)/;

function splitScenes(text: string): [string, string[]][] {
  const scenes: [string, string[]][] = [];
  let current: [string, string[]] | null = null;
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    let m = line.match(SCENE_HEADING);
    if (m) {
      current = [m[2].trim() || `Scene ${m[1]}`, []];
      scenes.push(current);
      continue;
    }
    m = line.match(INT_EXT);
    if (m) {
      current = [m[1].trim(), []];
      scenes.push(current);
      continue;
    }
    m = line.match(MD_HEADING);
    if (m) {
      current = [m[1].trim(), []];
      scenes.push(current);
      continue;
    }
    if (!current) {
      current = ["The Story", []];
      scenes.push(current);
    }
    current[1].push(line);
  }
  return scenes.length ? scenes : [["The Story", []]];
}

function parseSceneLines(lines: string[]): {
  parsed: { speaker: string; text: string; kind: "narration" | "dialogue" }[];
  visual: string;
  shotSpecs: { number: number; text: string; duration_s: number | null }[];
} {
  const parsed: { speaker: string; text: string; kind: "narration" | "dialogue" }[] = [];
  const visualParts: string[] = [];
  const shotSpecs: { number: number; text: string; duration_s: number | null }[] = [];
  for (const line of lines) {
    const sm = line.match(SHOT_LINE);
    if (sm) {
      const durM = line.match(DURATION_HINT);
      shotSpecs.push({
        number: parseInt(sm[1], 10),
        text: sm[2].replace(/\s*\(\d+\s*s(?:ec)?s?\)/, "").trim(),
        duration_s: durM ? parseInt(durM[1], 10) : null,
      });
      continue;
    }
    const pm = line.match(SPEAKER_LINE);
    if (pm) {
      const speaker = pm[1].trim().toLowerCase().replace(/ /g, "_");
      parsed.push({ speaker, text: pm[2].trim(), kind: speaker === "narrator" ? "narration" : "dialogue" });
      continue;
    }
    if (parsed.length === 0 && visualParts.length === 0) visualParts.push(line);
    else parsed.push({ speaker: "narrator", text: line, kind: "narration" });
  }
  return { parsed, visual: visualParts.join(" "), shotSpecs };
}

function shotsForScene(
  order: number, startS: number, durationS: number,
  parsed: { speaker: string; text: string; kind: "narration" | "dialogue" }[],
  shotSpecs: { number: number; text: string; duration_s: number | null }[],
): SeedShot[] {
  const shots: SeedShot[] = [];
  if (shotSpecs.length > 0) {
    // Creator supplied shots: keep their order and stated durations,
    // scaling only so the scene totals its duration.
    const durations: number[] = shotSpecs.map((spec) =>
      spec.duration_s ?? Math.max(3, Math.floor(durationS / shotSpecs.length)),
    );
    if (durations.reduce((a, b) => a + b, 0) > durationS) {
      // Stated durations overflow the scene window (QA B3): scale them
      // down proportionally so every shot fits inside the scene (min 1 s each).
      const total = durations.reduce((a, b) => a + b, 0);
      const scaled = durations.map((d) => Math.max(1, Math.round((d * durationS) / total)));
      scaled[scaled.length - 1] += durationS - scaled.reduce((a, b) => a + b, 0);
      if (scaled[scaled.length - 1] < 1) scaled[scaled.length - 1] = 1;
      durations.splice(0, durations.length, ...scaled);
    }
    let t = startS;
    shotSpecs.forEach((spec, i) => {
      let dur = durations[i];
      if (i === shotSpecs.length - 1) {
        // Last shot absorbs any rounding so the scene totals its duration.
        dur = Math.max(1, startS + durationS - t);
      }
      shots.push({
        shot: `S${order}-${String(i + 1).padStart(2, "0")}`, scene: order, number: i + 1,
        start_s: t, duration_s: dur, type: "narration", speaker: "narrator", text: spec.text,
        source: null, source_status: "planned", source_kind: undefined, scene_still_id: null,
        note: "Imported shot — kept as written.",
      });
      t += dur;
    });
    return shots;
  }
  const n = clamp(parsed.length, 1, 12);
  const base = Math.floor(durationS / n);
  const extra = durationS - base * n;
  let t = startS;
  for (let i = 0; i < n; i++) {
    const dur = base + (i < extra ? 1 : 0);
    const line = parsed[i] ?? { speaker: "narrator", text: "", kind: "narration" as const };
    shots.push({
      shot: `S${order}-${String(i + 1).padStart(2, "0")}`, scene: order, number: i + 1,
      start_s: t, duration_s: dur, type: line.kind === "dialogue" ? "dialogue" : "narration",
      speaker: line.speaker, text: line.text,
      source: null, source_status: "planned", source_kind: undefined, scene_still_id: null,
      note: "Imported shot — kept as written.",
    });
    t += dur;
  }
  return shots;
}

export function importScreenplay(text: string, inputs: GenerateInputs): SeedScreenplay {
  const clean = (text || "").trim();
  if (!clean) throw new Error("Paste or upload a screenplay first — the text box is empty.");
  const title = (inputs.title || "Imported screenplay").trim();
  const genre = inputs.genre || "Adventure";
  const tone = inputs.tone || "Warm";
  const audience = inputs.audience || "General";
  const notes = genreNotes(genre);

  const rawScenes = splitScenes(clean);
  const scenes: SeedScene[] = [];
  const shots: SeedShot[] = [];
  let t = 0;
  rawScenes.forEach(([heading, body], idx) => {
    const order = idx + 1;
    const { parsed, visual, shotSpecs } = parseSceneLines(body);
    const wordCount = parsed.reduce((a, ln) => a + words(ln.text), 0) + words(visual);
    const speechS = wordCount / WORDS_PER_SECOND;
    const duration = Math.max(15, Math.round(speechS + 10));
    scenes.push({
      order,
      title: heading,
      start_s: t,
      end_s: t + duration,
      duration_s: duration,
      location: "",
      emotion: "",
      visual,
      camera: "",
      music_sfx: "",
      transition: "",
      on_screen: null,
      word_count: wordCount,
      estimated_speech_s: Math.round(speechS * 10) / 10,
      review_state: "pending",
      lines: parsed,
      genre_notes: [...notes],
    });
    shots.push(...shotsForScene(order, t, duration, parsed, shotSpecs));
    t += duration;
  });

  return {
    id: `import-${Math.random().toString(36).slice(2, 10)}`,
    title,
    subtitle: "",
    mode: "B",
    genre,
    tone,
    runtime_target_s: t,
    audience,
    status: "drafting",
    tier: "free",
    cost_cap_usd: 0,
    source: "imported",
    screenplay_word_count: scenes.reduce((a, s) => a + s.word_count, 0),
    reference_render: "",
    scenes,
    shots,
    cast: [],
    full_text: clean,
    genre_pass_notes: notes,
    mock_note: "Imported screenplay — your structure is kept as written. Genre notes were added, not edits.",
  };
}

// ---------------------------------------------------------------------------
// Scene review — same rules as the API: nothing advances until every scene
// is accepted; regenerating one scene never discards accepted work.
// ---------------------------------------------------------------------------

export function findScene(sp: SeedScreenplay, order: number): SeedScene | undefined {
  return sp.scenes.find((s) => s.order === order);
}

export function acceptScene(sp: SeedScreenplay, order: number): SeedScene {
  const scene = findScene(sp, order);
  if (!scene) throw new Error(`Scene ${order} was not found in this screenplay.`);
  scene.review_state = "accepted";
  return scene;
}

export function editScene(
  sp: SeedScreenplay, order: number,
  updates: { title?: string; visual?: string; location?: string; emotion?: string; camera?: string; music_sfx?: string; on_screen?: string | null; lines?: { speaker: string; text: string; kind: "narration" | "dialogue" }[] },
): SeedScene {
  const scene = findScene(sp, order);
  if (!scene) throw new Error(`Scene ${order} was not found in this screenplay.`);
  for (const key of ["title", "visual", "location", "emotion", "camera", "music_sfx", "on_screen"] as const) {
    if (updates[key] !== undefined && updates[key] !== null) (scene as unknown as Record<string, unknown>)[key] = updates[key];
  }
  if (updates.lines) {
    const lines = updates.lines.filter((ln) => ln.text.trim()).map((ln) => ({
      speaker: (ln.speaker || "narrator").trim().toLowerCase(),
      text: ln.text.trim(),
      kind: ln.kind || "narration",
    }));
    if (lines.length) scene.lines = lines;
  }
  scene.word_count = scene.lines.reduce((a, ln) => a + words(ln.text), 0);
  scene.estimated_speech_s = Math.round((scene.word_count / WORDS_PER_SECOND) * 10) / 10;
  scene.review_state = "edited"; // an edited scene must be accepted again
  return scene;
}

export function regenerateScene(sp: SeedScreenplay, order: number, inputs: { genre?: string; tone?: string; idea?: string }): SeedScene {
  const scene = findScene(sp, order);
  if (!scene) throw new Error(`Scene ${order} was not found in this screenplay.`);
  const fl = flavour(inputs.genre || sp.genre || "Adventure");
  const beat = BEATS[(order - 1) % BEATS.length];
  const { scene: newScene, shots: newShots } = buildScene(
    order, scene.start_s, scene.duration_s, beat, fl,
    inputs.idea || "", sp.title || "", inputs.tone || sp.tone || "Warm",
    order === sp.scenes.length,
  );
  newScene.review_state = "pending";
  newScene.genre_notes = [...(scene.genre_notes ?? [])];
  const idx = sp.scenes.indexOf(scene);
  sp.scenes[idx] = newScene;
  sp.shots = [...sp.shots.filter((s) => s.scene !== order), ...newShots].sort((a, b) => a.scene - b.scene || a.number - b.number);
  sp.screenplay_word_count = sp.scenes.reduce((a, s) => a + s.word_count, 0);
  return newScene;
}

export function allScenesAccepted(sp: SeedScreenplay | null): boolean {
  return !!sp && sp.scenes.length > 0 && sp.scenes.every((s) => s.review_state === "accepted");
}

export function reviewSummary(sp: SeedScreenplay | null): {
  total: number; accepted: number; acceptedOrders: number[]; pendingOrders: number[];
  allAccepted: boolean; canAdvance: boolean; message: string;
} {
  const scenes = sp?.scenes ?? [];
  const acceptedOrders = scenes.filter((s) => s.review_state === "accepted").map((s) => s.order);
  const pendingOrders = scenes.filter((s) => s.review_state !== "accepted").map((s) => s.order);
  const allAccepted = allScenesAccepted(sp);
  return {
    total: scenes.length,
    accepted: acceptedOrders.length,
    acceptedOrders,
    pendingOrders,
    allAccepted,
    canAdvance: allAccepted,
    message: !scenes.length
      ? "No screenplay yet — write one first."
      : allAccepted
        ? "Every scene is accepted — you can move on to the gates."
        : `${pendingOrders.length} scene(s) still need accepting: ${pendingOrders.map((o) => `Scene ${o}`).join(", ")}.`,
  };
}
