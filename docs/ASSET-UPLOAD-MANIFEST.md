# Asset upload manifest — Story-to-Screen Studio

Status (Dec 8, 2026): **not uploaded yet.** The private `assets` bucket
exists in the Supabase project (per the Dec 8 handover); the files below
still need to be uploaded into it, one by one, from the repo.

Source folder: `seed/demo-four-gitas/assets/` (27 files, 94,724,240 bytes / 90.3 MiB).
Target bucket: **`assets`** (private). Target path for every file:
`demo-four-gitas/<filename>` (flat, one folder — no subfolders).

## How to upload (Supabase Dashboard)

1. Open https://supabase.com/dashboard, sign in as
   **rakesh.tumma13@gmail.com**, open project **story-to-screen-studio**.
2. **Storage > assets** bucket. Click **Upload** (or drag files in).
3. For each file below, upload it to path `demo-four-gitas/<filename>`.
   The bucket is private, so uploads do not need to be public.
4. Tick each file off against its byte size below (sizes are exact — a
   mismatch means a truncated upload; re-upload that file).
5. `sha256` is the first 16 hex chars of the file's SHA-256, for a
   spot-check if a size ever looks wrong.

Note: the 5 hero videos are already served on the live site from
`raw.githubusercontent.com` via the `NEXT_PUBLIC_MEDIA_BASE` Vercel env
var — that path keeps working regardless. This bucket upload is for the
Supabase-native path (Weeks 2–4: the app reads assets from Storage, and
the `assets` table rows point at bucket URLs). Uploading here changes
nothing on the live site today.

The draft test clip (`test-clip-s2-2-draft.mp4`) is optional — upload it
last, or skip it; it is not part of the 11 stills / 5 hero videos counts.

## Hero videos (5)

| File | Target path | Bytes | SHA-256 (first 16) | Notes |
| --- | --- | --- | --- | --- |
| hero-1-opening.mp4 | demo-four-gitas/hero-1-opening.mp4 | 5,091,921 | d7b48c6820b2fd21 | Scene 1 hero video |
| hero-2-battlefield.mp4 | demo-four-gitas/hero-2-battlefield.mp4 | 10,878,900 | ff50a42718614a38 | Scene 2 hero video |
| hero-3-chariot.mp4 | demo-four-gitas/hero-3-chariot.mp4 | 7,709,129 | 828a01ec1b830fe7 | Scene 2 hero video |
| hero-4-palace.mp4 | demo-four-gitas/hero-4-palace.mp4 | 9,595,179 | abe5c59150c023fb | Scene 3 hero video |
| hero-5-hermitage.mp4 | demo-four-gitas/hero-5-hermitage.mp4 | 12,670,323 | ca339e2c9a6500f4 | Scene 4 hero video |

## Scene stills (11)

| File | Target path | Bytes | SHA-256 (first 16) | Notes |
| --- | --- | --- | --- | --- |
| s1-1.png | demo-four-gitas/s1-1.png | 1,702,347 | 64c55e8966b55571 | Scene 1 still |
| s1-2.png | demo-four-gitas/s1-2.png | 1,814,702 | 0e4d8ca818e212e9 | Scene 1 still |
| s1-3.png | demo-four-gitas/s1-3.png | 904,539 | c3984168ff5bd1d7 | Scene 1 still |
| s1-4.png | demo-four-gitas/s1-4.png | 1,410,563 | 88238d7f890618ac | Scene 1 still |
| s2-1.png | demo-four-gitas/s2-1.png | 1,976,962 | 6d247b170c3d93b1 | Scene 2 still |
| s2-2.png | demo-four-gitas/s2-2.png | 2,000,163 | edf3b1aeb663b98d | Scene 2 still |
| s2-3.png | demo-four-gitas/s2-3.png | 1,824,937 | 3473ef5dcaf7bc31 | Scene 2 still |
| s3-1.png | demo-four-gitas/s3-1.png | 1,869,496 | 46bde6f71c8d4376 | Scene 3 still |
| s3-2.png | demo-four-gitas/s3-2.png | 1,914,141 | 4357f6353893449e | Scene 3 still |
| s4-1.png | demo-four-gitas/s4-1.png | 1,968,529 | 4f2800a2362746eb | Scene 4 still |
| s4-2.png | demo-four-gitas/s4-2.png | 1,867,096 | 879547a5cd654dd6 | Scene 4 still |

## Narration audio (8)

| File | Target path | Bytes | SHA-256 (first 16) | Notes |
| --- | --- | --- | --- | --- |
| narration-en-s1.mp3 | demo-four-gitas/narration-en-s1.mp3 | 583,245 | a33f62d8aedc97e2 | EN S1 narration |
| narration-en-s2.mp3 | demo-four-gitas/narration-en-s2.mp3 | 611,085 | fda1b6487831afc8 | EN S2 narration |
| narration-en-s3.mp3 | demo-four-gitas/narration-en-s3.mp3 | 668,685 | a0c5c1ffdceed50c | EN S3 narration |
| narration-en-s4.mp3 | demo-four-gitas/narration-en-s4.mp3 | 808,845 | f19090330c4f6840 | EN S4 narration |
| narration-hi-s1.mp3 | demo-four-gitas/narration-hi-s1.mp3 | 489,645 | 795dd7c072b67d02 | HI S1 narration |
| narration-hi-s2.mp3 | demo-four-gitas/narration-hi-s2.mp3 | 644,685 | 0924bccd1286b484 | HI S2 narration |
| narration-hi-s3.mp3 | demo-four-gitas/narration-hi-s3.mp3 | 875,085 | bc769d467f8ff8ac | HI S3 narration |
| narration-hi-s4.mp3 | demo-four-gitas/narration-hi-s4.mp3 | 960,045 | 5f8ea2ae2a9a1e77 | HI S4 narration |

## Music tracks (2)

| File | Target path | Bytes | SHA-256 (first 16) | Notes |
| --- | --- | --- | --- | --- |
| track-scene-start-swear-on-thunder.mp3 | demo-four-gitas/track-scene-start-swear-on-thunder.mp3 | 6,435,840 | 84542b63ab445c16 | Music track 'krishna-flute' (Pixabay Content License) |
| track-buildup-inspiring-krishna-light.mp3 | demo-four-gitas/track-buildup-inspiring-krishna-light.mp3 | 4,897,645 | 5e04be271e6f0275 | Music track 'inspiring-krishna-light' (Pixabay Content License) |

## Draft test clip (1, optional)

| File | Target path | Bytes | SHA-256 (first 16) | Notes |
| --- | --- | --- | --- | --- |
| test-clip-s2-2-draft.mp4 | demo-four-gitas/test-clip-s2-2-draft.mp4 | 12,550,508 | c4065e28b1ce434c | Draft test clip — upload last or skip |

## Totals

- 27 files, 94,724,240 bytes (90.3 MiB) including the optional draft clip.
- 26 files, 82,173,732 bytes (78.4 MiB) without it.
- Counts match `seed/demo-four-gitas/manifest.json`: 11 stills, 5 hero
  videos, 8 narration mp3s, 2 music tracks.

## After upload

The seed SQL (`scripts/seed.sql`) deliberately does **not** insert
`assets` rows — there is no bucket URL to point at until the files exist.
Once the upload is done, Weeks 2–4 work inserts one `assets` row per
file (kind still/video/voice/music, `storage_url` =
`demo-four-gitas/<filename>` in the `assets` bucket, rights from
`seed/demo-four-gitas/music.json` / `stills.json`) and links stills,
voice lines, and music choices to them.
