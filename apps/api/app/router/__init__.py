"""Model Router — one interface per provider kind (plan §A).

Mock providers implement the same interfaces as the real ones, so the MVP
proves the flow at $0 and a real provider can be swapped in from Settings
without touching product code. No real provider is wired in Weeks 1-2.

Routing by shot type (plan §A): hero action shots -> premium video model,
static / reused-character shots -> image-to-video or parallax, narration
shots -> stills with Ken Burns motion. In the MVP all three routes resolve
to the CPU path (mock providers); the decision is recorded so the same call
works once real providers land.
"""
from __future__ import annotations

from dataclasses import dataclass, field


@dataclass
class GenerationRequest:
    kind: str  # image | video | voice | music | llm
    prompt: str
    shot_type: str = "narration"  # hero | static | narration
    reference_asset: str | None = None
    project_id: str | None = None


@dataclass
class GenerationResult:
    provider: str
    kind: str
    status: str = "mock-complete"
    asset_ref: str | None = None
    route: str = ""
    note: str = ""
    cost_usd: float = 0.0


class Provider:
    """Interface every provider (mock or real) implements."""

    kind: str = ""
    name: str = ""

    def generate(self, req: GenerationRequest) -> GenerationResult:
        raise NotImplementedError


class MockImageProvider(Provider):
    kind, name = "image", "mock-image"

    def generate(self, req: GenerationRequest) -> GenerationResult:
        return GenerationResult(
            provider=self.name, kind="image",
            asset_ref=f"mock://image/{req.project_id or 'demo'}/{abs(hash(req.prompt)) % 100000}.png",
            route="cpu-parallax",
            note="Mock still — a real image provider is wired in Weeks 8–10 (free tier, mock fallback).",
        )


class MockVideoProvider(Provider):
    kind, name = "video", "mock-video"

    def generate(self, req: GenerationRequest) -> GenerationResult:
        return GenerationResult(
            provider=self.name, kind="video",
            asset_ref=f"mock://video/{req.project_id or 'demo'}/{abs(hash(req.prompt)) % 100000}.mp4",
            route="cpu-ken-burns",
            note="Mock clip — premium video models are a post-MVP decision with their own approval.",
        )


class MockVoiceProvider(Provider):
    kind, name = "voice", "mock-voice"

    def generate(self, req: GenerationRequest) -> GenerationResult:
        return GenerationResult(
            provider=self.name, kind="voice",
            asset_ref=f"mock://voice/{req.project_id or 'demo'}/{abs(hash(req.prompt)) % 100000}.mp3",
            route="kokoro-local",
            note="Mock narration — Kokoro local TTS ($0) is wired as the first real provider in Weeks 4–6.",
        )


class MockMusicProvider(Provider):
    kind, name = "music", "mock-music"

    def generate(self, req: GenerationRequest) -> GenerationResult:
        return GenerationResult(
            provider=self.name, kind="music",
            asset_ref="mock://music/library/krishna-flute.mp3",
            route="licensed-library",
            note="Mock pick — the licensed library is the source in the MVP; generative music is post-MVP.",
        )


class MockLLMProvider(Provider):
    kind, name = "llm", "mock-llm"

    def generate(self, req: GenerationRequest) -> GenerationResult:
        return GenerationResult(
            provider=self.name, kind="llm",
            asset_ref=None,
            route="mock-screenplay",
            note="Mock writing — the LLM orchestrator is wired in Weeks 2–4 (free tier, mock fallback).",
        )


# Route table: (kind, shot_type) -> provider name. Real providers register
# here under the same keys when they land in Settings.
MOCK_PROVIDERS: dict[str, Provider] = {
    "image": MockImageProvider(),
    "video": MockVideoProvider(),
    "voice": MockVoiceProvider(),
    "music": MockMusicProvider(),
    "llm": MockLLMProvider(),
}


def route_for(kind: str, shot_type: str) -> str:
    """Plain-language route decision for a shot type (plan §A)."""
    if kind == "video" and shot_type == "hero":
        return "premium-video (deferred — CPU Ken Burns in the MVP)"
    if kind == "video" and shot_type == "static":
        return "image-to-video / parallax (CPU in the MVP)"
    if kind == "video":
        return "stills with Ken Burns motion (CPU in the MVP)"
    if kind == "voice":
        return "kokoro-local (free, local TTS)"
    if kind == "music":
        return "licensed-library"
    if kind == "image":
        return "cpu-parallax"
    return f"{kind} (mock in the MVP)"


class ModelRouter:
    """Resolves a generation request to a provider and records the route."""

    def __init__(self, providers: dict[str, Provider] | None = None):
        self.providers = providers or MOCK_PROVIDERS

    def list_providers(self) -> list[dict]:
        return [
            {"kind": p.kind, "name": p.name, "status": "mock", "real": False,
             "note": "Mock provider — real providers are wired one at a time from Weeks 8–10."}
            for p in self.providers.values()
        ]

    def generate(self, req: GenerationRequest) -> GenerationResult:
        provider = self.providers.get(req.kind)
        if provider is None:
            raise ValueError(f"No provider registered for kind '{req.kind}'.")
        result = provider.generate(req)
        result.route = route_for(req.kind, req.shot_type)
        return result


router = ModelRouter()
