#!/usr/bin/env python3
"""Apply the demo seed to Supabase Postgres once the project exists.

Usage (after docs/SUPABASE-SETUP.md steps 1-4):
    export DATABASE_URL='postgres://postgres.<ref>:<password>@aws-1-ca-central-1.pooler.supabase.com:5432/postgres'
    python3 scripts/apply_seed_to_supabase.py [--owner <auth-user-uuid>] [--dry-run]

Reads the connection from the environment (or the project's own settings) —
never hard-code it here, and never print it. Requires psycopg (see
apps/api/requirements.txt). Inserts the demo project (owner = the given auth
user, or the first user in auth.users), its screenplay v1, 7 scenes, 64 shots,
5 characters, 3 voice options (as voice_lines for option 1, EN), and the
per-scene music choices. Idempotent: re-running replaces the demo project
rows for the same owner (delete + insert in one transaction).
"""
import argparse
import json
import os
import sys
import uuid

SEED = os.path.join(os.path.dirname(__file__), "..", "seed", "demo-four-gitas")


def load(name):
    with open(os.path.join(SEED, name), encoding="utf-8") as f:
        return json.load(f)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--owner", default=None, help="Supabase Auth user UUID owning the demo project")
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    db_url = os.environ.get("DATABASE_URL", "")
    if not db_url and not args.dry_run:
        print("DATABASE_URL is not set. Read it from the Supabase project settings "
              "(Settings > Database) — never paste it into chat or a file.", file=sys.stderr)
        return 2

    screenplay = load("screenplay.json")
    characters = load("characters.json")["characters"]
    voice_options = load("voice-options.json")["options"]
    music = load("music.json")

    plan = {
        "project": screenplay["title"],
        "scenes": len(screenplay["scenes"]),
        "shots": len(screenplay["shots"]),
        "characters": len(characters),
        "voice_options": len(voice_options),
        "music_tracks": len(music["tracks"]),
        "words": screenplay["screenplay_word_count"],
    }
    print("Seed plan:", json.dumps(plan, indent=2))
    if args.dry_run:
        print("Dry run — nothing written.")
        return 0

    try:
        import psycopg
    except ImportError:
        print("psycopg is not installed here. Run: pip install 'psycopg[binary]' "
              "(needs network) or run this script where the API deps are installed.", file=sys.stderr)
        return 3

    with psycopg.connect(db_url) as conn:
        with conn.cursor() as cur:
            if args.owner:
                owner = args.owner
            else:
                cur.execute("select id from auth.users order by created_at limit 1")
                row = cur.fetchone()
                if not row:
                    print("No users in auth.users yet — create a user (sign up in the app) first.", file=sys.stderr)
                    return 4
                owner = str(row[0])
            print(f"Owner: {owner}")

            # Idempotent: remove a previous demo seed for this owner.
            cur.execute("delete from public.projects where owner = %s and title = %s",
                        (owner, screenplay["title"]))
            project_id = str(uuid.uuid4())
            cur.execute(
                """insert into public.projects
                   (id, owner, title, mode, genre, tone, runtime_target_s, audience, status, tier)
                   values (%s, %s, %s, %s, %s, %s, %s, %s, 'drafting', 'free')""",
                (project_id, owner, screenplay["title"], screenplay["mode"],
                 screenplay["genre"], screenplay["tone"], screenplay["runtime_target_s"],
                 screenplay["audience"]))
            full_text = "\n\n".join(
                f"SCENE {s['order']} — {s['title']}\n" +
                "\n".join(f"{ln['speaker'].upper()}: {ln['text']}" for ln in s["lines"])
                for s in screenplay["scenes"])
            cur.execute(
                """insert into public.screenplays (project_id, version, full_text, source, is_active)
                   values (%s, 1, %s, 'uploaded', true)""",
                (project_id, full_text))
            scene_ids = {}
            for s in screenplay["scenes"]:
                sid = str(uuid.uuid4())
                scene_ids[s["order"]] = sid
                choice = next((t for t in music["tracks"] if t["placement"].get(str(s["order"]))), None)
                cur.execute(
                    """insert into public.scenes
                       (id, project_id, screenplay_version, "order", title, summary, mood,
                        music_choice, review_state)
                       values (%s, %s, 1, %s, %s, %s, %s, %s::jsonb, 'pending')""",
                    (sid, project_id, s["order"], s["title"], s["visual"], s["emotion"],
                     json.dumps({"track": choice["key"] if choice else None,
                                 "reason": music["per_scene_reason"].get(str(s["order"]), "")})))
            for sh in screenplay["shots"]:
                scene = next(s for s in screenplay["scenes"] if s["order"] == sh["scene"])
                line = scene["lines"][sh["number"] - 1] if sh["source_status"] == "planned" else None
                cur.execute(
                    """insert into public.shots
                       (scene_id, shot_number, duration_s, visual_description, dialogue,
                        speaker, camera, mood, render_state)
                       values (%s, %s, %s, %s, %s, %s, %s, %s, 'not-started')""",
                    (scene_ids[sh["scene"]], sh["number"], sh["duration_s"],
                     sh.get("note", ""), line["text"] if line else "",
                     line["speaker"] if line else "narrator",
                     scene["camera"], scene["emotion"]))
            for c in characters:
                cur.execute(
                    """insert into public.characters
                       (project_id, name, look, costume, personality, voice_style, voice_casting)
                       values (%s, %s, %s, %s, %s, %s, %s::jsonb)""",
                    (project_id, c["name"], c["look"], c["costume"], c["personality"],
                     c["voice_style"], json.dumps({"en": c["kokoro_en"], "hi": c["kokoro_hi"]})))
            # Voice lines for the reference option (Calm Narrator, EN timings).
            ref = next(o for o in voice_options if o["key"] == "calm-narrator")
            for s in screenplay["scenes"]:
                t = 0.0
                total = float(ref["narration_en_s"][str(s["order"])])
                for ln in s["lines"]:
                    w = len([x for x in ln["text"].split() if any(ch.isalnum() for ch in x)])
                    dur = total * w / max(1, sum(
                        len([x for x in l["text"].split() if any(ch.isalnum() for ch in x)])
                        for l in s["lines"]))
                    cur.execute(
                        """insert into public.voice_lines
                           (project_id, option_key, scene_order, text, start_s, end_s, voice, pace)
                           values (%s, 'calm-narrator', %s, %s, %s, %s, %s, %s)""",
                        (project_id, s["order"], ln["text"], round(t, 2), round(t + dur, 2),
                         ref["cast"][ln["speaker"]]["voice"], ref["cast"][ln["speaker"]]["speed"]))
                    t += dur
            for s in screenplay["scenes"]:
                choice = next((t for t in music["tracks"] if t["placement"].get(str(s["order"]))), None)
                if not choice:
                    continue
                alts = [t["key"] for t in music["tracks"] if t["key"] != choice["key"]][:2]
                cur.execute(
                    """insert into public.music_choices
                       (project_id, scene_order, track_id, alternates, reason, rights)
                       values (%s, %s, %s, %s::jsonb, %s, %s::jsonb)""",
                    (project_id, s["order"], choice["key"], json.dumps(alts),
                     music["per_scene_reason"].get(str(s["order"]), ""),
                     json.dumps({"licence": choice["licence"], "source": choice["source"],
                                 "source_url": choice["source_url"]})))
        conn.commit()
    print(f"Seed applied: project {project_id} ({screenplay['title']})")
    print("Next: upload the seed binary assets to the Storage 'assets' bucket "
          "(seed/demo-four-gitas/assets/) and update assets rows with their URLs.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
