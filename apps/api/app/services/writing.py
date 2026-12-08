"""Writing + gates service (Weeks 2-4, plan §10).

Stdlib only — no third-party imports — so the regression suite covers this
logic without the FastAPI layer. Two engines live here:

* **Mock generation (Mode A)** — canned, deterministic screenplays from a
  prompt (idea, genre, tone, runtime, audience). $0, no real LLM (plan
  deviation (a): mock first). Output is the same shape as the demo seed
  (seed/demo-four-gitas/screenplay.json): scenes with order/title/visual/
  camera/lines and timed shots (shot number, duration, visual, dialogue,
  camera, mood).
* **Import (Mode B)** — parses a pasted/uploaded screenplay or storyboard
  into the same scene/shot model, preserving the creator's structure
  (scenes, order, intent — text is never rewritten) and adding dialogue
  depth / pacing / flow notes for the chosen genre.

Scene review and gate verification are pure functions over the same dicts,
so the store and the web client enforce the same rules: nothing advances
until every scene is accepted, and a gate only approves when the server
(or the web store, in demo mode) verifies it complete.
"""
from __future__ import annotations

import re
import uuid

# ---------------------------------------------------------------------------
# Genre flavour — locations, moods, cast, and the genre pass notes.
# ---------------------------------------------------------------------------

GENRES = ("Spiritual storytelling", "Adventure", "Comedy", "Drama", "Mythology", "Sci-fi")

_GENRE_FLAVOUR = {
    "Spiritual storytelling": {
        "locations": ["night-sky", "ashram", "forest", "palace", "ashram", "forest", "night-sky"],
        "moods": ["Mystery, curiosity", "Calm, wonder", "Quiet tension", "Deep listening",
                  "Gentle challenge", "Stillness", "Sorrow, then peace", "Luminous, peaceful"],
        "cast": [("narrator", "Narrator", "The voice of the film"),
                 ("teacher", "Teacher", "The one who knows"),
                 ("seeker", "Seeker", "The one who asks")],
        "opener": "Complete darkness. A single point of light grows slowly.",
        "closer": "The light settles. The question is answered by silence.",
    },
    "Mythology": {
        "locations": ["battlefield", "palace", "forest", "battlefield", "palace", "forest", "night-sky"],
        "moods": ["Epic, fateful", "Regal, tense", "Wonder, danger", "Awe",
                  "Dread, then courage", "Sacrifice", "Grief, resolve", "Triumph, peace"],
        "cast": [("narrator", "Narrator", "The voice of the film"),
                 ("hero", "Hero", "The one the story follows"),
                 ("guide", "Guide", "The one who shows the way")],
        "opener": "A vast sky. Below it, a world on the edge of a great change.",
        "closer": "The old world is gone. A new one begins in the quiet after.",
    },
    "Adventure": {
        "locations": ["forest", "battlefield", "palace", "forest", "night-sky", "battlefield", "forest"],
        "moods": ["Excitement, curiosity", "Bold, bright", "Danger, quick thinking", "Wonder",
                  "Fear, then grit", "Triumph", "Loss, resolve", "Home, changed"],
        "cast": [("narrator", "Narrator", "The voice of the film"),
                 ("hero", "Hero", "The one the story follows"),
                 ("friend", "Friend", "The loyal companion")],
        "opener": "A map, a road, and a hero who cannot stay home any longer.",
        "closer": "The road ends where it began — but the hero is not the same.",
    },
    "Comedy": {
        "locations": ["palace", "forest", "ashram", "palace", "forest", "night-sky", "palace"],
        "moods": ["Playful, bright", "Silly, warm", "Awkward, funny", "Surprise",
                  "Chaos, laughter", "Embarrassment, then honesty", "Warm, forgiving", "Joyful, light"],
        "cast": [("narrator", "Narrator", "The voice of the film"),
                 ("hero", "Hero", "The one the story follows"),
                 ("friend", "Friend", "The one who always makes it worse — then better")],
        "opener": "A perfectly normal day. It does not stay normal for long.",
        "closer": "Everyone laughs — including the one who started the trouble.",
    },
    "Drama": {
        "locations": ["palace", "forest", "ashram", "palace", "forest", "night-sky", "forest"],
        "moods": ["Quiet, tense", "Warm, then uneasy", "Hurt, unsaid", "Confrontation",
                  "Silence, then honesty", "Grief", "Forgiveness", "Peace, earned"],
        "cast": [("narrator", "Narrator", "The voice of the film"),
                 ("mother", "Mother", "The one holding the family together"),
                 ("son", "Son", "The one who left — and came back")],
        "opener": "A room where nobody says what they mean. Yet.",
        "closer": "The truth is finally spoken. The room can breathe again.",
    },
    "Sci-fi": {
        "locations": ["night-sky", "palace", "forest", "night-sky", "battlefield", "forest", "night-sky"],
        "moods": ["Wonder, unease", "Bright, strange", "Tension, discovery", "Awe",
                  "Danger, quick thinking", "Sacrifice", "Loss, resolve", "Hope, new world"],
        "cast": [("narrator", "Narrator", "The voice of the film"),
                 ("pilot", "Pilot", "The one flying into the unknown"),
                 ("scientist", "Scientist", "The one who understands — too late")],
        "opener": "A signal from somewhere no signal should come from.",
        "closer": "The stars look different now. So does everyone looking at them.",
    },
}

_DEFAULT_FLAVOUR = _GENRE_FLAVOUR["Adventure"]

# Eight-beat arc. The mock generator takes the first N beats for N scenes.
_BEATS = [
    ("The Question", "What if everything we assumed was wrong?",
     "The story opens on a question that will not go away."),
    ("The World We Know", "Life as it has always been — until today.",
     "We meet the world, and the people who live in it."),
    ("The Spark", "Something small changes everything.",
     "A moment arrives that cannot be ignored."),
    ("The Choice", "There is no going back now.",
     "A decision must be made, and it will cost something."),
    ("The Test", "The hardest part is not what anyone expected.",
     "What was learned is tested — and found wanting."),
    ("The Turn", "The truth arrives sideways.",
     "Everything looks different from the other side."),
    ("The Cost", "What was lost, and what it was worth.",
     "The price is paid in full, and understood at last."),
    ("The Return", "Home — but nothing is the same.",
     "The story ends where it began, changed."),
]

_GENRE_NOTES = {
    "Drama": [
        "Pacing: let the silence land — hold the reaction shot a beat longer before the reply.",
        "Dialogue depth: give the second speaker a line that reveals what they are afraid to say.",
    ],
    "Comedy": [
        "Pacing: tighten the exchange — cut one beat so the joke lands faster.",
        "Dialogue depth: sharpen the contrast between the two speakers; the straight line makes the joke.",
    ],
    "Adventure": [
        "Pacing: keep the scene moving — one new piece of ground per shot, no lingering.",
        "Dialogue depth: let action carry the scene; dialogue should name the choice, not explain it.",
    ],
    "Mythology": [
        "Pacing: give the big moments room — a slow wide shot before the revelation.",
        "Dialogue depth: keep the teacher's lines short and plain; weight comes from few words.",
    ],
    "Spiritual storytelling": [
        "Pacing: slow down — a quiet shot after each teaching lets it land.",
        "Dialogue depth: the seeker's questions should sound like the audience's own questions.",
    ],
    "Sci-fi": [
        "Pacing: explain nothing twice — show the strange thing once, clearly, and move on.",
        "Dialogue depth: let the scientist name the problem in one plain sentence; wonder does the rest.",
    ],
}
_DEFAULT_NOTES = [
    "Pacing: one clear beat per shot — if a shot does two jobs, split it.",
    "Dialogue depth: every line should either reveal character or move the story.",
]

SHOT_TYPES = ("establishing", "wide", "narration", "dialogue", "close-up",
              "reaction", "detail", "reveal", "statement")

_WORDS_PER_SECOND = 2.5  # ~150 words per minute, the demo seed's convention


def _words(text: str) -> int:
    return len([w for w in re.split(r"\s+", text.strip()) if w])


def _first_sentence(text: str) -> str:
    text = (text or "").strip()
    if not text:
        return ""
    m = re.split(r"(?<=[.!?])\s+", text, maxsplit=1)
    return m[0].strip()


def _clamp(n: int, lo: int, hi: int) -> int:
    return max(lo, min(hi, n))


def _flavour(genre: str) -> dict:
    return _GENRE_FLAVOUR.get(genre or "", _DEFAULT_FLAVOUR)


def genre_notes(genre: str) -> list[str]:
    return list(_GENRE_NOTES.get(genre or "", _DEFAULT_NOTES))


def _scene_durations(runtime_s: int, n_scenes: int) -> list[int]:
    """Split the runtime across scenes; middle scenes run a little longer."""
    weights = [1.0, 1.0, 1.1, 1.2, 1.2, 1.1, 1.0, 0.9][:n_scenes]
    total = sum(weights)
    durations = [max(15, round(runtime_s * w / total)) for w in weights]
    # Absorb rounding into the last scene so the film totals the target.
    durations[-1] += runtime_s - sum(durations)
    return durations


def _build_scene(order: int, start_s: int, duration_s: int, beat: tuple,
                 flavour: dict, idea: str, title: str, tone: str,
                 is_last: bool = False) -> tuple[dict, list[dict]]:
    """One mock scene + its timed shots. Deterministic: same inputs, same output."""
    beat_title, beat_mood, beat_line = beat
    location = flavour["locations"][(order - 1) % len(flavour["locations"])]
    mood = flavour["moods"][(order - 1) % len(flavour["moods"])]
    cast = flavour["cast"]
    idea_sentence = _first_sentence(idea)
    if order == 1 and idea_sentence:
        visual = f"{flavour['opener']} {idea_sentence}"
    elif is_last:
        visual = f"{beat_line} {flavour['closer']}"
    else:
        visual = beat_line

    lines: list[dict] = []
    if order == 1 and idea_sentence:
        lines.append({"speaker": "narrator", "text": idea_sentence, "kind": "narration"})
        lines.append({"speaker": "narrator",
                      "text": f"That is where this story begins — {tone.lower()} and unhurried.",
                      "kind": "narration"})
    else:
        lines.append({"speaker": "narrator", "text": beat_line, "kind": "narration"})
    if order in (2, 3, 5):
        speaker = cast[1][0]
        lines.append({"speaker": speaker,
                      "text": f"{beat_mood} — and so it begins.",
                      "kind": "dialogue"})
    if is_last:
        lines.append({"speaker": "narrator",
                      "text": "And that is the whole of it. The rest is yours to carry.",
                      "kind": "narration"})

    word_count = sum(_words(ln["text"]) for ln in lines)
    scene = {
        "order": order,
        "title": beat_title,
        "start_s": start_s,
        "end_s": start_s + duration_s,
        "duration_s": duration_s,
        "location": location,
        "emotion": mood,
        "visual": visual,
        "camera": "Slow push-in, then hold on the speaker." if order == 1 else "Steady wide, then close on the moment.",
        "music_sfx": "Soft ambient bed under the narration.",
        "transition": "Dissolve to the next scene.",
        "on_screen": title if order == 1 else None,
        "word_count": word_count,
        "estimated_speech_s": round(word_count / _WORDS_PER_SECOND, 1),
        "review_state": "pending",
        "lines": lines,
        "genre_notes": [],
    }

    n_shots = _clamp(round(duration_s / 5), 3, 12)
    base = duration_s // n_shots
    extra = duration_s - base * n_shots
    shots: list[dict] = []
    t = start_s
    for i in range(n_shots):
        dur = base + (1 if i < extra else 0)
        shot_type = "establishing" if i == 0 else SHOT_TYPES[(i + order) % len(SHOT_TYPES)]
        line = lines[min(i, len(lines) - 1)]
        shots.append({
            "shot": f"S{order}-{i + 1:02d}",
            "scene": order,
            "number": i + 1,
            "start_s": t,
            "duration_s": dur,
            "type": shot_type,
            "speaker": line["speaker"],
            "text": line["text"],
            "source": None,
            "source_status": "planned",
            "source_kind": None,
            "note": f"Mock shot — {shot_type}, {dur}s.",
        })
        t += dur
    return scene, shots


def generate_mock_screenplay(inputs: dict) -> dict:
    """Mode A: canned mock screenplay + timed storyboard from a prompt.

    Deterministic and $0. Same inputs always produce the same scenes and
    shots, so tests and the web client (which mirrors this logic) agree on
    shape and counts. Raises ValueError with a plain-words message on bad input.
    """
    title = (inputs.get("title") or "").strip()
    if not title:
        raise ValueError("Give the movie a title.")
    idea = (inputs.get("idea") or "").strip()
    genre = inputs.get("genre") or "Adventure"
    tone = inputs.get("tone") or "Warm"
    audience = inputs.get("audience") or "General"
    try:
        runtime = int(inputs.get("runtime_target_s", 300))
    except (TypeError, ValueError):
        raise ValueError("How long should the movie be? Pick a length in seconds.") from None
    if runtime < 60 or runtime > 3600:
        raise ValueError("Length must be between 60 seconds and 60 minutes.")

    flavour = _flavour(genre)
    n_scenes = _clamp(round(runtime / 45), 3, 8)
    durations = _scene_durations(runtime, n_scenes)

    scenes: list[dict] = []
    shots: list[dict] = []
    t = 0
    for order in range(1, n_scenes + 1):
        scene, scene_shots = _build_scene(
            order, t, durations[order - 1], _BEATS[order - 1],
            flavour, idea, title, tone, is_last=(order == n_scenes))
        scenes.append(scene)
        shots.extend(scene_shots)
        t += durations[order - 1]

    word_count = sum(s["word_count"] for s in scenes)
    cast = [{"key": k, "name": n, "role": r, "look": "", "costume": "",
             "personality": "", "voice_style": "", "locked": False,
             "locked_reference": None, "source": "mock-cast"}
            for (k, n, r) in flavour["cast"]]
    return {
        "id": f"mock-{uuid.uuid4().hex[:8]}",
        "title": title,
        "subtitle": _first_sentence(idea)[:120] if idea else "",
        "mode": "A",
        "genre": genre,
        "tone": tone,
        "runtime_target_s": runtime,
        "audience": audience,
        "status": "drafting",
        "tier": "free",
        "cost_cap_usd": 0,
        "source": "mock-generated",
        "screenplay_word_count": word_count,
        "reference_render": "",
        "scenes": scenes,
        "shots": shots,
        "cast": cast,
        "mock_note": "Mock screenplay — canned content, $0. A real LLM writes the screenplay in a later phase (free tier, mock fallback).",
    }


# ---------------------------------------------------------------------------
# Mode B import — parse a pasted/uploaded screenplay or storyboard.
# ---------------------------------------------------------------------------

_SCENE_HEADING = re.compile(
    r"^(?:SCENE|Scene)\s+(\d+)[\s:.\-–—]*(.*)$")
_INT_EXT = re.compile(r"^(?:INT|EXT)\.?\s*[-–—]?\s*(.+)$")
_MD_HEADING = re.compile(r"^#{1,3}\s+(.+)$")
_SPEAKER_LINE = re.compile(r"^([A-Z][A-Z0-9 .'\-()]{1,30}):\s*(.+)$")
_SHOT_LINE = re.compile(r"^(?:SHOT|Shot)\s+(\d+)[\s:.\-–—]*(.+)$")
_DURATION_HINT = re.compile(r"\((\d+)\s*s(?:ec)?s?\)")


def _split_scenes(text: str) -> list[tuple[str, list[str]]]:
    """Split pasted text into (heading, body-lines) scenes, preserving order.

    A scene starts at a SCENE / INT. / EXT. / markdown heading. With no
    headings at all, the whole text is one scene — the creator's structure
    is never invented, only recognised.
    """
    scenes: list[tuple[str, list[str]]] = []
    current: tuple[str, list[str]] | None = None
    for raw in text.splitlines():
        line = raw.strip()
        if not line:
            continue
        m = _SCENE_HEADING.match(line)
        if m:
            title = m.group(2).strip() or f"Scene {m.group(1)}"
            current = (title, [])
            scenes.append(current)
            continue
        m = _INT_EXT.match(line)
        if m:
            current = (m.group(1).strip(), [])
            scenes.append(current)
            continue
        m = _MD_HEADING.match(line)
        if m:
            current = (m.group(1).strip(), [])
            scenes.append(current)
            continue
        if current is None:
            current = ("The Story", [])
            scenes.append(current)
        current[1].append(line)
    return scenes or [("The Story", [])]


def _parse_scene_lines(lines: list[str]) -> tuple[list[dict], str, list[dict]]:
    """Parse one scene's body into lines, a visual description, and shots.

    Dialogue lines keep their speaker and text exactly as written. Other
    lines become narration (speaker "narrator"). Explicit SHOT lines become
    shots with their stated duration where given.
    """
    parsed_lines: list[dict] = []
    visual_parts: list[str] = []
    shot_specs: list[dict] = []
    for line in lines:
        sm = _SHOT_LINE.match(line)
        if sm:
            dur_m = _DURATION_HINT.search(line)
            shot_specs.append({
                "number": int(sm.group(1)),
                "text": re.sub(r"\s*\(\d+\s*s(?:ec)?s?\)", "", sm.group(2)).strip(),
                "duration_s": int(dur_m.group(1)) if dur_m else None,
            })
            continue
        pm = _SPEAKER_LINE.match(line)
        if pm:
            speaker = pm.group(1).strip().lower().replace(" ", "_")
            parsed_lines.append({"speaker": speaker, "text": pm.group(2).strip(),
                                 "kind": "narration" if speaker == "narrator" else "dialogue"})
            continue
        if not parsed_lines and not visual_parts:
            visual_parts.append(line)
        else:
            parsed_lines.append({"speaker": "narrator", "text": line, "kind": "narration"})
    return parsed_lines, " ".join(visual_parts), shot_specs


def _shots_for_scene(order: int, start_s: int, duration_s: int,
                     parsed_lines: list[dict], shot_specs: list[dict]) -> list[dict]:
    shots: list[dict] = []
    if shot_specs:
        # Creator supplied shots: keep their order and stated durations,
        # scaling only so the scene totals its duration.
        durations: list[int] = []
        for spec in shot_specs:
            if spec["duration_s"]:
                durations.append(spec["duration_s"])
            else:
                # No duration stated: share the scene evenly across the shots.
                durations.append(max(3, duration_s // len(shot_specs)))
        if sum(durations) > duration_s:
            # Stated durations overflow the scene window (QA B3): scale
            # them down proportionally so every shot fits inside the scene
            # (min 1 s each). Half-up rounding, matching the web engine.
            total = sum(durations)
            durations = [max(1, int(d * duration_s / total + 0.5)) for d in durations]
            durations[-1] += duration_s - sum(durations)
            if durations[-1] < 1:
                durations[-1] = 1
        t = start_s
        for i, spec in enumerate(shot_specs):
            dur = durations[i]
            if i == len(shot_specs) - 1:
                # Last shot absorbs any rounding so the scene totals its duration.
                dur = max(1, start_s + duration_s - t)
            shots.append({
                "shot": f"S{order}-{i + 1:02d}", "scene": order, "number": i + 1,
                "start_s": t, "duration_s": dur, "type": "narration",
                "speaker": "narrator", "text": spec["text"],
                "source": None, "source_status": "planned", "source_kind": None,
                "note": "Imported shot — kept as written.",
            })
            t += dur
        return shots
    n = max(1, len(parsed_lines))
    n = min(n, 12)
    base = duration_s // n
    extra = duration_s - base * n
    t = start_s
    for i in range(n):
        dur = base + (1 if i < extra else 0)
        line = parsed_lines[i] if i < len(parsed_lines) else {"speaker": "narrator", "text": ""}
        shots.append({
            "shot": f"S{order}-{i + 1:02d}", "scene": order, "number": i + 1,
            "start_s": t, "duration_s": dur,
            "type": "dialogue" if line.get("kind") == "dialogue" else "narration",
            "speaker": line["speaker"], "text": line["text"],
            "source": None, "source_status": "planned", "source_kind": None,
            "note": "Imported shot — kept as written.",
        })
        t += dur
    return shots


def import_screenplay(text: str, inputs: dict) -> dict:
    """Mode B: parse pasted/uploaded text into the scene/shot model.

    The creator's scenes, order and words are preserved — nothing is
    rewritten. Genre notes (dialogue depth, pacing, flow) are added per
    scene and flagged as notes, never as edits to the text.
    """
    text = (text or "").strip()
    if not text:
        raise ValueError("Paste or upload a screenplay first — the text box is empty.")
    title = (inputs.get("title") or "Imported screenplay").strip()
    genre = inputs.get("genre") or "Adventure"
    tone = inputs.get("tone") or "Warm"
    audience = inputs.get("audience") or "General"
    notes = genre_notes(genre)

    raw_scenes = _split_scenes(text)
    scenes: list[dict] = []
    shots: list[dict] = []
    t = 0
    for idx, (heading, body) in enumerate(raw_scenes):
        order = idx + 1
        parsed_lines, visual, shot_specs = _parse_scene_lines(body)
        word_count = sum(_words(ln["text"]) for ln in parsed_lines) + _words(visual)
        speech_s = word_count / _WORDS_PER_SECOND
        duration = max(15, int(round(speech_s + 10)))
        scene = {
            "order": order,
            "title": heading,
            "start_s": t,
            "end_s": t + duration,
            "duration_s": duration,
            "location": "",
            "emotion": "",
            "visual": visual,
            "camera": "",
            "music_sfx": "",
            "transition": "",
            "on_screen": None,
            "word_count": word_count,
            "estimated_speech_s": round(speech_s, 1),
            "review_state": "pending",
            "lines": parsed_lines,
            "genre_notes": list(notes),
        }
        scenes.append(scene)
        shots.extend(_shots_for_scene(order, t, duration, parsed_lines, shot_specs))
        t += duration

    return {
        "id": f"import-{uuid.uuid4().hex[:8]}",
        "title": title,
        "subtitle": "",
        "mode": "B",
        "genre": genre,
        "tone": tone,
        "runtime_target_s": t,
        "audience": audience,
        "status": "drafting",
        "tier": "free",
        "cost_cap_usd": 0,
        "source": "imported",
        "screenplay_word_count": sum(s["word_count"] for s in scenes),
        "reference_render": "",
        "scenes": scenes,
        "shots": shots,
        "cast": [],
        "full_text": text,
        "genre_pass_notes": notes,
        "mock_note": "Imported screenplay — your structure is kept as written. Genre notes were added, not edits.",
    }


# ---------------------------------------------------------------------------
# Scene review — accept / edit / regenerate. One source of truth: the
# screenplay dict. Regenerating one scene never discards accepted work.
# ---------------------------------------------------------------------------

def find_scene(screenplay: dict, order: int) -> dict | None:
    for scene in (screenplay or {}).get("scenes", []):
        if scene.get("order") == order:
            return scene
    return None


def accept_scene(screenplay: dict, order: int) -> dict:
    scene = find_scene(screenplay, order)
    if scene is None:
        raise ValueError(f"Scene {order} was not found in this screenplay.")
    scene["review_state"] = "accepted"
    return scene


def edit_scene(screenplay: dict, order: int, updates: dict) -> dict:
    scene = find_scene(screenplay, order)
    if scene is None:
        raise ValueError(f"Scene {order} was not found in this screenplay.")
    allowed = ("title", "visual", "location", "emotion", "camera",
               "music_sfx", "transition", "on_screen")
    for key in allowed:
        if key in updates and updates[key] is not None:
            scene[key] = updates[key]
    if "lines" in updates and isinstance(updates["lines"], list):
        lines = []
        for ln in updates["lines"]:
            if not isinstance(ln, dict) or not (ln.get("text") or "").strip():
                continue
            lines.append({"speaker": (ln.get("speaker") or "narrator").strip().lower(),
                          "text": ln["text"].strip(),
                          "kind": ln.get("kind") or "narration"})
        if lines:
            scene["lines"] = lines
    scene["word_count"] = sum(_words(ln["text"]) for ln in scene["lines"])
    scene["estimated_speech_s"] = round(scene["word_count"] / _WORDS_PER_SECOND, 1)
    # An edited scene must be accepted again — editing never auto-accepts.
    scene["review_state"] = "edited"
    return scene


def regenerate_scene(screenplay: dict, order: int, inputs: dict) -> dict:
    """Regenerate one scene only. Accepted scenes elsewhere are untouched.

    The regenerated scene keeps its original duration target so the
    timeline stays contiguous; it returns to "pending" and must be
    accepted again.
    """
    scene = find_scene(screenplay, order)
    if scene is None:
        raise ValueError(f"Scene {order} was not found in this screenplay.")
    duration = scene["duration_s"]
    flavour = _flavour(inputs.get("genre") or screenplay.get("genre") or "Adventure")
    beat = _BEATS[(order - 1) % len(_BEATS)]
    n_scenes = len(screenplay.get("scenes", []))
    new_scene, new_shots = _build_scene(
        order, scene["start_s"], duration, beat, flavour,
        inputs.get("idea") or "", screenplay.get("title") or "",
        inputs.get("tone") or screenplay.get("tone") or "Warm",
        is_last=(order == n_scenes))
    new_scene["review_state"] = "pending"
    new_scene["genre_notes"] = list(scene.get("genre_notes") or [])
    idx = screenplay["scenes"].index(scene)
    screenplay["scenes"][idx] = new_scene
    screenplay["shots"] = [s for s in screenplay["shots"] if s["scene"] != order] + new_shots
    screenplay["shots"].sort(key=lambda s: (s["scene"], s["number"]))
    screenplay["screenplay_word_count"] = sum(s["word_count"] for s in screenplay["scenes"])
    return new_scene


def all_scenes_accepted(screenplay: dict) -> bool:
    scenes = (screenplay or {}).get("scenes", [])
    return bool(scenes) and all(s.get("review_state") == "accepted" for s in scenes)


def review_summary(screenplay: dict) -> dict:
    scenes = (screenplay or {}).get("scenes", [])
    accepted = [s["order"] for s in scenes if s.get("review_state") == "accepted"]
    pending = [s["order"] for s in scenes if s.get("review_state") != "accepted"]
    return {
        "total": len(scenes),
        "accepted": len(accepted),
        "accepted_orders": accepted,
        "pending_orders": pending,
        "all_accepted": all_scenes_accepted(screenplay),
        "can_advance": all_scenes_accepted(screenplay),
        "message": ("Every scene is accepted — you can move on to the gates."
                    if all_scenes_accepted(screenplay) and scenes else
                    f"{len(pending)} scene(s) still need accepting: "
                    + ", ".join(f"Scene {o}" for o in pending) + "." if scenes else
                    "No screenplay yet — write one first."),
    }


# ---------------------------------------------------------------------------
# Gates — server-side completeness verification (plan §5).
# ---------------------------------------------------------------------------

def gate1_check(characters: list[dict]) -> dict:
    """Gate 1: every project character has a locked look."""
    missing = [c.get("name") or c.get("key") for c in characters if not c.get("locked")]
    return {
        "gate": 1,
        "name": "Character stills",
        "complete": not missing and bool(characters),
        "missing": missing,
        "message": ("Every character has a locked look."
                    if not missing and characters else
                    "No characters yet — write the screenplay first." if not characters else
                    "These characters still need a locked look: " + ", ".join(missing) + "."),
    }


def gate2_check(shots: list[dict]) -> dict:
    """Gate 2: every storyboard shot links to a scene still.

    A shot counts as linked when scene_still_id is set, or (demo seed)
    when it carries an approved source still.
    """
    missing: list[str] = []
    for shot in shots:
        linked = shot.get("scene_still_id") or (
            shot.get("source") and shot.get("source_status") == "approved")
        if not linked:
            missing.append(shot.get("shot") or f"shot {shot.get('number')}")
    return {
        "gate": 2,
        "name": "Scene stills",
        "complete": not missing and bool(shots),
        "missing": missing,
        "message": ("Every shot links to a scene still."
                    if not missing and shots else
                    "No shots yet — write the screenplay first." if not shots else
                    f"{len(missing)} shot(s) still need a scene still: " + ", ".join(missing[:12])
                    + ("…" if len(missing) > 12 else "") + "."),
    }


def gate_status(screenplay: dict | None, characters: list[dict],
                gates: dict | None) -> dict:
    """Full gate report. Rendering stays blocked until all three gates pass;
    Gate 3 (voices and music) is a Weeks 4-6 gate and is always locked here."""
    shots = (screenplay or {}).get("shots", []) if screenplay else []
    g1 = gate1_check(characters)
    g2 = gate2_check(shots)
    approved = (gates or {})
    g1["approved"] = approved.get("gate1", {}).get("status") == "approved" and g1["complete"]
    g2["approved"] = approved.get("gate2", {}).get("status") == "approved" and g2["complete"]
    g3 = {
        "gate": 3,
        "name": "Dialogue and music",
        "complete": False,
        "approved": False,
        "missing": ["voice options", "music choices"],
        "message": "Gate 3 (voices and music) arrives in Weeks 4–6 — it cannot be approved yet.",
    }
    all_reviewed = all_scenes_accepted(screenplay) if screenplay else False
    render_blocked = not (g1["approved"] and g2["approved"] and g3["approved"])
    reasons: list[str] = []
    if not all_reviewed:
        reasons.append("not every scene is accepted yet")
    if not g1["approved"]:
        reasons.append("Gate 1 (character stills) is not approved")
    if not g2["approved"]:
        reasons.append("Gate 2 (scene stills) is not approved")
    if not g3["approved"]:
        reasons.append("Gate 3 (dialogue and music) is not approved yet")
    return {
        "all_scenes_accepted": all_reviewed,
        "gate1": g1,
        "gate2": g2,
        "gate3": g3,
        "render_blocked": render_blocked,
        "render_reason": ("Rendering is locked until all three gates are approved. "
                          + ("Still waiting: " + "; ".join(reasons) + "." if reasons else "")),
    }
