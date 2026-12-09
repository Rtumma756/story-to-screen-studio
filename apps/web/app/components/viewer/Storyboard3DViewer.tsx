// Storyboard3DViewer — the Phase 4 interactive scene preview stage
// (directive §16). Reel is placed in a PROCEDURAL set (floor, curved
// backdrop, pillars, platform — geometry only) with real camera
// controls (360° orbit, zoom, presets), real lighting presets, and a
// camera-movement preview (wide → close-up → side, skippable, drag to
// take over). The demo project has NO scene 3D assets, so this is
// honestly a preview stage for testing camera and lighting — it is
// never presented as the actual generated scene, and the 2D still
// beside it stays labelled a 2D reference.
"use client";

import dynamic from "next/dynamic";
import { AnimationProvider, useAnimationState } from "./AnimationStateManager";
import { CameraControls, ClipControls, LightingControls } from "./ViewerControls";

const ViewerCanvas = dynamic(() => import("./ViewerCanvas"), { ssr: false });
const ReelScene = dynamic(
  () => import("./ReelScene").then((m) => ({ default: m.ReelScene })),
  { ssr: false },
);

function SceneStage({ sceneLabel }: { sceneLabel: string }) {
  const { state } = useAnimationState();
  // Same poster rule as the character viewer: while a transform is
  // requested, the poster shows the form being transformed into.
  const posterForm =
    state.clip === "transform"
      ? state.form === "director"
        ? "camera"
        : "director"
      : state.form;
  const poster = posterForm === "camera" ? "/hero3d/poster-camera.jpg" : "/hero3d/poster-director.jpg";
  return (
    <div data-viewer-state={`${state.clip}/${state.form}/${state.cameraMode}/${state.playing ? "playing" : "paused"}`}>
      <ViewerCanvas
        tierName="scene"
        posterSrc={poster}
        posterAlt={`Preview stage for ${sceneLabel} — Reel standing in a procedural set`}
        caption={`Preview stage — ${sceneLabel}`}
      >
        <ReelScene showSet />
      </ViewerCanvas>
    </div>
  );
}

export function Storyboard3DViewer({ sceneLabel }: { sceneLabel: string }) {
  return (
    <AnimationProvider>
      <div data-viewer="scene-viewer">
        <SceneStage sceneLabel={sceneLabel} />
        <h3 style={{ margin: "16px 0 4px" }}>Camera — drag the stage to explore</h3>
        <CameraControls movePreview />
        <h3 style={{ margin: "16px 0 4px" }}>Lighting &amp; atmosphere</h3>
        <LightingControls />
        <h3 style={{ margin: "16px 0 4px" }}>Character in the scene</h3>
        <ClipControls />
        <p style={{ fontSize: 13, color: "var(--muted)", margin: "8px 0 0" }}>
          Reel stands in for the scene&apos;s characters here — the Gita characters have no 3D models yet,
          so placement is tested with Reel while the real framing is checked against the 2D still below.
        </p>
      </div>
    </AnimationProvider>
  );
}
