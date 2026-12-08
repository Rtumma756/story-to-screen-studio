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
