# Supabase setup — Story-to-Screen Studio

Status (Dec 8, 2026): **project NOT created yet.** No Supabase Management API
token exists on this machine and there is no supabase CLI, so the project
cannot be created from the shell. Everything else is ready: the migration and
the seed script below apply in minutes once the project exists.

## Exact browser step (parent agent / user)

1. Open https://supabase.com/dashboard and sign in as **rakesh.tumma13@gmail.com**
   (the account with the last free slot; tumma.rakesh@gmail.com is at its 2-project limit).
2. **New project** — name `story-to-screen-studio`, pick any region, set a database
   password (save it in the password manager — the setup needs it once for the
   connection string), free plan. Wait for provisioning.
3. In the project: **Database > Extensions** — enable `vector` (pgvector).
   (If the toggle is unavailable, the migration's `create extension if not exists vector`
   covers it.)
4. **SQL Editor > New query** — paste `infra/supabase/migrations/001_init.sql`
   from the repo and Run. Expect: 14 tables, RLS enabled, 1 ivfflat index.
5. **Storage > New bucket** — `assets` (private). This holds stills, video,
   voice, music, exports. Storage policies for the bucket are a manual
   Dashboard step (**Storage > Policies**) when the bucket is created — no
   script applies them yet. `scripts/apply_seed_to_supabase.py` only seeds
   database rows and reminds you to upload the binaries (step 7).
6. **Settings > API** — copy the Project URL, anon key, and service-role key
   into the API env (`apps/api/.env`, never committed) and the web app env
   (Vercel project settings: `NEXT_PUBLIC_SUPABASE_URL`,
   `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_API_URL`).
7. **Settings > Database** — copy the connection string (URI, **session mode
   port 5432**, not transaction mode 6543) and run the seed:
   ```
   export DATABASE_URL='<connection string>'
   python3 scripts/apply_seed_to_supabase.py
   ```
   Then upload `seed/demo-four-gitas/assets/` into the `assets` bucket.
8. **Authentication > Providers** — confirm Email is enabled (magic link /
   email+password). No extra provider is needed for Weeks 1–2.

## What the migration creates

- 14 tables (plan §4): users, projects, screenplays, scenes, shots,
  characters, scene_stills, voice_lines, music_choices, assets, jobs,
  versions, memory_entries (pgvector `vector(1536)` + ivfflat index), exports.
- Row-level security on every project-owned table: a user reads/writes only
  their own projects (owner = `auth.uid()`); memory entries are per-user.
- Append-only versions (undo/redo + history), jobs with retries + QC flags.

## What the seed script writes

The demo project "The Many Gitas": 7 scenes, 64 shots, 5 characters,
Calm-Narrator voice lines (EN timings), per-scene music choices with rights
records. Idempotent per owner (re-running replaces that owner's demo rows).
Binary assets (11 stills, 5 hero videos, narration mp3s, 2 music tracks)
are uploaded to Storage separately — the script prints the reminder.

## Until the project exists

- The API runs in demo mode (`DEMO_AUTH=true`): any Bearer token is the
  demo user; the demo project loads from the seed JSON files.
- The web app runs in demo mode too (local sign-in, localStorage projects,
  bundled seed). Swap the env vars in step 6 and redeploy to go live.
- Never paste the database password, service-role key, or connection string
  into chat, a report, or a committed file.
