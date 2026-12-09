// LightingAndEffects — lighting presets for the Phase 4 viewers
// (directive §16). One preset table, shared by the character viewer and
// the scene preview, so the same "Golden hour" means the same light in
// both. The rig is real R3F lights + a procedural environment — no
// downloaded HDRI, no paid assets. The DOM controls are plain buttons
// (chips), so they work identically in the poster tier.
"use client";

import type { LightingPreset } from "./AnimationStateManager";

export interface LightingSpec {
  preset: LightingPreset;
  label: string;
  description: string;
  /** Key (main) light intensity + colour. */
  keyIntensity: number;
  keyColor: string;
  /** Fill light from the opposite side. */
  fillIntensity: number;
  /** Rim light from behind. */
  rimIntensity: number;
  ambient: number;
  /** RoomEnvironment intensity (metals need this to read). */
  envIntensity: number;
  exposure: number;
}

export const LIGHTING_PRESETS: LightingSpec[] = [
  {
    preset: "studio", label: "Studio", description: "Neutral three-point studio light — the default look.",
    keyIntensity: 1.9, keyColor: "#fff1d6", fillIntensity: 9, rimIntensity: 9, ambient: 0.55, envIntensity: 0.55, exposure: 1.15,
  },
  {
    preset: "golden", label: "Golden hour", description: "Low warm sun, long shadows — the Many Gitas palace light.",
    keyIntensity: 2.6, keyColor: "#ffb45e", fillIntensity: 4, rimIntensity: 14, ambient: 0.35, envIntensity: 0.4, exposure: 1.25,
  },
  {
    preset: "night", label: "Night", description: "Moonlit night sky, one faint golden light — Scene 1.",
    keyIntensity: 0.7, keyColor: "#9db4ff", fillIntensity: 2, rimIntensity: 6, ambient: 0.18, envIntensity: 0.25, exposure: 1.0,
  },
  {
    preset: "spotlight", label: "Spotlight", description: "A single hard spot on the character, everything else falls away.",
    keyIntensity: 3.4, keyColor: "#ffffff", fillIntensity: 1, rimIntensity: 3, ambient: 0.1, envIntensity: 0.15, exposure: 1.1,
  },
];

export function lightingSpec(preset: LightingPreset): LightingSpec {
  return LIGHTING_PRESETS.find((p) => p.preset === preset) ?? LIGHTING_PRESETS[0];
}
