// InteractiveCharacterViewer — the Phase 4 character viewer
// (directive §16). 360° rotation (drag), zoom (pinch/scroll/buttons),
// lighting adjustments, animation previews (Reel's three real clips),
// camera presets, idle movement, transformation sequences.
//
// It works with REAL 3D assets only. "Reel" is the demonstrable
// character: his GLB carries the entrance/idle/transform clips and the
// AnimationStateManager owns the clip state. The Gita characters
// (Krishna, Arjuna, …) have NO 3D models — for them this component
// renders an honest 2D reference with a clear "3D model not yet built"
// state. It never fakes a 3D viewer over a 2D image, and no Blender
// models of Krishna/Arjuna are built here. The viewer is built so a
// character GLB can be added later: pass its URL as glbUrl and the
// same controls drive it.
"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef } from "react";
import { AnimationProvider, useAnimationState } from "./AnimationStateManager";
import { CameraControls, ClipControls, ExpressionControls, LightingControls } from "./ViewerControls";

// The R3F canvas chunk loads only when the viewer does (never in the
// page's initial bundle); the GLB preloads when the viewer is near.
const ViewerCanvas = dynamic(() => import("./ViewerCanvas"), { ssr: false });
const ReelScene = dynamic(
  () => import("./ReelScene").then((m) => ({ default: m.ReelScene })),
  { ssr: false },
);

export interface ViewerCharacter {
  key: string;
  name: string;
  role: string;
  /** URL of the character GLB, or null when no 3D model exists yet. */
  glbUrl: string | null;
  /** 2D reference still (poster) for the poster tier / reference state. */
  poster: string;
  description: string;
}

export const REEL_CHARACTER: ViewerCharacter = {
  key: "reel",
  name: "Reel",
  role: "The mechanical director — an original Studio character",
  glbUrl: "/hero3d/director.glb",
  poster: "/hero3d/poster-director.jpg",
  description:
    "A director whose face is a camera lens. He transforms into a cinema camera — 12 bones, 24 parts, 3 animation clips.",
};

function readReducedMotion(): boolean {
  if (typeof document === "undefined") return false;
  return document.documentElement.dataset.reduceMotion === "true";
}

function CharacterStage({ character }: { character: ViewerCharacter }) {
  const { state } = useAnimationState();
  const stageWrapRef = useRef<HTMLDivElement>(null);

  // Preload the GLB when the viewer is near the viewport (same AURI
  // fix4 lesson as the hero); reduced-motion users never fetch it.
  useEffect(() => {
    if (!character.glbUrl) return;
    const el = stageWrapRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const near = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          if (!readReducedMotion()) {
            void import("@/app/components/hero3d/AssetLoader").then((m) => m.preloadDirectorGLB());
          }
          near.disconnect();
        }
      },
      { rootMargin: "240px" },
    );
    near.observe(el);
    return () => near.disconnect();
  }, [character.glbUrl]);

  // In the poster tier the transform toggle crossfades the two real
  // Blender stills — the poster always shows the current form. While
  // a transform is requested, the poster shows the form being
  // transformed INTO (in the canvas tier the poster is hidden anyway,
  // and the live scene shows the real transform).
  const posterForm =
    state.clip === "transform"
      ? state.form === "director"
        ? "camera"
        : "director"
      : state.form;
  const poster = posterForm === "camera" && character.key === "reel"
    ? "/hero3d/poster-camera.jpg"
    : character.poster;

  return (
    <div ref={stageWrapRef} data-viewer-state={`${state.clip}/${state.form}/${state.playing ? "playing" : "paused"}`}>
      <ViewerCanvas
        tierName="character"
        posterSrc={poster}
        posterAlt={`${character.name} — ${character.role}`}
        caption={`${character.name}, the mechanical director`}
      >
        <ReelScene showSet={false} />
      </ViewerCanvas>
    </div>
  );
}

export function InteractiveCharacterViewer({ character }: { character: ViewerCharacter }) {
  // No 3D model yet: honest 2D reference state. No canvas, no fake
  // rotation, no pretend controls — the state is the feature.
  if (!character.glbUrl) {
    return (
      <div className="card viewer-reference" data-viewer="character-reference" data-viewer-tier="reference-2d">
        <div className="row between">
          <h2 style={{ margin: 0 }}>{character.name}</h2>
          <span className="pill">3D model not yet built</span>
        </div>
        <p>{character.role}</p>
        <p>{character.description}</p>
        <p style={{ fontSize: 14 }}>
          This character is a 2D reference for now — appearance, costume, personality and voice are
          described in words above. When a 3D model of {character.name} is built, it will appear
          in this viewer with the same rotation, zoom, lighting and animation controls as Reel.
        </p>
      </div>
    );
  }

  return (
    <AnimationProvider>
      <div className="card viewer-card" data-viewer="character-viewer">
        <div className="row between">
          <h2 style={{ margin: 0 }}>{character.name} — interactive viewer</h2>
          <span className="pill">Real 3D · {character.key === "reel" ? "3 clips" : ""}</span>
        </div>
        <p>{character.role}. {character.description}</p>
        <CharacterStage character={character} />
        <h3 style={{ margin: "16px 0 4px" }}>Animation</h3>
        <ClipControls />
        <h3 style={{ margin: "16px 0 4px" }}>Camera — drag the stage to rotate 360°</h3>
        <CameraControls />
        <h3 style={{ margin: "16px 0 4px" }}>Lighting &amp; atmosphere</h3>
        <LightingControls />
        <h3 style={{ margin: "16px 0 4px" }}>Expressions</h3>
        <ExpressionControls />
      </div>
    </AnimationProvider>
  );
}
