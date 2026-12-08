# Libraries — built-in defaults (plan §6)

The full editable libraries landed in Weeks 2–4 (Character Bible, Scene /
Location Library); Voice and Music libraries land with Gate 3 in Weeks 4–6.

- **Characters** — `seed/libraries/characters.json` (Krishna, Arjuna,
  Uddhava, Avanti Brahmin, Narrator + Kokoro EN/HI cast). Mirrored as
  client-side constants in `apps/web/lib/libraries.ts`.
- **Locations / stills** — `seed/libraries/locations.json` (5 built-in
  locations: battlefield, forest, palace, ashram, night sky + 11 approved
  demo stills). Mirrored in `apps/web/lib/libraries.ts`.
- **Voices** — `seed/demo-four-gitas/voice-options.json` (3 options; Kokoro
  local TTS $0 is the default engine from Weeks 4-6).
- **Music** — `seed/demo-four-gitas/music.json` (2 Pixabay-licensed tracks,
  licence closed Dec 7, 2026; 1 Mixkit alternate).
- **Stills / locations** — `seed/demo-four-gitas/stills.json` (11 approved
  stills + 5 hero videos).

Known gap (QA #14): library assets with NULL `project_id` have no RLS path
in `infra/supabase/migrations/001_init.sql`, so library defaults stay
client-side constants this phase rather than DB rows.
