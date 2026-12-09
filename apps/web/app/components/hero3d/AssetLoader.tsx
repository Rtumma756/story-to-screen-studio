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

// WebGL availability probe — the same capability the viewer tiers
// depend on (a canvas that cannot create a context lands in
// poster-failed). A throwaway canvas is enough: getContext returns
// null exactly when the real canvas would fail to create one.
export function isWebGLAvailable(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    return !!(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

// Preload the GLB as soon as the hero is near the viewport, so the first
// frame arrives earlier on cold loads (AURI fix4 lesson: the GLB fetch
// starting late is what stretched the first frame to ~19-33 s).
// Gated on WebGL availability: a no-WebGL device would download a model
// it can never render (Phase 4 QA BUG-3). This is the single choke
// point — both the hero and the character viewer preload through here.
export function preloadDirectorGLB() {
  if (!isWebGLAvailable()) return;
  useGLTF.preload(DIRECTOR_GLB_URL);
}
