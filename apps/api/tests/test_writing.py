"""Mock generation (Mode A), import (Mode B), and scene review (stdlib only)."""
import pytest

from app.services import writing as w
from app.store import Store, reset_store

INPUTS = {
    "title": "The River of Light",
    "idea": "A quiet monk discovers the hardest battle is inside his own mind.",
    "genre": "Spiritual storytelling",
    "tone": "Serene",
    "runtime_target_s": 300,
    "audience": "General",
}

REQUIRED_SCENE_FIELDS = {"order", "title", "start_s", "end_s", "duration_s",
                         "location", "emotion", "visual", "camera", "review_state", "lines"}
REQUIRED_SHOT_FIELDS = {"shot", "scene", "number", "start_s", "duration_s",
                        "type", "speaker", "text", "source_status"}


@pytest.fixture()
def screenplay():
    return w.generate_mock_screenplay(INPUTS)


def test_mock_generation_shape_matches_demo_seed(screenplay):
    # Same shape as seed/demo-four-gitas/screenplay.json: scenes + timed shots.
    assert screenplay["mode"] == "A"
    assert screenplay["source"] == "mock-generated"
    assert len(screenplay["scenes"]) == 7  # 300 s / ~45 s per scene
    assert 40 <= len(screenplay["shots"]) <= 70
    for scene in screenplay["scenes"]:
        assert REQUIRED_SCENE_FIELDS <= set(scene)
        assert scene["review_state"] == "pending"
        assert scene["lines"], "every scene carries narration or dialogue"
    for shot in screenplay["shots"]:
        assert REQUIRED_SHOT_FIELDS <= set(shot)
        assert shot["duration_s"] > 0
        assert shot["source_status"] == "planned"
    # Timeline is contiguous and totals the runtime target.
    assert sum(s["duration_s"] for s in screenplay["scenes"]) == 300
    starts = [s["start_s"] for s in screenplay["scenes"]]
    assert starts[0] == 0
    for prev, nxt in zip(screenplay["scenes"], screenplay["scenes"][1:]):
        assert nxt["start_s"] == prev["end_s"]
    # Word count derives from the lines, never invented.
    assert screenplay["screenplay_word_count"] == sum(
        s["word_count"] for s in screenplay["scenes"])


def test_mock_generation_is_deterministic(screenplay):
    again = w.generate_mock_screenplay(INPUTS)
    assert again["scenes"] == screenplay["scenes"]
    assert again["shots"] == screenplay["shots"]


def test_mock_generation_scales_with_runtime():
    short = w.generate_mock_screenplay({**INPUTS, "runtime_target_s": 60})
    assert len(short["scenes"]) == 3
    assert sum(s["duration_s"] for s in short["scenes"]) == 60
    long = w.generate_mock_screenplay({**INPUTS, "runtime_target_s": 600})
    assert len(long["scenes"]) == 8
    assert sum(s["duration_s"] for s in long["scenes"]) == 600


def test_mock_generation_never_produces_zero_duration_scenes():
    # QA B2: 30-44 s runtimes used to give a degenerate final scene
    # ([15, 15, 0]). Runtimes under 60 s are now refused, and every
    # accepted runtime must give every scene and shot a real duration.
    with pytest.raises(ValueError, match="Length"):
        w.generate_mock_screenplay({**INPUTS, "runtime_target_s": 30})
    for runtime in (60, 61, 75, 90, 120, 180, 300, 600):
        sp = w.generate_mock_screenplay({**INPUTS, "runtime_target_s": runtime})
        assert sum(s["duration_s"] for s in sp["scenes"]) == runtime
        assert all(s["duration_s"] > 0 for s in sp["scenes"])
        assert all(sh["duration_s"] > 0 for sh in sp["shots"])
        for scene in sp["scenes"]:
            scene_shots = [sh for sh in sp["shots"] if sh["scene"] == scene["order"]]
            assert sum(sh["duration_s"] for sh in scene_shots) == scene["duration_s"]
            assert scene_shots[-1]["start_s"] + scene_shots[-1]["duration_s"] == scene["end_s"]


def test_mock_generation_genre_changes_cast_and_locations(screenplay):
    scifi = w.generate_mock_screenplay({**INPUTS, "genre": "Sci-fi"})
    assert scifi["cast"][1]["name"] == "Pilot"
    assert screenplay["cast"][1]["name"] == "Teacher"
    assert {s["location"] for s in scifi["scenes"]} != {s["location"] for s in screenplay["scenes"]}


def test_mock_generation_validates_input():
    with pytest.raises(ValueError, match="title"):
        w.generate_mock_screenplay({**INPUTS, "title": "  "})
    with pytest.raises(ValueError, match="Length"):
        w.generate_mock_screenplay({**INPUTS, "runtime_target_s": 10})


def test_import_preserves_structure_and_adds_genre_notes():
    text = """SCENE 1 - The Old House
NARRATOR: The house had been empty for years.
MARA: I am not afraid.
SHOT 1 - The door creaks open (6s)
SHOT 2 - Mara steps inside

SCENE 2 - The Garden
NARRATOR: Outside, the garden was still growing."""
    sp = w.import_screenplay(text, {"title": "The Old House", "genre": "Drama"})
    assert sp["mode"] == "B"
    assert sp["source"] == "imported"
    assert [s["title"] for s in sp["scenes"]] == ["The Old House", "The Garden"]
    # The creator's words are kept verbatim — nothing rewritten.
    assert sp["scenes"][0]["lines"][0]["text"] == "The house had been empty for years."
    assert sp["scenes"][0]["lines"][1] == {"speaker": "mara", "text": "I am not afraid.", "kind": "dialogue"}
    # Explicit SHOT lines become shots with their stated duration.
    assert sp["shots"][0]["shot"] == "S1-01"
    assert sp["shots"][0]["duration_s"] == 6
    assert sp["shots"][0]["text"] == "The door creaks open"
    # Genre notes are added as notes, never as edits to the text.
    assert sp["scenes"][0]["genre_notes"]
    assert "Drama" not in sp["scenes"][0]["lines"][0]["text"]
    assert sp["genre_pass_notes"] == sp["scenes"][0]["genre_notes"]
    assert sp["full_text"] == text.strip()


def test_import_shot_durations_never_overflow_scene():
    # QA B3: SHOT 1 (60s) + SHOT 2 (5s) in a 15 s scene used to run
    # 0-60 s and 60-63 s, overlapping the next scene. Stated durations
    # are now scaled down so the shots fit inside the scene window.
    text = """SCENE 1 - Too Long
SHOT 1 - A very long shot (60s)
SHOT 2 - A short one (5s)"""
    sp = w.import_screenplay(text, {"title": "Overflow", "genre": "Drama"})
    scene = sp["scenes"][0]
    shots = [s for s in sp["shots"] if s["scene"] == 1]
    assert scene["duration_s"] == 15
    assert sum(s["duration_s"] for s in shots) == scene["duration_s"]
    assert all(s["duration_s"] >= 1 for s in shots)
    assert shots[-1]["start_s"] + shots[-1]["duration_s"] == scene["end_s"]
    # The long shot keeps most of the scene; the short one keeps a share.
    assert shots[0]["duration_s"] == 14
    assert shots[1]["duration_s"] == 1


def test_import_without_headings_is_one_scene():
    sp = w.import_screenplay("NARRATOR: Once upon a time.\nHERO: Then what?",
                             {"title": "Tiny", "genre": "Adventure"})
    assert len(sp["scenes"]) == 1
    assert sp["scenes"][0]["title"] == "The Story"
    assert len(sp["scenes"][0]["lines"]) == 2


def test_import_rejects_empty_text():
    with pytest.raises(ValueError, match="empty"):
        w.import_screenplay("   ", {"title": "Nothing"})


def test_scene_review_accept_edit_regenerate(screenplay):
    # Accept one scene; the rest stay pending.
    w.accept_scene(screenplay, 1)
    assert w.find_scene(screenplay, 1)["review_state"] == "accepted"
    assert not w.all_scenes_accepted(screenplay)
    summary = w.review_summary(screenplay)
    assert summary["accepted"] == 1 and summary["pending_orders"] == [2, 3, 4, 5, 6, 7]
    assert summary["can_advance"] is False

    # Editing a scene never auto-accepts it.
    w.edit_scene(screenplay, 1, {"title": "A Better Question"})
    edited = w.find_scene(screenplay, 1)
    assert edited["title"] == "A Better Question"
    assert edited["review_state"] == "edited"
    assert not w.all_scenes_accepted(screenplay)

    # Regenerating scene 2 never discards accepted work elsewhere.
    w.accept_scene(screenplay, 1)
    w.accept_scene(screenplay, 3)
    before = {s["order"]: (s["title"], s["review_state"]) for s in screenplay["scenes"]}
    w.regenerate_scene(screenplay, 2, {"genre": "Spiritual storytelling", "tone": "Serene", "idea": "x"})
    after = {s["order"]: (s["title"], s["review_state"]) for s in screenplay["scenes"]}
    assert after[1] == before[1] and after[3] == before[3]
    assert after[2][1] == "pending"
    assert sum(s["duration_s"] for s in screenplay["scenes"]) == 300  # timeline intact

    # Accepting everything opens the way forward.
    for scene in screenplay["scenes"]:
        w.accept_scene(screenplay, scene["order"])
    assert w.all_scenes_accepted(screenplay)
    assert w.review_summary(screenplay)["can_advance"] is True


def test_scene_review_unknown_scene():
    sp = w.generate_mock_screenplay(INPUTS)
    with pytest.raises(ValueError, match="Scene 99"):
        w.accept_scene(sp, 99)


def test_store_generate_import_round_trip():
    store = reset_store()
    project = store.create_project("demo-user", {"title": "The River of Light", "mode": "A",
                                                 "genre": "Spiritual storytelling", "tone": "Serene"})
    sp = project.generate_screenplay({"idea": INPUTS["idea"]})
    assert len(sp["scenes"]) == 7
    assert project.status == "gates"
    assert len(project.characters) == 3
    assert all(not c["locked"] for c in project.characters)

    project2 = store.create_project("demo-user", {"title": "Mine", "mode": "B"})
    sp2 = project2.import_screenplay("SCENE 1 - Start\nNARRATOR: Hello.", {})
    assert sp2["mode"] == "B"
    assert len(project2.characters) == 5  # Bible defaults, unlocked, to pick from
