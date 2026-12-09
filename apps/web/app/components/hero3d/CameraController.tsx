// CameraController — subtle pointer parallax for the hero camera.
// The camera drifts a little toward the pointer and always looks at the
// character's chest, so the hero feels alive without ever spinning away.
// GSAP owns the entrance dolly (camera z) via the shared dolly ref; this
// controller only adds the pointer offset on top of it each frame.
import { useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

export function CameraController({
  dolly,
  enabled,
}: {
  /** Mutable { z } dolly distance, animated by GSAP in the engine. */
  dolly: React.MutableRefObject<number>;
  /** False while the hero is offscreen or reduced-motion is on. */
  enabled: boolean;
}) {
  const camera = useThree((s) => s.camera);
  const pointer = useThree((s) => s.pointer);
  const target = useRef(new THREE.Vector3(0, 1.15, 0));
  const lookTarget = useRef(new THREE.Vector3(0, 1.1, 0));

  useFrame((_, delta) => {
    if (!enabled) return;
    const k = 1 - Math.exp(-delta * 3.5);
    target.current.set(
      THREE.MathUtils.lerp(target.current.x, pointer.x * 0.35, k),
      THREE.MathUtils.lerp(target.current.y, 1.15 + pointer.y * 0.22, k),
      dolly.current,
    );
    camera.position.lerp(target.current, k);
    camera.lookAt(lookTarget.current);
  });

  return null;
}
