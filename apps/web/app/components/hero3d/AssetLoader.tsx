// AssetLoader — loads the hero GLB with drei's useGLTF.
// The GLB is shipped RAW (uncompressed, 85 KB), not Draco: Draco would
// save only ~18 KB, but its decoder files (512 KB js + 192 KB wasm)
// cannot be uploaded by the Vercel deploy script at all (128 KB
// single-argument limit on the upload tool), and a CDN decoder would add
// a runtime dependency for almost no saving. Raw also skips the decoder
// WASM download entirely, so the first frame arrives sooner.
// This module is imported only by the lazily-loaded hero canvas (via a
// dynamic import), so the three/drei chunk loads only when the hero does.
import { useGLTF } from "@react-three/drei";

export const DIRECTOR_GLB_URL = "/hero3d/director.glb";

export function useDirectorGLB() {
  return useGLTF(DIRECTOR_GLB_URL);
}

// Preload the GLB as soon as the hero is near the viewport, so the first
// frame arrives earlier on cold loads (AURI fix4 lesson: the GLB fetch
// starting late is what stretched the first frame to ~19-33 s).
export function preloadDirectorGLB() {
  useGLTF.preload(DIRECTOR_GLB_URL);
}
