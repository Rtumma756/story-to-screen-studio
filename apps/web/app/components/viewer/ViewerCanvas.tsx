// ViewerCanvas — the shared R3F canvas wrapper for the Phase 4
// viewers (character viewer + scene preview). Same fallback tiers as
// the Phase 2 hero (CinematicHero3D), same rules, so the iOS lessons
// apply identically:
//
//   poster-reduced-motion — reduced motion is on: the canvas never
//     mounts, the GLB is never fetched; the poster stills show.
//   poster-loading        — animated poster cover while the GLB loads.
//   canvas                — the live R3F scene.
//   poster-failed         — WebGL/context failure: designed 2D poster.
//
// The canvas is lazy (this module is only ever imported through
// next/dynamic, ssr false), mounts only near the viewport, pauses
// offscreen (frameloop never), DPR is capped (1.5 mobile / 2 desktop),
// powerPreference is "low-power". A real iPhone in real Safari is
// still the discriminator — Playwright WebKit is software GL, and
// AURI proved that can mount a canvas a real phone cannot.
"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Component, useEffect, useRef, useState, type ReactNode } from "react";

export type ViewerTier = "poster-reduced-motion" | "poster-loading" | "canvas" | "poster-failed";

function readReducedMotion(): boolean {
  if (typeof document === "undefined") return false;
  return document.documentElement.dataset.reduceMotion === "true";
}

function ViewerErrorBoundary({ children, onError }: { children: ReactNode; onError: () => void }) {
  return <ErrorBoundaryInner onError={onError}>{children}</ErrorBoundaryInner>;
}

class ErrorBoundaryInner extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export default function ViewerCanvas({
  children,
  posterSrc,
  posterAlt,
  caption,
  tierName,
  onFirstFrame,
}: {
  /** The R3F scene (ReelScene) — rendered inside the Canvas. */
  children: ReactNode;
  /** Poster still shown while loading / reduced motion / failed. */
  posterSrc: string;
  posterAlt: string;
  /** Caption under the poster. */
  caption: string;
  /** Short name used in the tier attribute, e.g. "character" / "scene". */
  tierName: string;
  onFirstFrame?: () => void;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const reducedMotionRef = useRef(false);
  const [nearViewport, setNearViewport] = useState(false);
  const [visible, setVisible] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [isSmall, setIsSmall] = useState(false);
  const failedRef = useRef(false);
  const firstFrameRef = useRef(false);

  const fail = () => {
    if (!failedRef.current) {
      failedRef.current = true;
      setFailed(true);
    }
  };
  const firstFrame = () => {
    if (!firstFrameRef.current) {
      firstFrameRef.current = true;
      setReady(true);
      onFirstFrame?.();
    }
  };

  useEffect(() => {
    const rm = readReducedMotion();
    reducedMotionRef.current = rm;
    setReducedMotion(rm);
    setIsSmall(window.innerWidth < 768);
  }, []);

  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setNearViewport(true);
      setVisible(true);
      return;
    }
    const near = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setNearViewport(true);
          near.disconnect();
        }
      },
      { rootMargin: "240px" },
    );
    near.observe(el);
    const vis = new IntersectionObserver(
      (entries) => setVisible(!!entries[0]?.isIntersecting),
      { threshold: 0.05 },
    );
    vis.observe(el);
    return () => {
      near.disconnect();
      vis.disconnect();
    };
  }, []);

  const tier: ViewerTier = reducedMotion
    ? "poster-reduced-motion"
    : failed
      ? "poster-failed"
      : ready
        ? "canvas"
        : "poster-loading";
  const showCanvas = !reducedMotion && !failed && nearViewport;

  return (
    <div
      ref={stageRef}
      className="viewer-stage"
      data-viewer-tier={tier}
      data-viewer={tierName}
      role="img"
      aria-label={posterAlt}
    >
      <div className={`viewer-poster ${ready ? "viewer-poster-hidden" : ""}`} aria-hidden={ready}>
        <img src={posterSrc} alt="" width={900} height={900} />
        <div className="viewer-poster-glow" />
        <p className="viewer-poster-caption">
          {reducedMotion
            ? `${caption} — stills, motion reduced`
            : failed
              ? `${caption} — 3D unavailable on this device, showing a still`
              : `${caption} — 3D loading…`}
        </p>
      </div>
      {showCanvas && (
        <div className="viewer-canvas-wrap">
          <ViewerErrorBoundary onError={fail}>
            <Canvas
              dpr={isSmall ? 1.5 : 2}
              frameloop={visible ? "always" : "never"}
              gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
              camera={{ fov: 35, position: [0, 1.3, 6.5] }}
              onCreated={({ gl }) => {
                gl.toneMapping = THREE.NeutralToneMapping;
                gl.toneMappingExposure = 1.15;
                gl.domElement.addEventListener("webglcontextlost", (e) => {
                  e.preventDefault();
                  fail();
                });
              }}
              onError={fail}
              onPointerMissed={() => {}}
              style={{ position: "absolute", inset: 0 }}
            >
              {children}
              <FirstFrameWatcher onFirstFrame={firstFrame} />
            </Canvas>
          </ViewerErrorBoundary>
        </div>
      )}
    </div>
  );
}

/** Calls onFirstFrame once the canvas has rendered a frame. Lives
    inside the Canvas so it can use useFrame. */
function FirstFrameWatcher({ onFirstFrame }: { onFirstFrame: () => void }) {
  const done = useRef(false);
  useFrame(() => {
    if (!done.current) {
      done.current = true;
      onFirstFrame();
    }
  });
  return null;
}
