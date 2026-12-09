// CinematicHero3D — the Phase 2 hero stage.
//
// Tiers (data-hero3d-tier, for QA probing):
//   poster-reduced-motion — the user asked for reduced motion: the 3D
//     canvas never mounts; the two Blender poster stills crossfade.
//   poster-loading        — poster cover while the GLB / canvas loads.
//     The poster is ANIMATED (float + crossfade + shimmer) so the load
//     window reads as alive, never as a broken hero (AURI fix4 lesson:
//     a static cover during a 19-33 s first frame was misread as "flat").
//   canvas                — the live R3F scene.
//   poster-failed         — WebGL/context creation failed: the designed
//     2D poster presentation, never a blank or black hero.
//
// Reduced motion is read from ONE source of truth —
// document.documentElement.dataset.reduceMotion, set by the layout inline
// script from the stored "studio-motion" override or the OS query. The
// raw matchMedia query is never read here (AURI fix3: a second,
// disagreeing read is what silently forced the SVG tier there).
//
// Performance: the 3D chunk is lazy (next/dynamic, ssr false) and mounts
// only when the hero is near the viewport; rendering pauses offscreen
// (frameloop never); devicePixelRatio is capped (1.5 mobile / 2 desktop);
// the GLB is preloaded as soon as the hero is near.
"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import type { DirectorForm } from "./MechanicalTransformationEngine";

const HeroCanvas = dynamic(() => import("./HeroCanvas"), { ssr: false });

export type HeroTier =
  | "poster-reduced-motion"
  | "poster-loading"
  | "canvas"
  | "poster-failed";

function readReducedMotion(): boolean {
  if (typeof document === "undefined") return false;
  return document.documentElement.dataset.reduceMotion === "true";
}

export function CinematicHero3D() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const reducedMotionRef = useRef(false);
  const [nearViewport, setNearViewport] = useState(false);
  const [visible, setVisible] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [form, setForm] = useState<DirectorForm>("director");

  useEffect(() => {
    const rm = readReducedMotion();
    reducedMotionRef.current = rm;
    setReducedMotion(rm);
  }, []);

  // Mount the 3D chunk when the hero is near, pause rendering offscreen.
  // The preload is a dynamic import (never a static one): a static import
  // of the GLB loader would drag three/drei into the landing page's
  // initial bundle and defeat the lazy load. Reduced-motion users never
  // fetch the GLB or the decoder at all.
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
          if (!reducedMotionRef.current) {
            void import("./AssetLoader").then((m) => m.preloadDirectorGLB());
          }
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

  const tier: HeroTier = reducedMotion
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
      className="hero3d-stage"
      data-hero3d-tier={tier}
      data-hero3d-form={form}
      role="img"
      aria-label={
        form === "director"
          ? "Reel, the mechanical director — a robot director with a camera-lens face"
          : "Reel transformed into a cinema camera"
      }
    >
      {/* Poster tier: Blender renders of both forms. Always in the DOM
          under the canvas; it is the loading cover, the reduced-motion
          presentation, and the WebGL-failure fallback. */}
      <div className={`hero3d-poster ${ready ? "hero3d-poster-hidden" : ""}`} aria-hidden={ready}>
        <img
          src="/hero3d/poster-director.jpg"
          alt=""
          className={form === "director" ? "hero3d-poster-img active" : "hero3d-poster-img"}
          width={900}
          height={900}
        />
        <img
          src="/hero3d/poster-camera.jpg"
          alt=""
          className={form === "camera" ? "hero3d-poster-img active" : "hero3d-poster-img"}
          width={900}
          height={900}
        />
        <div className="hero3d-poster-glow" />
        <p className="hero3d-poster-caption">
          {reducedMotion
            ? "Reel, the mechanical director — stills, motion reduced"
            : failed
              ? "Reel, the mechanical director — 3D unavailable on this device, showing stills"
              : "Reel, the mechanical director — 3D loading…"}
        </p>
      </div>

      {showCanvas && (
        <HeroCanvas
          form={form}
          visible={visible}
          onFirstFrame={() => setReady(true)}
          onFailed={() => setFailed(true)}
          onFormChange={setForm}
        />
      )}

      <motion.div
        className="hero3d-controls"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5, duration: 0.4 }}
      >
        <button
          className="btn small hero3d-transform"
          type="button"
          onClick={() => setForm(form === "director" ? "camera" : "director")}
          aria-live="polite"
        >
          {form === "director" ? "⇄ Transform into a camera" : "⇄ Transform back to director"}
        </button>
        <p className="hero3d-note">
          Reel is an original Studio character — a director who becomes the camera.
        </p>
      </motion.div>
    </div>
  );
}
