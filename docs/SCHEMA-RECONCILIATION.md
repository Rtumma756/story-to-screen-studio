# Schema reconciliation — Story-to-Screen Studio

Status (Dec 8, 2026): **live DB diverges from the repo; fix is
`infra/supabase/migrations/002_reconcile_to_canonical.sql` on branch
`seed-schema-fix`. The seed itself needed no changes.**

## 1. The canonical schema — and why it is canonical

The canonical schema is **`infra/supabase/migrations/001_init.sql`**
(14 tables, plan §4 data model). It is canonical because every piece of
code that will ever touch the database agrees with it, and nothing agrees
with anything else:

| Source | Agrees with 001_init.sql? |
| --- | --- |
| `apps/api/app/models.py` (SQLAlchemy) | Yes — header says "Mirrors infra/supabase/migrations/001_init.sql", and its 13 models match 001 column-for-column (no `users` model — that table is auth-owned and deliberately unwired) |
| `scripts/seed.sql` (633 lines) | Yes — verified programmatically: every INSERT column exists in 001, insert counts 1/1/7/64/5/54/7 |
| `scripts/generate_seed_sql.py` / `scripts/apply_seed_to_supabase.py` | Yes — the seed is generated from `seed/demo-four-gitas/*.json` to mirror the same model |
| `apps/web/lib/supabase.ts` (Weeks 2–4) | Yes — only touches `projects`, with exactly 001's columns (`id, owner, title, mode, genre, tone, runtime_target_s, audience, status, tier, cost_cap_usd, created_at`) |
| `apps/api/app/store.py`, `apps/web/lib/*.ts` (demo JSONs) | Yes — same field names (`screenplay_version`, `order`, `title`, `review_state`, …) |
| Live DB | **No** — see §2 |
| Anything in the repo using the live columns | **Nothing** — `screenplay_id`, `scene_no`, `script_text`, `voice_profile_id` appear nowhere in any repo file, doc, or the brief, and `heading` never appears as a database column (only as a UI word / local variable) |

## 2. What the live DB actually is

Project `story-to-screen-studio`, ref `vsagjeusteqjjdovhlji`. Verified live
Dec 8, 2026 (~6:30 p.m. EST, dashboard):

- 15 tables (canonical: 14); 14 with RLS; **2 ivfflat indexes**
  (canonical: 1, on `memory_entries.embedding`).
- `scenes` has `(id, project_id, screenplay_id, scene_no, heading,
  summary, script_text, script_source, duration_s, location_key,
  time_of_day, setting_notes, characters_present, status, …)` — no
  `screenplay_version`, no `"order"`, no `title`, no `mood`,
  no `music_choice`, no `review_state`.
- `screenplays`, `shots`, `characters` likewise use different columns
  than the seed expects (characters has `voice_profile_id`, which no
  repo code references).
- `voice_lines` and `music_choices` **do not exist**.
- No `supabase_migrations.schema_migrations` table; Project Overview
  shows LAST MIGRATION blank.
- All tables empty (seed never succeeded; web + API both still run in
  demo mode, so nothing has ever written to Supabase). The demo auth
  user (`demo@story-to-screen.example`) exists in `auth.users` and is
  unaffected by any of this.

## 3. How it got this shape

The repo's migration file cannot be the source: `git log` / `git show`
prove `001_init.sql` is byte-identical to its creation commit `be7d8ce`
except one comment-only change about storage policies — **no committed
version of the file ever had the live columns**. The Dec 8, 10:44 a.m.
handover claimed "migration `001_init.sql` run (15 tables, 14 with RLS,
2 ivfflat indexes)", but 001 creates 14 tables and 1 ivfflat index, so
that claim was already self-contradictory at the time: whatever was run
in the dashboard that morning was not the repo file. The most likely
explanation is that the browser agent that morning improvised the
schema (hand-built tables / AI-generated SQL) instead of pasting the
repo file, and then reported what it intended rather than what happened.
The exact statements it ran are not recorded anywhere recoverable — the
conclusion rests on the git-history evidence above, not on a guess about
which tool it used.

Consequence, not blame: the Dec 8 setup doc's "Migration applied"
claim was wrong, and every later step that assumed it (including the
seed run) inherited the mismatch. The fix below makes the DB match the
repo instead of the other way round.

## 4. The choice: migrate the live DB to canonical (option a)

Two options were on the table:

- **(a) Migrate the live DB to the canonical schema.** Chosen.
  The live tables hold zero rows, so reshaping them loses nothing;
  the canonical schema is what all the code expects; and the seed then
  runs unmodified (verified: it fits 001 exactly).
- **(b) Regenerate the seed against the live schema.** Rejected.
  It would have meant rewriting the seed, the generator, the Python
  seed, the SQLAlchemy models, and `lib/supabase.ts` to a schema that
  exists only because of an improvised dashboard run — and the next
  feature would have to be built against that accidental schema too.
  The live schema is the outlier; the repo is the source of truth.

## 5. What 002 does

`infra/supabase/migrations/002_reconcile_to_canonical.sql`
(425 lines, branch `seed-schema-fix`):

0. **Preflight + guard** — the whole file runs inside one transaction
   (`BEGIN` … `COMMIT`), so any error rolls everything back and nothing
   is half-applied. It aborts, writing nothing, if the public schema
   holds anything that is not an ordinary table, index, or sequence
   (view, matview, foreign table, …), or if ANY public table contains
   rows. This is the data-loss protection: on the live DB today every
   table is empty, so both checks pass. If either ever fails, stop and
   investigate; never force it.
1. **Drop** — drops every table in the public schema (CASCADE),
   including the one extra table with no canonical counterpart.
   `auth.users` (the demo user), the `assets` Storage bucket and its
   policies are untouched — different schema / not tables.
2. **Recreate** — embeds `001_init.sql` **verbatim**
   (byte-identical body; generated, do not hand-edit the embedded copy
   — edit 001 and regenerate). Tables, FKs, triggers, RLS + policies,
   the single ivfflat index.
3. **Verify** — read-only checks, expected: tables 14,
   rls_enabled_tables 14, ivfflat_indexes 1,
   scenes_has_screenplay_version 1,
   voice_lines_and_music_choices_exist 2, plus the table list.

Validated locally Dec 8, 2026 before pushing (see §7): a throwaway
PostgreSQL 16 + pgvector instance, seeded with a simulated copy of the
live wrong schema, then 002 applied, then the real `seed.sql` applied.
Also validated: the guard aborts once rows exist, and 002 re-runs clean
on an empty reconciled schema. Independent review of 002 + this note:
**SHIP WITH NOTES** (no blocking findings); the review's six notes
were all applied — transaction wrap, preflight check, byte-identical
embedded 001, and wording fixes — and the file was re-validated after
those changes (see §7).

## 6. Run order (Supabase Dashboard, project story-to-screen-studio)

1. SQL Editor > New query — paste `002_reconcile_to_canonical.sql`
   from branch `seed-schema-fix`, Run. Check the verification output
   matches §5 step 3. If the guard aborts, report the message; do not
   proceed.
2. SQL Editor > New query — paste `scripts/seed.sql` from the same
   branch, Run. Expected verification: projects 1, screenplays 1,
   scenes 7, shots 64, characters 5, voice_lines 54, music_choices 7.
3. Storage > `assets` bucket — upload the 27 files per
   `docs/ASSET-UPLOAD-MANIFEST.md` to `demo-four-gitas/<filename>`.
4. Do NOT run the seed before 002. Do NOT re-run 002 after the seed
   (the guard will correctly refuse).

## 7. Local validation (Dec 8, 2026)

- Throwaway PostgreSQL 16 + pgvector 0.8.0, fresh cluster.
- Fake `auth.users` with the real demo UID (seed's owner lookup only
  needs one row in `auth.users`).
- Simulated the live wrong schema first (divergent `scenes` /
  `screenplays` / `shots` / `characters`, no `voice_lines` /
  `music_choices`, one extra table with a second ivfflat index).
- Applied 002: guard passed, 15 wrong tables dropped, canonical
  schema recreated, verification 14 / 14 / 1 / 1 / 2.
- Applied the real `scripts/seed.sql`: verification 1 / 1 / 7 / 64 /
  5 / 54 / 7.
- Re-ran the seed: idempotent, same counts.
- Re-ran 002 after the seed: guard aborted as designed (tables hold
  rows); re-ran 002 on the empty reconciled schema: clean.

## 8. The NEXT_PUBLIC_API_URL gap — not set, deliberately

The Weeks 2–4 coordinator flagged `NEXT_PUBLIC_API_URL` absent from
Vercel. It was **not** set in this round because no correct value
exists: nothing in `apps/web` reads that variable, and the FastAPI
backend (`apps/api`) is not deployed anywhere — there is no live API
URL to point at. Setting it to a guessed URL would be worse than
leaving it absent. It becomes settable when the API is deployed; until
then the web app runs in demo mode and writing/gates data lives
on-device, per the Weeks 2–4 QA reports.

## 9. Still owed after this fix

- Browser run of 002, then the seed, then the 27-asset upload (§6).
- Live-browser UAT + user phone test of the Supabase-backed flows;
  merge decision for `weeks-2-4-writing-gates` (separate track).
- `docs/SUPABASE-SETUP.md` corrected to match this note (done in the
  same branch).
