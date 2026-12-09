// ReelScene — the R3F scene shared by the Phase 4 viewers. It loads
// the REAL "Reel" GLB through the hero's AssetLoader (useDirectorGLB —
// reused, not duplicated) and plays its three real clips under the
// AnimationStateManager: the manager owns the state, this scene only
// executes it. The hero's MechanicalTransformationEngine is NOT reused
// here on purpose: it owns its own auto-transform state machine for
// the landing, and a viewer needs externally-driven clip control.
//
// Camera: drei OrbitControls for 360° rotation + pinch/wheel zoom
// (orbit mode). Camera presets and the camera-movement preview drive
// the camera directly (controls disabled while they run) and hand
// control back to OrbitControls when they finish; any pointer drag
// cancels a running move preview immediately.
//
// PreviewSet is a PROCEDURAL set (floor, backdrop, pillars, platform)
// — geometry only, no downloaded assets — and is labelled as a preview
// stage wherever it is shown. It is never the generated scene.
"use client";

import { Suspense, useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, OrbitControls, Sparkles } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import gsap from "gsap";
import { useDirectorGLB } from "@/app/components/hero3d/AssetLoader";
import {
  useAnimationState,
  type CameraPreset,
  type ClipName,
  type DirectorForm,
} from "./AnimationStateManager";
import { lightingSpec } from "./LightingAndEffects";

const CLIP = { entrance: "entrance", idle: "idle", transform: "transform" } as const;

/** Camera preset positions + what each one looks at. The close-up
    looks at the FACE (y ≈ 1.9, the lens), not the chest — looking at
    the chest from 2.6 away cropped the head out of frame. In camera
    form the lens sits LOWER (y ≈ 1.15 at the transform end pose,
    measured from the GLB), so the close-up looks at the lens there
    instead — the director-form target cropped it half out of frame
    (Phase 4 QA BUG-2). No other preset is per-form. */
const PRESET_POSITIONS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  wide: { pos: [0, 1.3, 6.5], target: [0, 1.1, 0] },
  front: { pos: [0, 1.15, 4.4], target: [0, 1.15, 0] },
  side: { pos: [5.2, 1.3, 0.8], target: [0, 1.1, 0] },
  close: { pos: [0, 1.9, 2.8], target: [0, 1.9, 0] },
};
function presetView(preset: CameraPreset, zoom: number, form: DirectorForm = "director"): { pos: THREE.Vector3; target: THREE.Vector3 } {
  const p = PRESET_POSITIONS[preset];
  // Close-up is per-form: director form looks at the face (y ≈ 1.9),
  // camera form looks at the lens (y ≈ 1.15). The camera height moves
  // with the target so the framing stays level.
  const lookY = preset === "close" && form === "camera" ? 1.15 : p.target[1];
  const camY = preset === "close" && form === "camera" ? 1.15 : p.pos[1];
  const target = new THREE.Vector3(p.target[0], lookY, p.target[2]);
  const pos = new THREE.Vector3(p.pos[0], camY, p.pos[2]);
  // zoom > 1 moves the camera closer along the preset ray.
  return { pos: target.clone().add(pos.sub(target).divideScalar(zoom)), target };
}

/** Real lights for the active lighting preset + procedural environment. */
function LightingRig() {
  const { state } = useAnimationState();
  const spec = lightingSpec(state.lighting);
  const scene = useThree((s) => s.scene);
  const gl = useThree((s) => s.gl);

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    return () => {
      scene.environment = null;
      env.dispose();
      pmrem.dispose();
    };
  }, [scene, gl]);

  useEffect(() => {
    scene.environmentIntensity = spec.envIntensity;
    gl.toneMappingExposure = spec.exposure;
  }, [scene, gl, spec]);

  return (
    <>
      <ambientLight intensity={spec.ambient} />
      <directionalLight position={[2.5, 4, 3]} intensity={spec.keyIntensity} color={spec.keyColor} />
      <pointLight position={[-2.5, 2.5, -2]} intensity={spec.fillIntensity} color="#d3ab6e" distance={8} />
      <pointLight position={[0, 3, -3]} intensity={spec.rimIntensity} color="#e8c98f" distance={8} />
    </>
  );
}

/** Procedural preview set — floor, curved backdrop, pillars, platform.
    Geometry only. The UI around it labels it a preview stage. */
export function PreviewSet() {
  return (
    <group>
      {/* Floor */}
      <mesh position={[0, -0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[4.5, 48]} />
        <meshStandardMaterial color="#1a1626" roughness={0.9} metalness={0.1} />
      </mesh>
      {/* Curved backdrop */}
      <mesh position={[0, 2, -3.4]} rotation={[0, 0, 0]}>
        <cylinderGeometry args={[4.2, 4.2, 4.5, 48, 1, true, Math.PI * 0.15, Math.PI * 0.7]} />
        <meshStandardMaterial color="#221b3a" roughness={0.95} metalness={0} side={THREE.DoubleSide} />
      </mesh>
      {/* Pillars */}
      <mesh position={[-2.6, 1.1, -2.2]}>
        <boxGeometry args={[0.5, 2.2, 0.5]} />
        <meshStandardMaterial color="#2e2940" roughness={0.8} metalness={0.2} />
      </mesh>
      <mesh position={[2.6, 1.1, -2.2]}>
        <boxGeometry args={[0.5, 2.2, 0.5]} />
        <meshStandardMaterial color="#2e2940" roughness={0.8} metalness={0.2} />
      </mesh>
      {/* Gold trim on the pillars */}
      <mesh position={[-2.6, 2.24, -2.2]}>
        <boxGeometry args={[0.56, 0.08, 0.56]} />
        <meshStandardMaterial color="#d3ab6e" roughness={0.35} metalness={0.8} />
      </mesh>
      <mesh position={[2.6, 2.24, -2.2]}>
        <boxGeometry args={[0.56, 0.08, 0.56]} />
        <meshStandardMaterial color="#d3ab6e" roughness={0.35} metalness={0.8} />
      </mesh>
      {/* Low platform under Reel */}
      <mesh position={[0, 0.06, 0]}>
        <cylinderGeometry args={[1.3, 1.45, 0.12, 48]} />
        <meshStandardMaterial color="#17141f" roughness={0.7} metalness={0.3} />
      </mesh>
    </group>
  );
}

/** Camera rig: preset glides + camera-movement preview (GSAP). */
function CameraRig({ controlsRef }: { controlsRef: React.RefObject<OrbitControlsImpl | null> }) {
  const { state, dispatch } = useAnimationState();
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const moveTween = useRef<gsap.core.Tween | null>(null);
  const modeRef = useRef(state.cameraMode);
  modeRef.current = state.cameraMode;

  // A drag on the canvas cancels a running camera move immediately —
  // the user's hand always wins over the preview.
  useEffect(() => {
    const el = gl.domElement;
    const cancel = () => {
      if (modeRef.current === "move") {
        moveTween.current?.kill();
        moveTween.current = null;
        dispatch({ type: "setCameraMode", mode: "orbit" });
      }
    };
    el.addEventListener("pointerdown", cancel);
    return () => el.removeEventListener("pointerdown", cancel);
  }, [gl, dispatch]);

  // Preset glide: lerp toward the preset position and look target,
  // then hand back to orbit.
  useFrame((_, delta) => {
    if (state.cameraMode !== "preset") return;
    const { pos, target } = presetView(state.cameraPreset, state.zoom, state.form);
    const k = 1 - Math.exp(-delta * 3);
    camera.position.lerp(pos, k);
    camera.lookAt(target);
    if (camera.position.distanceTo(pos) < 0.05) {
      camera.position.copy(pos);
      const controls = controlsRef.current;
      if (controls) controls.target.copy(target);
      dispatch({ type: "setCameraMode", mode: "orbit" });
    }
  });

  // Camera-movement preview: wide -> close-up -> side, one smooth pass.
  // GSAP owns the path; pausing the viewer pauses the move too.
  useEffect(() => {
    if (state.cameraMode !== "move") return;
    const controls = controlsRef.current;
    if (controls) controls.enabled = false;
    const proxy = { t: 0 };
    const views = (["wide", "close", "side"] as const).map((p) => presetView(p, state.zoom, state.form));
    camera.position.copy(views[0].pos);
    camera.lookAt(views[0].target);
    moveTween.current = gsap.to(proxy, {
      t: views.length - 1,
      duration: 7,
      ease: "power1.inOut",
      paused: !state.playing,
      onUpdate: () => {
        const i = Math.min(views.length - 2, Math.floor(proxy.t));
        const f = proxy.t - i;
        camera.position.lerpVectors(views[i].pos, views[i + 1].pos, f);
        const look = views[i].target.clone().lerp(views[i + 1].target, f);
        camera.lookAt(look);
      },
      onComplete: () => {
        moveTween.current = null;
        dispatch({ type: "setCameraMode", mode: "orbit" });
      },
    });
    return () => {
      moveTween.current?.kill();
      moveTween.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.cameraMode]);

  // Play/pause also pauses the camera move.
  useEffect(() => {
    if (moveTween.current) moveTween.current.paused(!state.playing);
  }, [state.playing]);

  return null;
}

export function ReelScene({ showSet }: { showSet: boolean }) {
  const { state, dispatch } = useAnimationState();
  const { scene, animations } = useDirectorGLB();
  const group = useRef<THREE.Group>(null!);
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionsRef = useRef<Map<string, THREE.AnimationAction>>(new Map());
  const currentRef = useRef<THREE.AnimationAction | null>(null);
  const formRef = useRef(state.form);
  const clipRef = useRef<ClipName | null>(null);
  const busyRef = useRef(false);
  const clockRef = useRef(0);

  // Mixer + actions, built once the GLB is in.
  useEffect(() => {
    const mixer = new THREE.AnimationMixer(scene);
    mixerRef.current = mixer;
    const map = new Map<string, THREE.AnimationAction>();
    for (const clip of animations) map.set(clip.name, mixer.clipAction(clip));
    actionsRef.current = map;

    const onFinished = (e: { action: THREE.AnimationAction }) => {
      const action = e.action;
      if (action === map.get(CLIP.entrance)) {
        dispatch({ type: "playClip", clip: "idle" });
      } else if (action === map.get(CLIP.transform)) {
        busyRef.current = false;
        if (formRef.current === "camera") {
          // Hold the camera pose: pause the transform at its end and
          // let the group bob carry the idle life (there is no camera
          // idle clip — holding + procedural bob is the honest idle).
          action.paused = true;
          dispatch({ type: "transformFinished", form: "camera" });
        } else {
          dispatch({ type: "transformFinished", form: "director" });
        }
      }
    };
    mixer.addEventListener("finished", onFinished);
    return () => {
      mixer.removeEventListener("finished", onFinished);
      mixer.stopAllAction();
      mixer.uncacheRoot(scene);
      mixerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, animations]);

  function fadeTo(name: string, duration: number, reverse = false) {
    const map = actionsRef.current;
    const next = map.get(name);
    if (!next) return;
    const prev = currentRef.current;
    if (prev && prev !== next) prev.fadeOut(duration);
    next.reset();
    next.setLoop(name === CLIP.idle ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
    next.clampWhenFinished = name !== CLIP.idle;
    next.paused = false;
    if (reverse) {
      next.time = next.getClip().duration;
      next.timeScale = -1;
    } else {
      next.timeScale = 1;
    }
    next.fadeIn(duration).play();
    currentRef.current = next;
  }

  // Clip requests from the manager (buttons, transform toggle, a
  // transform finishing back to director). The effect depends on
  // clipSeq ONLY: it runs once per fresh request (and once on mount,
  // starting the idle loop). A transform finishing as a camera does
  // not bump clipSeq, so it cannot re-trigger itself in reverse.
  useEffect(() => {
    if (!mixerRef.current) return;
    if (state.clip === clipRef.current && state.clip !== CLIP.transform) return;
    clipRef.current = state.clip;
    if (state.clip === CLIP.transform) {
      if (busyRef.current) return;
      busyRef.current = true;
      // Target form: a setForm action names it outright; a plain
      // "play the transform clip" toggles to the other form.
      const targetForm =
        state.form !== formRef.current
          ? state.form
          : formRef.current === "director"
            ? "camera"
            : "director";
      const reverse = formRef.current === "camera";
      formRef.current = targetForm;
      fadeTo(CLIP.transform, 0.4, reverse);
    } else {
      busyRef.current = false;
      formRef.current = state.form;
      fadeTo(state.clip, 0.4);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.clipSeq]);

  // Play/pause pauses the current action where it is (never resets it).
  useEffect(() => {
    const current = currentRef.current;
    if (current) current.paused = !state.playing;
  }, [state.playing]);

  useFrame((_, delta) => {
    const mixer = mixerRef.current;
    if (mixer) mixer.update(delta);
    // Procedural idle life for the held camera form.
    if (formRef.current === "camera" && !busyRef.current && group.current) {
      clockRef.current += delta;
      group.current.position.y = 0.03 * Math.sin(clockRef.current * 1.4);
      group.current.rotation.y = 0.04 * Math.sin(clockRef.current * 0.7);
    } else if (group.current) {
      group.current.position.y = 0;
      group.current.rotation.y = 0;
    }
  });

  return (
    <>
      <LightingRig />
      {showSet ? <PreviewSet /> : null}
      <group ref={group}>
        <Suspense fallback={null}>
          {/* Same orientation fix as the hero: the glTF exporter maps
              Blender +Y (the character's front) to glTF -Z, so the
              loaded scene is rotated 180° to face the viewer. */}
          <primitive object={scene} position={[0, showSet ? 0.12 : 0, 0]} rotation={[0, Math.PI, 0]} />
        </Suspense>
      </group>
      {state.effects ? (
        <Sparkles count={36} scale={[4.5, 3.2, 2.5]} position={[0, 1.3, 0]} size={2.2} speed={0.3} color="#e8c98f" opacity={0.55} />
      ) : null}
      <ContactShadows position={[0, showSet ? 0.12 : 0.001, 0]} opacity={0.55} scale={6} blur={2.2} far={2.5} />
      <OrbitControls
        ref={controlsRef}
        makeDefault
        enabled={state.cameraMode === "orbit"}
        enableDamping
        dampingFactor={0.12}
        autoRotate={state.autoRotate && state.playing}
        autoRotateSpeed={1.2}
        minDistance={2}
        maxDistance={10}
        maxPolarAngle={Math.PI * 0.62}
        target={[0, 1.1, 0]}
      />
      <CameraRig controlsRef={controlsRef} />
    </>
  );
}
