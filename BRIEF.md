# Story-to-Screen Studio — Project Brief

Pasted by the user on Dec 8, 2026 (~8:28 a.m. EST). Verbatim brief for the build. Architecture + plan response lives in the Studio Plan document; no code until the user approves it.

---

**ROLE**

You are a senior full-stack architect and engineer. Build **"Story-to-Screen Studio"**: a production studio and post-production studio for animated shorts. It must be so simple that a 5-year-old could make a movie. The frontend only collects choices and shows progress. The backend does all the heavy work.

**Ground rules**
- Use the stack in Section 3 as the default. If you see a clearly better option for a specific part, tell me why and wait for my approval before switching.
- Start fully cloud-hosted and use managed services wherever possible. Assume I have no local GPU or hardware.
- Before coding, show me the architecture diagram, data model, API list, folder structure and a week-by-week plan. Wait for my approval.
- Then build in stages, starting with a working MVP that uses mock generation before wiring real APIs.

**1. How a movie gets made**

*Start (two modes):*
- **Mode A, Prompt-only:** I enter a story idea, genre, tone, runtime and audience. The app writes a screenplay and a timed storyboard (shot number, duration, visual, dialogue/narration, camera, mood) and shows both for review.
- **Mode B, Supply my own:** I upload or paste a screenplay and/or storyboard. The app keeps my structure and adds dialogue depth, pacing and flow for the genre I choose.
- Every scene can be Accepted, Edited inline, or Regenerated. Nothing moves forward until I accept.

*Three approval gates (no rendering until all three are done):*
1. **Character stills:** a built-in Character Bible (name, look, costume, personality, voice style) with defaults to pick, edit, or replace with my uploads. Each character gets a locked look reused in every shot.
2. **Scene stills:** a built-in Scene/Location Library (battlefield, forest, palace, ashram, night sky, etc.) with defaults, regeneration, and uploads. Every storyboard shot links to a scene still.
3. **Dialogue and music:**
   - Generate 3 complete voice-over options for the full screenplay (for example calm narrator, dramatic, intimate), with line-by-line text and timing.
   - A Voice Library of defaults (male, female, child, elder, accents, emotions) plus upload or clone my own voice.
   - The app chooses background music from the screenplay's mood, genre and scene arc, explains the choice per scene, and offers 2 alternates. A Music Library with defaults plus uploads is included.

*Project Memory:* save my fixes and learnings from earlier runs (for example "keep faces consistent," "slower narrator pace") in a pgvector-backed memory. Apply them automatically to new prompts, show which ones were applied, and let me toggle each on or off.

**2. Post-Production Studio (by touch or by prompt)**

Apple-style design: minimal, generous white space, rounded cards, soft shadows, large touch targets, smooth animation, light and dark mode. Advanced controls stay hidden under "More".

- **Editor:** one timeline with Video, Voice, Music and Effects tracks. Drag to reorder, trim, split, duplicate, delete. Tap a shot to swap its still, regenerate, or change duration. One-tap transitions and subtitles. Undo/redo and version history.
- **Voice Mixer:** per-character and narrator volume, mute, solo. One-tap voice, pace, pitch and emotion changes. Re-record a line by typing new text or uploading audio. Auto-balance loudness.
- **Composer:** a mood-curve view of the film's emotional arc. Tap a scene to change music mood, tempo or instruments. Auto-ducking under dialogue. Sound-effects layer (wind, temple bells, water). Upload my own tracks.
- **Prompt Bar (in every tab):** "Tell Studio what to change." It understands commands like "make the narrator slower and warmer in scene 3," "cut the intro by 5 seconds," "swap the battle music for something softer." The LLM converts each command into structured edit actions, shows a preview with Apply or Undo, and suggests fixes on its own (for example "Music is louder than voice in scene 2. Fix?").
- **Export:** MP4, separate stems (voice, music, effects), SRT subtitles, screenplay and storyboard (DOCX/PDF), asset pack, and project file.

**3. Tech stack (default)**

*Frontend:* Next.js, React, TypeScript, PWA for phone and desktop. Tailwind, shadcn/ui, Framer Motion. Zustand and TanStack Query. Wavesurfer.js and Web Audio API for waveforms and live mixing. WebCodecs or canvas timeline with low-resolution proxy previews. One question per screen, big cards, a single Next button.

*Backend:* FastAPI (Python) or NestJS behind an API gateway. Clerk or Supabase Auth. PostgreSQL (projects, scenes, shots, versions) plus pgvector. Redis with BullMQ, or Temporal for long multi-step workflows. S3 or Cloudflare R2 storage with CDN. WebSockets or SSE for live progress. Stripe credits.

*AI layer (keep swappable):*
- **LLM orchestrator:** screenplay, storyboard, genre and dialogue depth, and prompt-bar command parsing.
- **Model Router:** one interface for image, video, voice and music providers, swappable from a settings page with API keys. Route hero action shots to premium video models, static or reused-character shots to image-to-video or parallax, and narration shots to stills with Ken Burns motion.
- **Consistency:** reference images, LoRA or IP-adapter to lock characters and scenes.
- **Voice:** TTS plus voice cloning.
- **Music:** generative music API plus a licensed library, chosen by a mood-matching step.
- Suggest hosting, GPU vendor and minor libraries based on my budget.

**4. Render pipeline**

1. After the three gates, split the film into one job per shot.
2. Run shots in parallel on autoscaled cloud GPU workers (RunPod, Modal or AWS Batch).
3. A QC step flags bad frames and auto-retries.
4. FFmpeg workers assemble video, voice, music and effects.
5. Edits re-render only the changed shots or audio stems, never the whole film.
6. Proxy previews arrive in seconds. Full-quality export runs in the background.

**5. Wait times and coming back later (critical)**

- Before rendering, show a plain estimate (for example "About 25 minutes. We'll notify you.") and the cost.
- Offer Budget, Balanced and Premium modes with time and cost side by side, plus a per-project cost cap.
- A progress card shows each shot's status (Queued, Drawing, Done) with live time-left.
- Jobs keep running if the user closes the app.
- Notify by push and email (WhatsApp/SMS optional) when ready.
- A "My Movies" home lists every project as Drafting, Rendering or Ready.
- Show a fast preview first, then the polished version.
- Failed shots retry automatically without blocking the user.

**6. Screens**

Home (My Movies), New Movie (Mode A/B), Screenplay and Storyboard review, Characters, Scenes, Voices and Music, Cost and Time plan, Rendering progress, Post Studio (Editor, Mixer, Composer, Prompt Bar), Project Memory, Settings (providers and keys), Export.

**7. Ops and safety**

Docker and Kubernetes, Vercel for the frontend. Sentry, Grafana and OpenTelemetry. Content-safety checks and rights tracking for uploads.

**8. Build order (MVP in about 3 months)**

1. Weeks 1-4: prompt to screenplay and storyboard, plus approval gates.
2. Weeks 4-7: character and scene stills, voice and music pickers.
3. Weeks 6-10: job queue, model router, render pipeline, notifications.
4. Weeks 9-12: Post Studio (editor, mixer, composer, prompt bar).

**9. Demo project**

Pre-load a sample project: a narrator-led, roughly 5-minute animated short on the four Gitas of Krishna (Bhagavad Gita, Anugita, Uddhava Gita, Bhikshu Gita), so I can test the full flow end to end.
