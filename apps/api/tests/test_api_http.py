"""HTTP-level API tests (FastAPI TestClient).

SKIPPED when fastapi/httpx are not installed — this shell has no PyPI
access, so these run in CI or any machine with the API deps installed:
    pip install -r apps/api/requirements.txt
    python3 -m pytest apps/api/tests/test_api_http.py -q
"""
import pytest

pytest.importorskip("fastapi")
pytest.importorskip("httpx")

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402
from app.store import reset_store  # noqa: E402

AUTH = {"Authorization": "Bearer demo-token"}


@pytest.fixture(autouse=True)
def fresh_store():
    reset_store()


@pytest.fixture()
def client():
    return TestClient(app)


def test_health(client):
    r = client.get("/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok"
    assert body["seed_loaded"] is True
    assert body["projects"] == 1


def test_auth_required(client):
    assert client.get("/api/v1/projects").status_code == 401


def test_list_create_get_project(client):
    r = client.get("/api/v1/projects", headers=AUTH)
    assert r.status_code == 200
    assert r.json()["projects"][0]["id"] == "demo-four-gitas"

    r = client.post("/api/v1/projects", headers=AUTH,
                    json={"title": "My First Short", "mode": "A", "genre": "Comedy"})
    assert r.status_code == 201
    pid = r.json()["id"]

    r = client.get(f"/api/v1/projects/{pid}", headers=AUTH)
    assert r.status_code == 200
    assert r.json()["title"] == "My First Short"
    assert r.json()["screenplay"] is None


def test_create_validates_title(client):
    r = client.post("/api/v1/projects", headers=AUTH, json={"title": "", "mode": "A"})
    assert r.status_code == 400


def test_demo_screenplay_endpoint(client):
    r = client.get("/api/v1/projects/demo-four-gitas/screenplay", headers=AUTH)
    assert r.status_code == 200
    assert r.json()["screenplay"]["screenplay_word_count"] == 667
    assert len(r.json()["screenplay"]["scenes"]) == 7


def test_router_providers_and_mock_generate(client):
    r = client.get("/api/v1/router/providers", headers=AUTH)
    assert r.status_code == 200
    assert len(r.json()["providers"]) == 5
    r = client.post("/api/v1/router/generate", headers=AUTH,
                    json={"kind": "voice", "prompt": "narrate scene 1"})
    assert r.status_code == 200
    assert r.json()["cost_usd"] == 0.0
    assert r.json()["status"] == "mock-complete"


def test_libraries_locations(client):
    r = client.get("/api/v1/libraries/locations", headers=AUTH)
    assert r.status_code == 200
    assert len(r.json()["locations"]) == 5
    assert len(r.json()["stills"]) == 11


def _new_project(client, title="The River of Light", mode="A"):
    r = client.post("/api/v1/projects", headers=AUTH, json={"title": title, "mode": mode})
    assert r.status_code == 201
    return r.json()["id"]


def test_mock_generate_and_scene_review_flow(client):
    pid = _new_project(client)
    r = client.post(f"/api/v1/projects/{pid}/screenplay:generate", headers=AUTH,
                    json={"idea": "A quiet monk.", "genre": "Drama", "runtime_target_s": 120})
    assert r.status_code == 200
    assert len(r.json()["screenplay"]["scenes"]) == 3

    r = client.get(f"/api/v1/projects/{pid}/review", headers=AUTH)
    assert r.status_code == 200
    assert r.json()["can_advance"] is False

    # Gates refuse approval before review is done.
    r = client.post(f"/api/v1/projects/{pid}/gates/1:approve", headers=AUTH)
    assert r.status_code == 400

    for order in (1, 2, 3):
        r = client.post(f"/api/v1/projects/{pid}/scenes/{order}:accept", headers=AUTH)
        assert r.status_code == 200
    r = client.get(f"/api/v1/projects/{pid}/review", headers=AUTH)
    assert r.json()["can_advance"] is True

    # Regenerate one scene only; the accepted ones stay accepted.
    r = client.post(f"/api/v1/projects/{pid}/scenes/2:regenerate", headers=AUTH, json={})
    assert r.status_code == 200
    assert r.json()["review"]["accepted_orders"] == [1, 3]


def test_import_preserves_structure(client):
    pid = _new_project(client, title="Mine", mode="B")
    r = client.post(f"/api/v1/projects/{pid}/screenplay:import", headers=AUTH,
                    json={"text": "SCENE 1 - Start\nNARRATOR: Hello there.\n", "genre": "Comedy"})
    assert r.status_code == 200
    sp = r.json()["screenplay"]
    assert sp["scenes"][0]["title"] == "Start"
    assert sp["scenes"][0]["lines"][0]["text"] == "Hello there."
    assert sp["genre_pass_notes"]


def test_gates_flow_and_render_stays_locked(client):
    pid = _new_project(client)
    client.post(f"/api/v1/projects/{pid}/screenplay:generate", headers=AUTH,
                json={"idea": "x", "genre": "Adventure", "runtime_target_s": 60})
    for order in (1, 2, 3):
        client.post(f"/api/v1/projects/{pid}/scenes/{order}:accept", headers=AUTH)

    # Lock every character's look, then approve Gate 1.
    r = client.get(f"/api/v1/projects/{pid}/characters", headers=AUTH)
    for char in r.json()["characters"]:
        client.patch(f"/api/v1/projects/{pid}/characters/{char['key']}", headers=AUTH,
                     json={"look": "Mock look."})
        r = client.post(f"/api/v1/projects/{pid}/characters/{char['key']}:lock-look", headers=AUTH)
        assert r.status_code == 200
    r = client.post(f"/api/v1/projects/{pid}/gates/1:approve", headers=AUTH)
    assert r.status_code == 200
    assert r.json()["gate1"]["approved"] is True

    # Gate 2 refuses until every shot links to a still — and names them.
    r = client.post(f"/api/v1/projects/{pid}/gates/2:approve", headers=AUTH)
    assert r.status_code == 400
    assert "S1-01" in r.json()["detail"]
    r = client.get(f"/api/v1/projects/{pid}/gates", headers=AUTH)
    missing = r.json()["gate2"]["missing"]
    for shot_id in missing:
        r = client.post(f"/api/v1/projects/{pid}/shots/{shot_id}:link-still", headers=AUTH,
                        json={"still_id": "lib-still-s1-1"})
        assert r.status_code == 200
    r = client.post(f"/api/v1/projects/{pid}/gates/2:approve", headers=AUTH)
    assert r.json()["gate2"]["approved"] is True
    # Rendering stays locked: Gate 3 arrives in Weeks 4-6.
    assert r.json()["render_blocked"] is True

    # Gate 3 cannot be approved.
    r = client.post(f"/api/v1/projects/{pid}/gates/3:approve", headers=AUTH)
    assert r.status_code == 400
