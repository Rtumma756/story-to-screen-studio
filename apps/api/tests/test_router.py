"""Mock Model Router (stdlib only) — plan §A interfaces."""
import pytest

from app.router import GenerationRequest, ModelRouter, route_for


@pytest.fixture()
def router():
    return ModelRouter()


def test_all_five_kinds_have_mock_providers(router):
    kinds = {p["kind"] for p in router.list_providers()}
    assert kinds == {"image", "video", "voice", "music", "llm"}
    assert all(p["status"] == "mock" and p["real"] is False for p in router.list_providers())


def test_mock_generate_is_free_and_returns_asset_ref(router):
    r = router.generate(GenerationRequest(kind="image", prompt="Krishna on the battlefield",
                                          shot_type="static", project_id="demo-four-gitas"))
    assert r.cost_usd == 0.0
    assert r.status == "mock-complete"
    assert r.asset_ref.startswith("mock://image/")


def test_hero_video_route_names_the_deferred_premium_path(router):
    assert "premium-video" in route_for("video", "hero")
    assert "Ken Burns" in route_for("video", "narration")
    r = router.generate(GenerationRequest(kind="video", prompt="battlefield charge", shot_type="hero"))
    assert "premium-video" in r.route


def test_unknown_kind_rejected(router):
    with pytest.raises(ValueError, match="No provider"):
        router.generate(GenerationRequest(kind="hologram", prompt="x"))


def test_voice_route_is_kokoro_local(router):
    r = router.generate(GenerationRequest(kind="voice", prompt="narrate scene 1"))
    assert r.route == "kokoro-local" or "kokoro" in r.route.lower()
