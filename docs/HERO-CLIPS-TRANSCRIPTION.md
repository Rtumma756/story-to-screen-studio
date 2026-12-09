# Hero clips — real audio transcription (evidence)

Date: 2026-12-08. Fix round: hero landing, item 2 (AUDIO).
Method: local, free, no paid API. Audio extracted from each MP4 with
ffmpeg (16 kHz mono WAV), transcribed with faster-whisper `base`
(`Systran/faster-whisper-base`, int8, CPU, beam 5) — model already in the
local Hugging Face cache; nothing downloaded, nothing paid.
Pipeline validated by a control pass on the narration files (below).

## Verdict

**The UAT browser transcript was a mis-hearing. No clip contains the
"For more information, visit www.fema.gov" line, or any spoken words at
all.** All five hero clips carry music-only audio (quiet underscore,
mean volume −41 to −57 dB). The browser's live-caption/transcript
hallucinated speech from music — a known failure mode of browser speech
recognition on non-speech audio. No clip needed fixing, and the page's
claim of "real Kokoro narration" stands: it refers to the demo's
per-scene narration tracks (`apps/web/public/demo/audio/narration-en-s*.mp3`),
which transcribe verbatim to the screenplay (control pass below), not to
the 10-second hero clips, which are silent visuals with music.

## Full transcription — all 5 hero clips

| Clip | File | Duration | Audio | Transcription (faster-whisper base, forced EN) |
|---|---|---|---|---|
| 1 | hero-1-opening.mp4 | 10.0 s | AAC mono 44.1 kHz, mean −41.5 dB, max −27.3 dB | One low-confidence fragment only: "I" (0.0–2.0 s, avg logprob −1.335) — a non-speech hallucination on music, not a word in the track. No other segments. |
| 2 | hero-2-battlefield.mp4 | 10.0 s | AAC mono 44.1 kHz, mean −55.5 dB, max −40.1 dB | **No speech detected — zero segments.** Re-run with auto language detection also returned zero segments (detected "nn", prob 0.40 — i.e. no language). This is the clip the UAT transcript flagged; the FEMA line is not in the audio. |
| 3 | hero-3-chariot.mp4 | 10.0 s | AAC mono 44.1 kHz, mean −52.7 dB, max −38.9 dB | **No speech detected — zero segments.** |
| 4 | hero-4-palace.mp4 | 10.0 s | AAC mono 44.1 kHz, mean −57.3 dB, max −42.6 dB | **No speech detected — zero segments.** |
| 5 | hero-5-hermitage.mp4 | 10.0 s | AAC mono 44.1 kHz, mean −48.7 dB, max −28.9 dB | **No speech detected — zero segments.** |

Seed copies are byte-identical to the served copies (md5 match for all
five files under `seed/demo-four-gitas/assets/` vs
`apps/web/public/demo/videos/`), so the transcription above covers both.

## Control pass (pipeline validation)

The same model/settings transcribed the demo narration tracks verbatim
against `apps/web/public/demo/screenplay.json`:

- **narration-en-s1.mp3** (29.1 s): "How many Bhagavad Gita's are there?
  One, most of us would answer without a second thought. The Bhagavad
  Gita, the divine revelation spoken by Sri Krishna to Arjuna on the
  battlefield of Kuru Ksetra. But what if I told you that was not the
  only time Krishna revealed the wisdom of the Gita? What if the same
  divine wisdom was revealed in another moment to another seeker under
  completely different circumstances?" — matches Scene 1 lines exactly
  (modulo Whisper's "Gita's"/"Kuru Ksetra" spelling).
- **narration-en-s2.mp3** (30.5 s): "Krishna, how can I fight my own
  people? What is the meaning of victory when everything I love stands
  on the other side? Arjuna, you see only what stands before you,
  bodies, relationships, the fear of loss. But there is a truth beyond
  what the eyes can see. And so on a battlefield, Krishna reveals duty,
  the eternal soul, and action without attachment. The world remembers
  this as the Bhagavad Gita." — matches Scene 2 lines exactly.

The pipeline demonstrably hears real narration when it is present, so
the empty results for the hero clips are genuine: there is no speech
in them to hear. Flag closed as browser mis-hearing; no clip or claim
changed.
