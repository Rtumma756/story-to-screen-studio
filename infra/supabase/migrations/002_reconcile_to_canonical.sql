-- Story-to-Screen Studio — 002_reconcile_to_canonical.sql
-- ONE-TIME repair, Dec 8, 2026. Read docs/SCHEMA-RECONCILIATION.md first.
--
-- WHY THIS FILE EXISTS: the live database (project story-to-screen-studio,
-- ref vsagjeusteqjjdovhlji) was NOT built from 001_init.sql. Its tables use
-- different columns (scenes has screenplay_id / scene_no / heading /
-- script_text ... instead of screenplay_version / "order" / title ...),
-- voice_lines and music_choices do not exist, and it holds 15 tables with
-- 2 ivfflat indexes where the canonical schema has 14 tables and 1. The
-- seed (scripts/seed.sql) therefore fails on its first insert. No app code
-- anywhere in the repo uses the live columns; the canonical schema is
-- 001_init.sql, mirrored by apps/api/app/models.py and scripts/seed.sql.
--
-- WHAT THIS DOES, in order (all inside ONE transaction, so any error rolls
-- everything back and nothing is half-applied):
--   0. PREFLIGHT + SAFETY GUARD: aborts (writes nothing) if the public
--      schema holds anything that is not an ordinary table, index, or
--      sequence (view, matview, foreign table, ...), or if ANY public
--      table contains rows. The live tables are verified empty (the seed
--      never succeeded; no app has ever written to Supabase — web and API
--      both still run in demo mode), so both checks pass. If either ever
--      fails, STOP and investigate; do not force it.
--   1. Drops EVERY table in the public schema (CASCADE). This removes the
--      wrong-schema tables, their policies/indexes/FKs, and the one extra
--      table that has no canonical counterpart. auth.users, the demo user,
--      the Storage bucket and its policies are untouched (different
--      schemas / not tables).
--   2. Recreates the canonical schema by embedding 001_init.sql VERBATIM
--      (byte-identical body, generated — do not hand-edit the embedded copy;
--      edit 001_init.sql and regenerate).
--   3. Verification queries (read-only): expected output is tables 14,
--      rls_enabled_tables 14, ivfflat_indexes 1,
--      scenes_has_screenplay_version 1, voice_lines_and_music_choices_exist 2.
--
-- RUN ORDER in the Supabase Dashboard SQL Editor (project
-- story-to-screen-studio): run THIS file first, check the verification
-- output, THEN run scripts/seed.sql (same branch). Do not run the seed
-- before this file. This file is NOT re-runnable after the seed (the guard
-- will — correctly — abort once rows exist). It IS safe to re-run on an
-- empty reconciled schema.
--
-- No secrets in this file. No passwords, keys, or URLs.

begin;

-- ------------------------------------------- 0. preflight + safety guard
-- Preflight: fail loudly if public holds anything that is not an ordinary
-- table, index, or sequence. The guard and drop below only see BASE TABLEs,
-- so a view, matview, or foreign table must be noticed here rather than
-- silently surviving the reconcile.
do $preflight$
declare
  r record;
begin
  for r in select c.relname, c.relkind from pg_class c
           join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'public' and c.relkind not in ('r', 'i', 'S') loop
    raise exception 'RECONCILE ABORTED: public.% is a % (relkind %), not an ordinary table. Investigate before proceeding; do not force it.',
      r.relname,
      case r.relkind when 'v' then 'view' when 'm' then 'materialized view'
        when 'f' then 'foreign table' when 'p' then 'partitioned table'
        else 'relation' end,
      r.relkind;
  end loop;
  raise notice 'Preflight passed: public holds only ordinary tables, indexes, and sequences.';
end
$preflight$;

-- Guard: abort if any public table holds rows. Nothing is dropped below
-- unless every public table is empty.
do $guard$
declare
  r record;
  n bigint;
begin
  for r in select table_name from information_schema.tables
           where table_schema = 'public' and table_type = 'BASE TABLE' loop
    execute format('select count(*) from public.%I', r.table_name) into n;
    if n > 0 then
      raise exception 'RECONCILE ABORTED: public.% has % row(s). This migration only runs on an empty schema — investigate before proceeding; do not force it.', r.table_name, n;
    end if;
  end loop;
  raise notice 'Guard passed: all public tables are empty.';
end
$guard$;

-- ---------------------------------------------------------------- 1. drop
-- Drop every table in public (names collected first, then dropped, so the
-- loop is not disturbed by the DDL it runs).
do $drop$
declare
  tbls text[];
  t text;
begin
  select array_agg(table_name) into tbls from information_schema.tables
    where table_schema = 'public' and table_type = 'BASE TABLE';
  if tbls is not null then
    foreach t in array tbls loop
      execute format('drop table public.%I cascade', t);
      raise notice 'Dropped public.%', t;
    end loop;
  end if;
end
$drop$;

-- ------------------------------------------------- 2. canonical schema
-- BEGIN verbatim copy of infra/supabase/migrations/001_init.sql
-- Story-to-Screen Studio — 001_init.sql
-- Plan §4 data model. Apply in the Supabase SQL editor (or `psql`) once the
-- project exists. Safe to re-run: uses IF NOT EXISTS / ON CONFLICT guards
-- where cheap; RLS policies are dropped + recreated.
--
-- Prereqs: pgvector extension (Supabase: enable in Dashboard > Database >
-- Extensions, or the CREATE EXTENSION below if permitted).

create extension if not exists vector;
create extension if not exists "pgcrypto";

-- NOTE on creation order: several tables reference each other
-- (assets <-> jobs, shots <-> scene_stills). The tables are created first
-- with only forward-safe foreign keys; the cross-references are added as
-- ALTER TABLE constraints at the end of this file.

-- ---------------------------------------------------------------- helpers
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- ---------------------------------------------------------------- users
-- Supabase Auth owns auth.users; this table holds app profile + settings.
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  settings jsonb not null default '{}'::jsonb,
  provider_keys jsonb not null default '{}'::jsonb, -- encrypted at rest by the app, never logged
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- projects
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users(id) on delete cascade,
  title text not null,
  mode text not null check (mode in ('A','B')),
  genre text not null default '',
  tone text not null default '',
  runtime_target_s int not null default 300,
  audience text not null default '',
  status text not null default 'drafting'
    check (status in ('drafting','gates','rendering','ready')),
  tier text not null default 'free'
    check (tier in ('free','budget','balanced','premium')),
  cost_cap_usd numeric(10,2) not null default 0,
  cost_estimate_usd numeric(10,2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
drop trigger if exists projects_updated_at on public.projects;
create trigger projects_updated_at before update on public.projects
  for each row execute function public.set_updated_at();

create table if not exists public.screenplays (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  version int not null default 1,
  full_text text not null,
  source text not null check (source in ('generated','uploaded')),
  genre_pass_notes text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (project_id, version)
);

create table if not exists public.scenes (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  screenplay_version int not null default 1,
  "order" int not null,
  title text not null,
  summary text not null default '',
  mood text not null default '',
  music_choice jsonb not null default '{}'::jsonb,
  review_state text not null default 'pending'
    check (review_state in ('pending','accepted','edited','regenerated')),
  unique (project_id, screenplay_version, "order")
);

create table if not exists public.characters (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  name text not null,
  look text not null default '',
  costume text not null default '',
  personality text not null default '',
  voice_style text not null default '',
  locked_reference_asset_id uuid, -- FK added at end of file
  voice_casting jsonb not null default '{}'::jsonb
);

create table if not exists public.scene_stills (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.projects(id) on delete cascade,
  name text not null,
  asset_id uuid, -- FK added at end of file
  source text not null default 'library' check (source in ('library','generated','upload')),
  rights jsonb not null default '{}'::jsonb
);

create table if not exists public.shots (
  id uuid primary key default gen_random_uuid(),
  scene_id uuid not null references public.scenes(id) on delete cascade,
  shot_number int not null,
  duration_s numeric(6,2) not null,
  visual_description text not null default '',
  dialogue text not null default '',
  speaker text not null default 'narrator',
  camera text not null default '',
  mood text not null default '',
  scene_still_id uuid references public.scene_stills(id),
  character_refs jsonb not null default '[]'::jsonb,
  render_state text not null default 'not-started',
  unique (scene_id, shot_number)
);

create table if not exists public.voice_lines (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  option_key text not null,
  scene_order int not null,
  text text not null,
  start_s numeric(8,2) not null default 0,
  end_s numeric(8,2) not null default 0,
  voice text not null default '',
  pace numeric(4,2) not null default 1.0,
  pitch numeric(4,2) not null default 1.0,
  emotion text not null default '',
  audio_asset_id uuid, -- FK added at end of file
  volume numeric(4,2) not null default 1.0,
  muted boolean not null default false,
  solo boolean not null default false
);

create table if not exists public.music_choices (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  scene_order int not null,
  track_id text not null,
  alternates jsonb not null default '[]'::jsonb,
  mood text not null default '',
  tempo int,
  instruments jsonb not null default '[]'::jsonb,
  reason text not null default '',
  ducking jsonb not null default '{}'::jsonb,
  rights jsonb not null default '{}'::jsonb,
  unique (project_id, scene_order)
);

create table if not exists public.assets (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.projects(id) on delete cascade,
  kind text not null check (kind in ('still','video','voice','music','sfx','export')),
  storage_url text not null,
  sha256 text not null default '',
  source_provider text not null default '',
  rights jsonb not null default '{}'::jsonb,
  created_by_job_id uuid, -- FK added at end of file
  created_at timestamptz not null default now()
);

create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  shot_id uuid references public.shots(id) on delete set null,
  kind text not null,
  provider text not null default 'mock',
  status text not null default 'queued'
    check (status in ('queued','drawing','voicing','assembling','done','failed','qc-flagged')),
  progress numeric(5,2) not null default 0,
  eta_s int,
  retries int not null default 0,
  cost_usd numeric(10,4) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
drop trigger if exists jobs_updated_at on public.jobs;
create trigger jobs_updated_at before update on public.jobs
  for each row execute function public.set_updated_at();

-- Versions / edits: append-only, an edit never overwrites the old one.
create table if not exists public.versions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  kind text not null,
  actions jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists public.memory_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  text text not null,
  embedding vector(1536),
  enabled boolean not null default true,
  times_applied int not null default 0,
  last_applied_project_id uuid references public.projects(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists memory_entries_embedding_idx
  on public.memory_entries using ivfflat (embedding vector_cosine_ops) with (lists = 100);

create table if not exists public.exports (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  kind text not null check (kind in ('mp4','stems','srt','docx','pdf','asset-pack','project-file')),
  asset_id uuid, -- FK added at end of file
  status text not null default 'queued',
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- deferred FKs
-- Added here because assets <-> jobs and shots <-> scene_stills reference
-- each other; all referenced tables exist by this point.
do $$ begin
  alter table public.characters add constraint characters_locked_ref_fk
    foreign key (locked_reference_asset_id) references public.assets(id);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.scene_stills add constraint scene_stills_asset_fk
    foreign key (asset_id) references public.assets(id);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.voice_lines add constraint voice_lines_audio_asset_fk
    foreign key (audio_asset_id) references public.assets(id);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.assets add constraint assets_created_by_job_fk
    foreign key (created_by_job_id) references public.jobs(id);
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------- RLS
-- Every project-owned table: a user can only read/write their own projects.
-- users/memory_entries are keyed by auth.uid() directly.
alter table public.users enable row level security;
alter table public.projects enable row level security;
alter table public.screenplays enable row level security;
alter table public.scenes enable row level security;
alter table public.characters enable row level security;
alter table public.scene_stills enable row level security;
alter table public.shots enable row level security;
alter table public.voice_lines enable row level security;
alter table public.music_choices enable row level security;
alter table public.assets enable row level security;
alter table public.jobs enable row level security;
alter table public.versions enable row level security;
alter table public.memory_entries enable row level security;
alter table public.exports enable row level security;

drop policy if exists users_self on public.users;
create policy users_self on public.users for all using (id = auth.uid());

drop policy if exists projects_owner on public.projects;
create policy projects_owner on public.projects for all using (owner = auth.uid());

-- Helper: is this row's project mine?
create or replace function public.is_my_project(pid uuid)
returns boolean language sql stable as $$
  select exists (select 1 from public.projects where id = pid and owner = auth.uid())
$$;

-- One policy per child table, all via the project owner check.
do $$
declare t text;
begin
  for t in select unnest(array['screenplays','scenes','characters','scene_stills',
    'voice_lines','music_choices','assets','jobs','versions','exports']) loop
    execute format('drop policy if exists %I_owner on public.%I', t || '', t);
    execute format('create policy %I_owner on public.%I for all using (public.is_my_project(project_id))',
      t || '', t);
  end loop;
end $$;

-- Shots are owned via their scene's project.
drop policy if exists shots_owner on public.shots;
create policy shots_owner on public.shots for all using (
  exists (select 1 from public.scenes s
          join public.projects p on p.id = s.project_id
          where s.id = shots.scene_id and p.owner = auth.uid()));

drop policy if exists memory_owner on public.memory_entries;
create policy memory_owner on public.memory_entries for all using (user_id = auth.uid());

-- ---------------------------------------------------------------- storage
-- Buckets are created in the Dashboard (Storage > New bucket) or via the
-- seed script; the bucket list is documented in docs/SUPABASE-SETUP.md:
--   assets (private) — stills, video, voice, music, exports
-- Policies for the assets bucket are applied in the Supabase Dashboard
-- (Storage > Policies) when the bucket is created — see
-- docs/SUPABASE-SETUP.md step 5. No script applies them yet:
-- scripts/apply_seed_to_supabase.py only seeds rows and reminds you to
-- upload the binary assets into the bucket.
-- END verbatim copy of infra/supabase/migrations/001_init.sql

-- ---------------------------------------------------------------- 3. verify
-- Expected: tables 14, rls_enabled_tables 14, ivfflat_indexes 1,
-- scenes_has_screenplay_version 1, voice_lines_and_music_choices_exist 2.
select 'tables' as check_name, count(*) as value
  from information_schema.tables
  where table_schema = 'public' and table_type = 'BASE TABLE';
select 'rls_enabled_tables' as check_name, count(*) as value
  from pg_tables where schemaname = 'public' and rowsecurity;
select 'ivfflat_indexes' as check_name, count(*) as value
  from pg_indexes where schemaname = 'public' and indexdef ilike '%ivfflat%';
select 'scenes_has_screenplay_version' as check_name, count(*) as value
  from information_schema.columns
  where table_schema = 'public' and table_name = 'scenes'
    and column_name = 'screenplay_version';
select 'voice_lines_and_music_choices_exist' as check_name, count(*) as value
  from information_schema.tables
  where table_schema = 'public'
    and table_name in ('voice_lines', 'music_choices');
select table_name from information_schema.tables
  where table_schema = 'public' and table_type = 'BASE TABLE' order by 1;

commit;
