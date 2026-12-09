// CinematicScenePreview — the card that mounts the 3D scene preview
// on the Storyboard page (Phase 4, directive §16). It pairs the
// preview stage with the scene's real 2D still, side by side, each
// labelled for what it is: the stage is a PREVIEW STAGE for testing
// camera and lighting (Reel standing in a procedural set), the still
// is a 2D reference. Neither is presented as the generated scene.
"use client";

import { useState } from "react";
import { Storyboard3DViewer } from "./Storyboard3DViewer";

export interface PreviewScene {
  order: number;
  title: string;
  location: string;
  stillUrl: string | null;
  stillCaption: string;
}

export function CinematicScenePreview({ scenes }: { scenes: PreviewScene[] }) {
  const [selected, setSelected] = useState(0);
  const scene = scenes[selected] ?? scenes[0];
  if (!scene) return null;

  return (
    <div className="card" data-cinematic-preview>
      <div className="row between">
        <h2 style={{ margin: 0 }}>3D scene preview — preview stage</h2>
        <span className="pill">Preview stage · not the generated scene</span>
      </div>
      <p>
        A stage for testing camera positions, movement and lighting before anything is rendered.
        Reel stands in for the characters — the demo project has no scene 3D assets, so this is a
        procedural set, not the scene itself. The real framing is checked against the 2D still below.
      </p>
      <div className="chips" role="group" aria-label="Preview a scene">
        {scenes.map((s, i) => (
          <button
            key={s.order}
            type="button"
            className={i === selected ? "chip active" : "chip"}
            aria-pressed={i === selected}
            onClick={() => setSelected(i)}
          >
            Scene {s.order} — {s.title}
          </button>
        ))}
      </div>
      <p style={{ fontSize: 14, margin: "4px 0 12px" }}>
        <b>Previewing:</b> Scene {scene.order} — {scene.title} · {scene.location}
      </p>
      <Storyboard3DViewer key={scene.order} sceneLabel={`Scene ${scene.order} — ${scene.title}`} />
      <h3 style={{ margin: "20px 0 4px" }}>2D reference still — Scene {scene.order}</h3>
      {scene.stillUrl ? (
        <figure style={{ margin: 0 }}>
          <img src={scene.stillUrl} alt={scene.stillCaption} loading="lazy" style={{ borderRadius: 12 }} />
          <figcaption style={{ fontSize: 13, color: "var(--muted)", padding: "6px 2px" }}>
            {scene.stillCaption} — a 2D reference still, not an interactive 3D environment.
          </figcaption>
        </figure>
      ) : (
        <p style={{ fontSize: 14 }}>No still exists for this scene yet — link one at Gate 2.</p>
      )}
    </div>
  );
}
