// HeroCanvas — the R3F Canvas for the hero stage, split out of
// CinematicHero3D so next/dynamic can lazy-load the whole three/drei
// chunk (it only ever renders client-side).
"use client";

import { Canvas } from "@react-three/fiber";
import * as THREE from "three";
import { Component, useEffect, useRef, useState, type ReactNode } from "react";
import {
  MechanicalTransformationEngine,
  type DirectorForm,
} from "./MechanicalTransformationEngine";

/** Minimal error boundary: a renderer failure must fall back to the
 *  designed poster tier, never a blank hero. */
function HeroErrorBoundary({
  children,
  onError,
}: {
  children: React.ReactNode;
  onError: () => void;
}) {
  return (
    <ErrorBoundaryInner onError={onError}>{children}</ErrorBoundaryInner>
  );
}

class ErrorBoundaryInner extends Component<
  { children: ReactNode; onError: () => void },
  { failed: boolean }
> {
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

export default function HeroCanvas({
  form,
  visible,
  onFirstFrame,
  onFailed,
  onFormChange,
}: {
  form: DirectorForm;
  visible: boolean;
  onFirstFrame: () => void;
  onFailed: () => void;
  onFormChange: (form: DirectorForm) => void;
}) {
  const [isSmall, setIsSmall] = useState(false);
  const failedRef = useRef(false);
  const fail = () => {
    if (!failedRef.current) {
      failedRef.current = true;
      onFailed();
    }
  };

  useEffect(() => {
    setIsSmall(window.innerWidth < 768);
  }, []);

  // DPR cap: 1.5 on phones, 2 on desktop (AURI used the same split).
  const dpr = isSmall ? 1.5 : 2;

  return (
    <div className="hero3d-canvas-wrap" aria-hidden={false}>
      <HeroErrorBoundary onError={fail}>
        <Canvas
          dpr={dpr}
          frameloop={visible ? "always" : "never"}
          gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
          camera={{ fov: 35, position: [0, 1.15, 6.5] }}
          onCreated={({ gl }) => {
            gl.toneMapping = THREE.NeutralToneMapping;
            gl.toneMappingExposure = 1.15;
            gl.domElement.addEventListener("webglcontextlost", (e) => {
              e.preventDefault();
              fail();
            });
            gl.domElement.addEventListener("webglcontextrestored", () => {});
          }}
          onError={fail}
          style={{ position: "absolute", inset: 0 }}
        >
          <MechanicalTransformationEngine
            form={form}
            visible={visible}
            onFirstFrame={onFirstFrame}
            onFormChange={onFormChange}
          />
        </Canvas>
      </HeroErrorBoundary>
    </div>
  );
}
