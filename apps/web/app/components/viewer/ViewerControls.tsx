// ViewerControls — the shared DOM control rows for the Phase 4
// viewers. Both the character viewer and the scene preview use these,
// so a clip button behaves the same in both. All state lives in the
// AnimationStateManager; these buttons only dispatch. Controls that
// cannot do anything real are disabled with the reason in plain text —
// never a button that pretends to work.
"use client";

import {
  ANIMATION_CLIPS,
  CAMERA_PRESETS,
  useAnimationState,
} from "./AnimationStateManager";
import { LIGHTING_PRESETS } from "./LightingAndEffects";

export function ClipControls() {
  const { state, dispatch } = useAnimationState();
  return (
    <div>
      <div className="chips" role="group" aria-label="Animation clips">
        {ANIMATION_CLIPS.map((c) => (
          <button
            key={c.clip}
            type="button"
            className={state.clip === c.clip ? "chip active" : "chip"}
            aria-pressed={state.clip === c.clip}
            onClick={() => dispatch({ type: "playClip", clip: c.clip })}
            title={`${c.description} (${c.duration})`}
          >
            {c.label} · {c.duration}
          </button>
        ))}
      </div>
      <div className="btnrow" style={{ marginTop: 0 }}>
        <button
          className="btn secondary small"
          type="button"
          onClick={() => dispatch({ type: "togglePlay" })}
          aria-pressed={!state.playing}
        >
          {state.playing ? "⏸ Pause" : "▶ Play"}
        </button>
        <button
          className="btn small"
          type="button"
          onClick={() => dispatch({ type: "setForm", form: state.form === "director" ? "camera" : "director" })}
        >
          ⇄ Transform into {state.form === "director" ? "a camera" : "a director"}
        </button>
      </div>
      <p style={{ fontSize: 13, color: "var(--muted)", margin: "8px 0 0" }}>
        {state.clip === "transform" && state.form === "camera"
          ? "Camera form — the transform is held at its end pose, with a gentle idle sway. Transform back to return to the director."
          : state.clip === "transform"
            ? "Transforming…"
            : state.playing
              ? `${ANIMATION_CLIPS.find((c) => c.clip === state.clip)?.description ?? ""} Reel is a ${state.form === "director" ? "director" : "camera"} right now.`
              : "Paused — the animation is held exactly where it stopped."}
      </p>
    </div>
  );
}

export function CameraControls({ movePreview = false }: { movePreview?: boolean }) {
  const { state, dispatch } = useAnimationState();
  return (
    <div>
      <div className="chips" role="group" aria-label="Camera positions">
        {CAMERA_PRESETS.map((c) => (
          <button
            key={c.preset}
            type="button"
            className={state.cameraPreset === c.preset && state.cameraMode !== "move" ? "chip active" : "chip"}
            aria-pressed={state.cameraPreset === c.preset}
            onClick={() => dispatch({ type: "setCameraPreset", preset: c.preset })}
            title={c.description}
          >
            {c.label}
          </button>
        ))}
      </div>
      <div className="btnrow" style={{ marginTop: 0 }}>
        <button
          className="btn secondary small"
          type="button"
          onClick={() => dispatch({ type: "zoomOut" })}
          aria-label="Zoom out"
        >
          − Zoom out
        </button>
        <button
          className="btn secondary small"
          type="button"
          onClick={() => dispatch({ type: "zoomIn" })}
          aria-label="Zoom in"
        >
          + Zoom in
        </button>
        <button
          className="btn secondary small"
          type="button"
          onClick={() => dispatch({ type: "toggleAutoRotate" })}
          aria-pressed={state.autoRotate}
        >
          {state.autoRotate ? "■ Stop turning" : "↻ Turntable"}
        </button>
      </div>
      {movePreview ? (
        <div className="btnrow" style={{ marginTop: 12 }}>
          <button
            className="btn small"
            type="button"
            disabled={state.cameraMode === "move"}
            onClick={() => dispatch({ type: "setCameraMode", mode: "move" })}
          >
            {state.cameraMode === "move" ? "Camera move playing…" : "▶ Preview camera move"}
          </button>
          {state.cameraMode === "move" ? (
            <button
              className="btn secondary small"
              type="button"
              onClick={() => dispatch({ type: "setCameraMode", mode: "orbit" })}
            >
              Skip move
            </button>
          ) : null}
        </div>
      ) : null}
      <p style={{ fontSize: 13, color: "var(--muted)", margin: "8px 0 0" }}>
        Drag the stage to rotate 360° · pinch or scroll to zoom
        {state.cameraMode === "move" ? " · the camera move is playing — drag the stage or tap Skip to take over." : ""}
      </p>
    </div>
  );
}

export function LightingControls() {
  const { state, dispatch } = useAnimationState();
  return (
    <div>
      <div className="chips" role="group" aria-label="Lighting">
        {LIGHTING_PRESETS.map((p) => (
          <button
            key={p.preset}
            type="button"
            className={state.lighting === p.preset ? "chip active" : "chip"}
            aria-pressed={state.lighting === p.preset}
            onClick={() => dispatch({ type: "setLighting", lighting: p.preset })}
            title={p.description}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="btnrow" style={{ marginTop: 0 }}>
        <button
          className="btn secondary small"
          type="button"
          onClick={() => dispatch({ type: "toggleEffects" })}
          aria-pressed={state.effects}
        >
          {state.effects ? "✦ Atmosphere on" : "✦ Atmosphere off"}
        </button>
      </div>
      <p style={{ fontSize: 13, color: "var(--muted)", margin: "8px 0 0" }}>
        {LIGHTING_PRESETS.find((p) => p.preset === state.lighting)?.description ?? ""}
      </p>
    </div>
  );
}

/** Expression previews — honest: Reel has no facial rig, so there is
    nothing to preview. The buttons are disabled and the reason is
    stated, rather than a fake expression picker. */
export function ExpressionControls() {
  return (
    <div>
      <div className="chips" role="group" aria-label="Expression previews (not available)">
        {["Neutral", "Curious", "Determined"].map((e) => (
          <button key={e} type="button" className="chip" disabled title="Reel has no facial rig, so expressions cannot be previewed.">
            {e}
          </button>
        ))}
      </div>
      <p style={{ fontSize: 13, color: "var(--muted)", margin: "8px 0 0" }}>
        Expressions are not available for Reel — his face is a camera lens with no facial rig.
        Expressions for the Gita characters live in their written look descriptions until a 3D model is built.
      </p>
    </div>
  );
}
