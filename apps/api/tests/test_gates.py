"""Libraries + Gates 1-2 (stdlib only)."""
import pytest

from app.services import libraries as lib
from app.store import reset_store


@pytest.fixture()
def store():
    return reset_store()


def test_library_defaults():
    assert len(lib.load_characters()) == 5
    names = [c["name"] for c in lib.load_characters()]
    assert names == ["Narrator", "Krishna", "Arjuna", "Uddhava", "Avanti Brahmin (Bhikshu)"]
    data = lib.load_locations()
    assert len(data["locations"]) == 5
    assert [loc["key"] for loc in data["locations"]] == [
        "battlefield", "forest", "palace", "ashram", "night-sky"]
    assert len(data["stills"]) == 11
    assert lib.still_id_for_file("s1-3.png") == "lib-still-s1-3"
    assert lib.library_still("lib-still-s1-3")["caption"].startswith("The Question")


def test_demo_seed_gate_state(store):
    demo = store.get_project("demo-user", "demo-four-gitas")
    # Characters: approved designs, locked from the start.
    assert len(demo.characters) == 5
    assert all(c["locked"] for c in demo.characters)
    # Gate 1 is complete (all looks locked) but not approved until review is done.
    status = demo.gate_status()
    assert status["gate1"]["complete"] is True
    assert status["gate1"]["approved"] is False
    # Gate 2: the 33 approved Part 1 shots link to stills; the 31 planned
    # S5-S7 shots have none — the gate names them instead of failing later.
    assert status["gate2"]["complete"] is False
    assert len(status["gate2"]["missing"]) == 31
    assert status["gate2"]["missing"][0] == "S5-01"
    assert status["gate2"]["missing"][-1] == "S7-09"
    # Rendering is locked: Gate 3 does not exist yet in Weeks 2-4.
    assert status["render_blocked"] is True
    assert status["gate3"]["approved"] is False


def test_gate_approve_requires_review_then_completeness(store):
    project = store.create_project("demo-user", {"title": "Gated", "mode": "A"})
    project.generate_screenplay({"idea": "A test story.", "genre": "Adventure"})
    # No scene accepted yet: gate approval is refused, plainly.
    with pytest.raises(ValueError, match="Every scene must be accepted"):
        project.approve_gate(1)
    for scene in project.screenplay["scenes"]:
        project.accept_scene(scene["order"])
    # Gate 1: characters are unlocked mock cast — refused, naming who is missing.
    with pytest.raises(ValueError, match="locked look"):
        project.approve_gate(1)
    for char in project.characters:
        project.update_character(char["key"], {"look": f"{char['name']} — mock look."})
        project.lock_character_look(char["key"])
    assert project.approve_gate(1)["gate1"]["approved"] is True
    # Gate 2: no shot has a still yet — refused, naming the missing shots.
    with pytest.raises(ValueError, match="still need a scene still"):
        project.approve_gate(2)
    for shot in project.screenplay["shots"]:
        project.link_shot_still(shot["shot"], "lib-still-s1-1")
    assert project.approve_gate(2)["gate2"]["approved"] is True
    # Still blocked: Gate 3 arrives in Weeks 4-6.
    assert project.gate_status()["render_blocked"] is True


def test_gate2_approval_requires_review_and_gate1(store):
    # QA B1 repro: link every shot, zero scenes accepted — Gate 2 must refuse.
    project = store.create_project("demo-user", {"title": "Gated 2", "mode": "A"})
    project.generate_screenplay({"idea": "A test story.", "genre": "Adventure"})
    for shot in project.screenplay["shots"]:
        project.link_shot_still(shot["shot"], "lib-still-s1-1")
    with pytest.raises(ValueError, match="Every scene must be accepted"):
        project.approve_gate(2)
    # Accept every scene, but Gate 1 is still unapproved — Gate 2 must refuse.
    for scene in project.screenplay["scenes"]:
        project.accept_scene(scene["order"])
    with pytest.raises(ValueError, match="Gate 1"):
        project.approve_gate(2)
    # Approve Gate 1 first, then Gate 2 succeeds.
    for char in project.characters:
        project.update_character(char["key"], {"look": f"{char['name']} — mock look."})
        project.lock_character_look(char["key"])
    assert project.approve_gate(1)["gate1"]["approved"] is True
    assert project.approve_gate(2)["gate2"]["approved"] is True


def test_gate3_cannot_be_approved(store):
    project = store.create_project("demo-user", {"title": "Gated", "mode": "A"})
    with pytest.raises(ValueError, match="Gate 3"):
        project.approve_gate(3)


def test_lock_look_requires_a_look_and_editing_unlocks(store):
    project = store.create_project("demo-user", {"title": "Cast", "mode": "A"})
    project.generate_screenplay({"idea": "x", "genre": "Comedy"})
    hero = project.characters[1]
    assert hero["look"] == ""  # mock cast has no look yet
    with pytest.raises(ValueError, match="a look first"):
        project.lock_character_look(hero["key"])
    project.update_character(hero["key"], {"look": "Tall, red coat, quick smile."})
    locked = project.lock_character_look(hero["key"])
    assert locked["locked"] is True
    assert locked["locked_reference"] == f"character:{hero['key']}"
    # Editing a locked character unlocks the look — it must be locked again.
    project.update_character(hero["key"], {"costume": "Blue coat instead."})
    assert project.get_character(hero["key"])["locked"] is False


def test_noop_character_update_keeps_locked_look(store):
    # QA B4: saving a locked character with no edits used to unlock it.
    project = store.create_project("demo-user", {"title": "Cast", "mode": "A"})
    project.generate_screenplay({"idea": "x", "genre": "Comedy"})
    hero = project.characters[1]
    project.update_character(hero["key"], {"look": "Tall, red coat, quick smile."})
    project.lock_character_look(hero["key"])
    assert project.get_character(hero["key"])["locked"] is True
    project.update_character(hero["key"], {})
    assert project.get_character(hero["key"])["locked"] is True
    project.update_character(hero["key"], {"look": "Tall, red coat, quick smile."})
    assert project.get_character(hero["key"])["locked"] is True
    # A real change still unlocks the look — it must be locked again.
    project.update_character(hero["key"], {"costume": "Blue coat instead."})
    assert project.get_character(hero["key"])["locked"] is False


def test_link_still_validates_shot_and_still(store):
    project = store.create_project("demo-user", {"title": "Stills", "mode": "A"})
    project.generate_screenplay({"idea": "x", "genre": "Drama"})
    with pytest.raises(ValueError, match="Shot S9-99"):
        project.link_shot_still("S9-99", "lib-still-s1-1")
    with pytest.raises(ValueError, match="not found"):
        project.link_shot_still("S1-01", "lib-still-nope")
    shot = project.link_shot_still("S1-01", "lib-still-s2-2")
    assert shot["scene_still_id"] == "lib-still-s2-2"
    assert shot["source_status"] == "approved"


def test_upload_asset_validation(store):
    project = store.create_project("demo-user", {"title": "Uploads", "mode": "A"})
    with pytest.raises(ValueError, match="name"):
        project.upload_asset({"kind": "still", "data_url": "data:image/png;base64,AAA"})
    with pytest.raises(ValueError, match="kind"):
        project.upload_asset({"name": "x", "kind": "poster", "data_url": "data:image/png;base64,AAA"})
    with pytest.raises(ValueError, match="did not arrive as a file"):
        project.upload_asset({"name": "x", "kind": "still", "data_url": "https://example.com/x.png"})
    asset = project.upload_asset({"name": "my-hero.png", "kind": "still",
                                  "data_url": "data:image/png;base64,AAA"})
    assert asset["id"].startswith("upload-")
    assert asset["rights"]["licence"] == "creator-owned upload"
    # An upload can be linked to a shot like a library still.
    project.generate_screenplay({"idea": "x", "genre": "Adventure"})
    shot = project.link_shot_still("S1-01", asset["id"])
    assert shot["scene_still_id"] == asset["id"]


def test_add_character_validation(store):
    project = store.create_project("demo-user", {"title": "Cast", "mode": "A"})
    with pytest.raises(ValueError, match="name"):
        project.add_character({"key": "", "name": ""})
    char = project.add_character({"key": "sage", "name": "Sage", "look": "Old, kind eyes."})
    assert char["locked"] is False
    with pytest.raises(ValueError, match="already in this project"):
        project.add_character({"key": "sage", "name": "Sage Again"})
