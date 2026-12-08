#!/bin/sh
# Copy the demo seed (data + web-servable assets) into the web app's public dir.
# Run after rebuilding the seed:  python3 scripts/build_demo_seed.py && sh scripts/sync-seed-to-web.sh
# Hero videos stay out of public/ (46 MB) — they live in seed/demo-four-gitas/assets/
# until Supabase Storage is wired; the demo page lists them with their seed path.
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SEED="$ROOT/seed/demo-four-gitas"
DEST="$ROOT/apps/web/public/demo"
mkdir -p "$DEST/stills" "$DEST/audio"
cp "$SEED/screenplay.json" "$SEED/characters.json" "$SEED/voice-options.json" \
   "$SEED/music.json" "$SEED/stills.json" "$SEED/manifest.json" \
   "$SEED/cue-timings-en.json" "$SEED/cue-timings-hi.json" "$DEST/"
cp "$SEED/assets"/s1-*.png "$SEED/assets"/s2-*.png "$SEED/assets"/s3-*.png "$SEED/assets"/s4-*.png "$DEST/stills/"
cp "$SEED/assets"/narration-*.mp3 "$SEED/assets"/track-*.mp3 "$DEST/audio/"
echo "synced seed -> $DEST"
du -sh "$DEST"
