"""Store + project rules (stdlib only)."""
import pytest

from app.store import Store, reset_store


@pytest.fixture()
def store():
    return reset_store()


def test_seed_demo_project_loads(store):
    assert store.seed_loaded is True
    demo = store.get_project("demo-user", "demo-four-gitas")
    assert demo is not None
    assert demo.title == "The Many Gitas"
    assert demo.screenplay["screenplay_word_count"] == 667
    assert len(demo.screenplay["scenes"]) == 7
    assert len(demo.screenplay["shots"]) == 64


def test_list_shows_demo_first(store):
    store.create_project("demo-user", {"title": "My First Short", "mode": "A"})
    projects = store.list_projects("demo-user")
    assert projects[0]["id"] == "demo-four-gitas"
    assert len(projects) == 2


def test_create_requires_title(store):
    with pytest.raises(ValueError, match="title"):
        store.create_project("demo-user", {"title": "   ", "mode": "A"})


def test_create_rejects_bad_mode_and_status(store):
    with pytest.raises(ValueError, match="Mode"):
        store.create_project("demo-user", {"title": "X", "mode": "C"})
    with pytest.raises(ValueError, match="Status"):
        store.create_project("demo-user", {"title": "X", "mode": "A", "status": "done"})


def test_projects_are_isolated_by_owner(store):
    store.create_project("demo-user", {"title": "Mine", "mode": "A"})
    assert store.list_projects("someone-else") == []
    assert store.get_project("someone-else", "demo-four-gitas") is None


def test_new_project_has_no_screenplay_yet(store):
    p = store.create_project("demo-user", {"title": "Blank", "mode": "B", "genre": "Comedy"})
    assert p.screenplay is None
    assert p.summary()["scene_count"] == 0
    assert p.summary()["status"] == "drafting"
