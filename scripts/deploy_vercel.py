#!/usr/bin/env python3
"""Deploy apps/web to Vercel without the GitHub integration.

Why this exists: the Vercel account has no GitHub integration installed, so
`create_git_project` fails, and the shell cannot pass multi-MB payloads as
CLI arguments. So each small file is staged with the `upload_file` tool
(base64, one call per file) and `create_deployment` references them by SHA1.

Heavy demo media (stills/audio, ~35 MB) is NOT uploaded: the app serves it
from the public repo via NEXT_PUBLIC_MEDIA_BASE (raw.githubusercontent.com)
until Supabase Storage is wired. See docs/SUPABASE-SETUP.md.

NEXT_PUBLIC_MEDIA_BASE lives on the Vercel PROJECT (production + preview),
set once with the `create_project_env` tool — it is NOT passed per
deployment here, and a deploy without it makes every still/audio URL 404
(QA B1, Dec 8 2026). Value:
    https://raw.githubusercontent.com/Rtumma756/story-to-screen-studio/main/apps/web/public
If the env var is ever removed from the project, re-add it before deploying.

Usage:
    python3 scripts/deploy_vercel.py            # upload files, print refs JSON
    python3 scripts/deploy_vercel.py --deploy   # ...then create the deployment
    python3 scripts/deploy_vercel.py --deploy --target preview  # preview deployment (not production)
Preview deployments write .deploy-refs-preview.json so the production
refs file is never overwritten by a preview.
"""
import base64
import hashlib
import json
import os
import subprocess
import sys

TEAM_ID = "team_RioNrdga3Q1JDQxnbYBPW1HM"
PROJECT = "story-to-screen-studio"
WEB = os.path.join(os.path.dirname(__file__), "..", "apps", "web")
VERCEL = "/opt/hatch/bin/vercel"

FILES = [
    "package.json", "package-lock.json", "next.config.ts", "tsconfig.json",
    "app/layout.tsx", "app/globals.css", "app/page.tsx",
    "app/signin/page.tsx", "app/movies/page.tsx", "app/movies/[id]/page.tsx",
    "app/movies/[id]/write/page.tsx", "app/movies/[id]/review/page.tsx",
    "app/movies/[id]/gates/page.tsx",
    "app/movies/[id]/story/page.tsx", "app/movies/[id]/characters/page.tsx",
    "app/movies/[id]/library/page.tsx",
    "app/movies/[id]/storyboard/page.tsx", "app/movies/[id]/voices/page.tsx",
    "app/movies/[id]/production/page.tsx",
    "app/movies/films/page.tsx",
    "app/components/AppShell.tsx",
    "app/components/CinematicTransition.tsx",
    "app/components/viewer/AnimationStateManager.tsx",
    "app/components/viewer/LightingAndEffects.tsx",
    "app/components/viewer/ReelScene.tsx",
    "app/components/viewer/ViewerCanvas.tsx",
    "app/components/viewer/ViewerControls.tsx",
    "app/components/viewer/InteractiveCharacterViewer.tsx",
    "app/components/viewer/Storyboard3DViewer.tsx",
    "app/components/viewer/CinematicScenePreview.tsx",
    "app/components/hero3d/AssetLoader.tsx",
    "app/components/hero3d/CameraController.tsx",
    "app/components/hero3d/CinematicHero3D.tsx",
    "app/components/hero3d/HeroCanvas.tsx",
    "app/components/hero3d/MechanicalTransformationEngine.tsx",
    "app/new/page.tsx", "app/settings/page.tsx",
    "lib/seed.ts", "lib/store.ts", "lib/mockgen.ts", "lib/writing.ts",
    "lib/libraries.ts", "lib/supabase.ts",
    "public/manifest.json", "public/icon.svg", "public/favicon.ico", "public/sw.js",
    "public/hero3d/director.glb", "public/hero3d/poster-director.jpg",
    "public/hero3d/poster-camera.jpg",
    "public/demo/screenplay.json", "public/demo/characters.json",
    "public/demo/voice-options.json", "public/demo/music.json",
    "public/demo/stills.json", "public/demo/manifest.json",
    "public/demo/cue-timings-en.json", "public/demo/cue-timings-hi.json",
]


def call_tool(name, args):
    proc = subprocess.run(
        [VERCEL, "call-tool", "--name", name, "--arguments-json", json.dumps(args)],
        capture_output=True, text=True, timeout=120)
    if proc.returncode != 0:
        raise RuntimeError(f"{name} failed: {proc.stdout} {proc.stderr}")
    out = json.loads(proc.stdout)
    text = out["content"][0]["text"]
    return json.loads(text)


def main():
    target = "preview" if "--target" in sys.argv and "preview" in sys.argv else "production"
    refs_name = ".deploy-refs-preview.json" if target == "preview" else ".deploy-refs.json"
    refs = []
    for rel in FILES:
        path = os.path.join(WEB, rel)
        with open(path, "rb") as f:
            data = f.read()
        if len(data) > 90_000:
            print(f"SKIP {rel}: {len(data)} bytes is too large for one upload call")
            sys.exit(2)
        sha1 = hashlib.sha1(data).hexdigest()
        res = call_tool("upload_file", {
            "teamId": TEAM_ID,
            "contentLength": len(data),
            "xVercelDigest": sha1,
            "requestBody": base64.b64encode(data).decode(),
        })
        assert res["result"]["uploaded"] is True, res
        refs.append({"file": rel, "sha": sha1, "size": len(data)})
        print(f"uploaded {rel} ({len(data)} B, sha {sha1[:8]})")
    out_path = os.path.join(os.path.dirname(__file__), "..", "apps", "web", refs_name)
    with open(out_path, "w") as f:
        json.dump(refs, f, indent=2)
    print(f"refs written to {out_path}")

    if "--deploy" in sys.argv:
        # Vercel's API: `target` must be 'production', 'staging', or a custom
        # environment id. A preview deployment is what you get when `target`
        # is omitted — passing "preview" is a 400.
        body: dict = {"name": PROJECT, "files": refs}
        if target != "preview":
            body["target"] = target
        res = call_tool("create_deployment", {
            "teamId": TEAM_ID,
            "requestBody": body,
        })
        print(json.dumps(res, indent=2)[:2000])


if __name__ == "__main__":
    main()
