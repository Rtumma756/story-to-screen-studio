// AnimationStateManager — the single state owner for viewer animation
// state (Phase 4, directive §16). Every viewer control (clip buttons,
// play/pause, transform toggle, camera presets, lighting, auto-rotate,
// camera-movement preview) reads and writes this one context — the R3F
// scene never owns animation state itself, and the hero's
// MechanicalTransformationEngine is untouched (it keeps its own
// self-contained state machine for the landing).
//
// Clips are the three real GLB clips on "Reel" (entrance 1.2 s, idle 4 s
// loop, transform 2.4 s). There is no facial rig on Reel, so there are
// no expression clips — the viewer says so honestly instead of
// inventing them.
"use client";

import { createContext, useContext, useMemo, useReducer, type ReactNode } from "react";

export type ClipName = "entrance" | "idle" | "transform";
export type DirectorForm = "director" | "camera";
export type CameraPreset = "wide" | "front" | "side" | "close";
export type LightingPreset = "studio" | "golden" | "night" | "spotlight";
export type CameraMode = "orbit" | "preset" | "move";

export const ANIMATION_CLIPS: {
  clip: ClipName;
  label: string;
  duration: string;
  loop: boolean;
  description: string;
}[] = [
  { clip: "entrance", label: "Entrance", duration: "1.2 s", loop: false, description: "Reel grows and turns in, then settles into idle." },
  { clip: "idle", label: "Idle", duration: "4 s loop", loop: true, description: "Reel's resting movement — the loop that plays between actions." },
  { clip: "transform", label: "Transform", duration: "2.4 s", loop: false, description: "Director becomes a cinema camera (or back again)." },
];

export const CAMERA_PRESETS: { preset: CameraPreset; label: string; description: string }[] = [
  { preset: "wide", label: "Wide", description: "The whole stage, character and set." },
  { preset: "front", label: "Front", description: "Straight on, lens to camera." },
  { preset: "side", label: "Side", description: "Profile — see the transformation rig from the side." },
  { preset: "close", label: "Close-up", description: "Tight on the lens face and gold chest plate." },
];

export interface AnimationState {
  /** Clip currently requested (the scene crossfades to it). */
  clip: ClipName;
  /** false pauses the mixer (and any camera move) where it is. */
  playing: boolean;
  /** Which form the transform clip should end in. */
  form: DirectorForm;
  /** Camera preset the rig is moving toward (orbit mode ignores it). */
  cameraPreset: CameraPreset;
  /** orbit = user drives the camera; preset = rig glides to a preset;
      move = the camera-movement preview is running. */
  cameraMode: CameraMode;
  /** Lighting preset applied to the rig. */
  lighting: LightingPreset;
  /** OrbitControls auto-rotate (360° turntable). */
  autoRotate: boolean;
  /** Zoom multiplier on the preset distance (1 = preset distance). */
  zoom: number;
  /** Sparkles / atmosphere particles on or off. */
  effects: boolean;
  /** Bumped on every fresh clip request (playClip / setForm / a
      transform finishing back to director). The scene's clip effect
      depends on this alone, so a transform finishing does NOT
      re-trigger itself — without it, finishing as a camera re-ran
      the effect and replayed the transform in reverse. */
  clipSeq: number;
}

export type AnimationAction =
  | { type: "playClip"; clip: ClipName }
  | { type: "togglePlay" }
  | { type: "setForm"; form: DirectorForm }
  | { type: "setCameraPreset"; preset: CameraPreset }
  | { type: "setCameraMode"; mode: CameraMode }
  | { type: "setLighting"; lighting: LightingPreset }
  | { type: "toggleAutoRotate" }
  | { type: "zoomIn" }
  | { type: "zoomOut" }
  | { type: "resetZoom" }
  | { type: "toggleEffects" }
  | { type: "transformFinished"; form: DirectorForm };

const INITIAL: AnimationState = {
  clip: "idle",
  playing: true,
  form: "director",
  cameraPreset: "wide",
  cameraMode: "orbit",
  lighting: "studio",
  autoRotate: false,
  zoom: 1,
  effects: true,
  clipSeq: 0,
};

function reducer(state: AnimationState, action: AnimationAction): AnimationState {
  switch (action.type) {
    case "playClip":
      return { ...state, clip: action.clip, playing: true, clipSeq: state.clipSeq + 1 };
    case "togglePlay":
      return { ...state, playing: !state.playing };
    case "setForm":
      // NOTE: form is NOT updated here on purpose. The form only
      // changes when the transform finishes (transformFinished), so
      // the button label and the status line always describe the form
      // Reel is actually in — never a form he is still becoming. The
      // scene derives the target as "the other form" (see ReelScene).
      return { ...state, clip: "transform", playing: true, clipSeq: state.clipSeq + 1 };
    case "setCameraPreset":
      return { ...state, cameraPreset: action.preset, cameraMode: "preset" };
    case "setCameraMode":
      return { ...state, cameraMode: action.mode };
    case "setLighting":
      return { ...state, lighting: action.lighting };
    case "toggleAutoRotate":
      return { ...state, autoRotate: !state.autoRotate };
    case "zoomIn":
      return { ...state, zoom: Math.min(1.8, +(state.zoom + 0.2).toFixed(2)) };
    case "zoomOut":
      return { ...state, zoom: Math.max(0.6, +(state.zoom - 0.2).toFixed(2)) };
    case "resetZoom":
      return { ...state, zoom: 1 };
    case "toggleEffects":
      return { ...state, effects: !state.effects };
    case "transformFinished":
      // Back to director: fade into the idle loop (bump clipSeq so the
      // scene effect runs). Held as a camera: the transform stays
      // paused at its end pose — NO clipSeq bump, or the scene effect
      // would replay the transform in reverse.
      return action.form === "director"
        ? { ...state, form: "director", clip: "idle", clipSeq: state.clipSeq + 1 }
        : { ...state, form: "camera", clip: "transform" };
    default:
      return state;
  }
}

const AnimationContext = createContext<{
  state: AnimationState;
  dispatch: React.Dispatch<AnimationAction>;
} | null>(null);

export function AnimationProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, INITIAL);
  const value = useMemo(() => ({ state, dispatch }), [state]);
  return <AnimationContext.Provider value={value}>{children}</AnimationContext.Provider>;
}

export function useAnimationState() {
  const ctx = useContext(AnimationContext);
  if (!ctx) throw new Error("useAnimationState must be used inside <AnimationProvider>");
  return ctx;
}
