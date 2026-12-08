/* Built-in library defaults — client-side constants (Weeks 2-4, Gates 1-2).
   Mirrors seed/libraries/*.json (the canonical source). They stay constants
   here rather than DB rows because library assets with NULL project_id have
   no RLS path yet (QA #14) — see docs/WEEKS-2-4-NOTES.md. */

export interface LibraryCharacter {
  key: string;
  name: string;
  role: string;
  look: string;
  costume: string;
  personality: string;
  voice_style: string;
}

export interface LibraryLocation {
  key: string;
  name: string;
  description: string;
  mood: string;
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

export const CHARACTER_BIBLE: LibraryCharacter[] = [
  {
    key: "narrator",
    name: "Narrator",
    role: "Narrator — the voice of the film",
    look: "Deep, warm, contemplative male voice; serene and calming; the mood-setter for the whole film.",
    costume: "—",
    personality: "Measured, contemplative, never rushed, never theatrical.",
    voice_style: "Serene and calming throughout.",
  },
  {
    key: "krishna",
    name: "Krishna",
    role: "The divine teacher",
    look: "Young adult divine figure; serene deep-blue skin; long wavy black hair with a single peacock feather and small golden crown; ornate gold jewellery; yellow dhoti (pitambara); often with his flute; gentle, compassionate expression.",
    costume: "Yellow dhoti, gold jewellery, peacock feather, small crown.",
    personality: "Calm, compassionate, gentle authority; serene; never angry or commanding.",
    voice_style: "Calm, compassionate, gentle authority.",
  },
  {
    key: "arjuna",
    name: "Arjuna",
    role: "Warrior prince, the first seeker",
    look: "Young warrior prince; warm brown skin; black hair tied back; royal armour over a deep-red and cream dhoti; bow and quiver; gold armlets; expressive face — distressed on the battlefield, open and sincere in the palace.",
    costume: "Royal armour, deep-red and cream dhoti, bow and quiver.",
    personality: "Emotionally conflicted at first (tense but not shouting), then respectful and sincere.",
    voice_style: "Conflicted, then sincere.",
  },
  {
    key: "uddhava",
    name: "Uddhava",
    role: "Krishna's dear companion, the second seeker",
    look: "Middle-aged devotee; warm brown skin; gentle lined face; hair in a topknot/bun; blue shawl over simple cream robes; wooden prayer beads; hands often folded or open in questioning.",
    costume: "Blue shawl over simple cream robes, prayer beads.",
    personality: "Devoted, emotional, thoughtful; tender and vulnerable.",
    voice_style: "Tender and vulnerable.",
  },
  {
    key: "bhikshu",
    name: "Avanti Brahmin (Bhikshu)",
    role: "The man who lost everything",
    look: "Older man, lean build, grey-streaked hair, kind eyes. Four stages: (a) wealthy — rich cream-and-gold robes, ornaments, guarded expression; (b) diminished — plain robes, worried; (c) mendicant — simple saffron-ochre cloth, wooden staff, bare feet, weathered; (d) peaceful — same mendicant dress, calm and luminous, slight smile.",
    costume: "Cream-and-gold robes → plain robes → saffron-ochre mendicant cloth.",
    personality: "Initially restrained and reflective; later calm, mature, deeply introspective — quiet strength, not flatness.",
    voice_style: "Restrained, reflective, then calm and luminous.",
  },
];

export const LOCATIONS: LibraryLocation[] = [
  { key: "battlefield", name: "Battlefield", description: "Open ground under a wide sky — armies, dust, banners, distant thunder. Day or dusk.", mood: "Epic, tense, fateful" },
  { key: "forest", name: "Forest", description: "Trees, clearings and quiet paths — a hermitage, a road through the woods, dappled light.", mood: "Calm, reflective, mysterious" },
  { key: "palace", name: "Palace", description: "Grand halls, pillars and golden light — courts, councils and quiet royal rooms.", mood: "Regal, warm, formal" },
  { key: "ashram", name: "Ashram", description: "A simple hermitage — thatch, clay lamps, a river nearby. Stillness and study.", mood: "Peaceful, humble, wise" },
  { key: "night-sky", name: "Night sky", description: "Stars, moonlight and deep dark — questions asked under a vast sky.", mood: "Mysterious, vast, hopeful" },
];

export const LIBRARY_STILLS: LibraryStill[] = [
  { id: "lib-still-s1-1", file: "s1-1.png", scene: 1, caption: "Night sky, wide", role: "Scene still", location: "night-sky", source: "library" },
  { id: "lib-still-s1-2", file: "s1-2.png", scene: 1, caption: "Golden light on the horizon", role: "Scene still", location: "night-sky", source: "library" },
  { id: "lib-still-s1-3", file: "s1-3.png", scene: 1, caption: "The Question — near-black starfield, one faint golden light", role: "Scene still — approved new, round 9", location: "night-sky", source: "library" },
  { id: "lib-still-s1-4", file: "s1-4.png", scene: 1, caption: "The Distant Battlefield — distant night battlefield, golden horizon", role: "Scene still — approved new, round 9", location: "night-sky", source: "library" },
  { id: "lib-still-s2-1", file: "s2-1.png", scene: 2, caption: "Battlefield armies", role: "Scene still", location: "battlefield", source: "library" },
  { id: "lib-still-s2-2", file: "s2-2.png", scene: 2, caption: "Krishna and Arjuna on the chariot", role: "Scene still — dialogue framing", location: "battlefield", source: "library" },
  { id: "lib-still-s2-3", file: "s2-3.png", scene: 2, caption: "The Vishwaroopa — Krishna multi-armed in golden light, Arjuna kneeling", role: "Scene still — approved, round 9", location: "battlefield", source: "library" },
  { id: "lib-still-s3-1", file: "s3-1.png", scene: 3, caption: "Palace wide, reverse angle", role: "Scene still", location: "palace", source: "library" },
  { id: "lib-still-s3-2", file: "s3-2.png", scene: 3, caption: "Krishna and Arjuna in the palace", role: "Scene still — dialogue framing", location: "palace", source: "library" },
  { id: "lib-still-s4-1", file: "s4-1.png", scene: 4, caption: "Forest hermitage clearing", role: "Scene still", location: "forest", source: "library" },
  { id: "lib-still-s4-2", file: "s4-2.png", scene: 4, caption: "Krishna and Uddhava, two-shot", role: "Scene still — dialogue framing", location: "forest", source: "library" },
];

export function stillById(id: string): LibraryStill | undefined {
  return LIBRARY_STILLS.find((s) => s.id === id);
}
