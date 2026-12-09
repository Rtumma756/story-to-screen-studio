// MechanicalTransformationEngine — the R3F scene for "Reel", the mechanical
// director. Plays the three GLB clips (entrance, idle, transform) as a small
// state machine:
//
//   entrance (once) -> idle-director (loop) -> transform (once, fwd or rev)
//   -> idle-camera (transform held at its end + a procedural group bob)
//   -> transform reversed -> idle-director ...
//
// The transform clip is authored once in Blender (director -> camera); the
// reverse direction replays it with timeScale -1, so one sequence covers
// both forms. GSAP owns the entrance camera dolly and a light pulse on
// each transformation; Framer Motion owns the UI around the canvas.
//
// AURI lessons applied here: powerPreference "low-power" (set on the
// Canvas), a held end pose instead of snapping back to the idle clip,
// and a first-frame callback so the poster cover can fade out exactly
// when the 3D actually appears.
import { Suspense, useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Sparkles } from "@react-three/drei";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import gsap from "gsap";
import { useDirectorGLB } from "./AssetLoader";
import { CameraController } from "./CameraController";

export type DirectorForm = "director" | "camera";

const CLIP = { entrance: "entrance", idle: "idle", transform: "transform" } as const;

export function MechanicalTransformationEngine({
  form,
  visible,
  onFirstFrame,
  onFormChange,
}: {
  /** Desired form, owned by the parent (also drives the poster tier). */
  form: DirectorForm;
  /** False while the hero is offscreen — the render loop pauses. */
  visible: boolean;
  /** Called once, on the first rendered 3D frame. */
  onFirstFrame: () => void;
  /** Engine asks the parent to flip the form (the one auto-transform). */
  onFormChange: (form: DirectorForm) => void;
}) {
  const { scene, animations } = useDirectorGLB();
  const group = useRef<THREE.Group>(null!);
  const dolly = useRef(6.5);
  const pulseLight = useRef<THREE.PointLight>(null!);
  const threeScene = useThree((s) => s.scene);
  const gl = useThree((s) => s.gl);

  // Procedural studio environment (RoomEnvironment + PMREM, no download):
  // the GLB metals (gold trim, dark metal) have almost no diffuse light,
  // so without an environment map they render near-black. This gives
  // them something to reflect, at zero network cost.
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    threeScene.environment = env;
    threeScene.environmentIntensity = 0.55;
    return () => {
      threeScene.environment = null;
      env.dispose();
      pmrem.dispose();
    };
  }, [threeScene, gl]);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionsRef = useRef<Map<string, THREE.AnimationAction>>(new Map());
  const currentRef = useRef<THREE.AnimationAction | null>(null);
  const formRef = useRef<DirectorForm>("director");
  const busyRef = useRef(false);
  const firstFrameRef = useRef(false);
  const autoDoneRef = useRef(false);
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
        fadeTo(CLIP.idle, 0.45);
      } else if (action === map.get(CLIP.transform)) {
        busyRef.current = false;
        if (formRef.current === "camera") {
          // Hold the camera pose: pause the transform at its end and let
          // the group bob carry the idle life (there is no camera idle
          // clip — holding + procedural bob is the honest idle).
          action.paused = true;
        } else {
          fadeTo(CLIP.idle, 0.45);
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
    next.setLoop(
      name === CLIP.idle ? THREE.LoopRepeat : THREE.LoopOnce,
      Infinity,
    );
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

  // Start: entrance, then idle. GSAP dollies the camera in.
  useEffect(() => {
    if (!mixerRef.current) return;
    fadeTo(CLIP.entrance, 0.3);
    const tween = gsap.to(dolly, { current: 4.4, duration: 1.8, ease: "power3.out" });
    const timer = window.setTimeout(() => {
      if (!autoDoneRef.current) {
        autoDoneRef.current = true;
        onFormChange("camera");
      }
    }, 3000);
    return () => {
      tween.kill();
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A form change from the parent drives the transformation.
  useEffect(() => {
    if (form === formRef.current || busyRef.current) return;
    const target = form;
    const wasCamera = formRef.current === "camera";
    formRef.current = target;
    busyRef.current = true;
    autoDoneRef.current = true;
    // Light pulse at the moment of change (GSAP).
    if (pulseLight.current) {
      gsap.fromTo(
        pulseLight.current,
        { intensity: 0 },
        { intensity: 50, duration: 0.45, yoyo: true, repeat: 1, ease: "power2.inOut" },
      );
    }
    fadeTo(CLIP.transform, 0.4, wasCamera);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form]);

  useFrame((state, delta) => {
    const mixer = mixerRef.current;
    if (mixer) mixer.update(delta);
    if (!firstFrameRef.current) {
      firstFrameRef.current = true;
      onFirstFrame();
    }
    // Procedural idle life for the held camera form.
    if (formRef.current === "camera" && !busyRef.current && group.current) {
      clockRef.current += delta;
      group.current.position.y = 0.03 * Math.sin(clockRef.current * 1.4);
      group.current.rotation.y = 0.04 * Math.sin(clockRef.current * 0.7);
    } else if (group.current) {
      group.current.position.y = 0;
      group.current.rotation.y = 0;
    }
    void state;
  });

  return (
    <group ref={group}>
      <ambientLight intensity={0.55} />
      <directionalLight position={[2.5, 4, 3]} intensity={1.9} color="#fff1d6" />
      <pointLight
        ref={pulseLight}
        position={[0, 2.2, 1.2]}
        intensity={0}
        color="#e8c98f"
        distance={6}
      />
      <pointLight position={[-2.5, 2.5, -2]} intensity={9} color="#d3ab6e" distance={8} />
      <Suspense fallback={null}>
        {/* The glTF exporter maps Blender +Y (the character's front) to
            glTF -Z, so the lens faces AWAY from a default camera at +Z.
            Turning the loaded scene 180° faces the lens at the viewer;
            the bone clips are unaffected (they are bone-local). */}
        <primitive object={scene} position={[0, 0, 0]} rotation={[0, Math.PI, 0]} />
      </Suspense>
      <Sparkles
        count={42}
        scale={[4.5, 3.2, 2.5]}
        position={[0, 1.3, 0]}
        size={2.2}
        speed={0.3}
        color="#e8c98f"
        opacity={0.55}
      />
      <ContactShadows position={[0, 0.001, 0]} opacity={0.55} scale={6} blur={2.2} far={2.5} />
      <CameraController dolly={dolly} enabled={visible} />
    </group>
  );
}
