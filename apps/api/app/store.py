"""In-memory store + demo seed loading (stdlib only — no third-party imports).

The store is the Weeks 1-2 persistence layer. It loads the demo project from
seed/demo-four-gitas/*.json on first use and keeps user-created projects in
memory. The SQLAlchemy models (models.py) and the Supabase migration
(infra/supabase/migrations/001_init.sql) carry the same shape for Postgres;
when the database lands, this store is replaced by a repository over it
without changing the router handlers.
"""
from __future__ import annotations

import copy
import json
import os
import uuid
from dataclasses import dataclass, field

SEED_DIR = os.path.join(os.path.dirname(__file__), "..", "..", "..", "seed", "demo-four-gitas")
SEED_DIR = os.path.normpath(SEED_DIR)

VALID_STATUSES = ("drafting", "gates", "rendering", "ready")
VALID_MODES = ("A", "B")


def _load_json(name: str):
    with open(os.path.join(SEED_DIR, name), encoding="utf-8") as f:
        return json.load(f)


@dataclass
class Project:
    id: str
    owner: str
    title: str
    mode: str
    genre: str = ""
    tone: str = ""
    runtime_target_s: int = 300
    audience: str = ""
    status: str = "drafting"
    tier: str = "free"
    cost_cap_usd: float = 0.0
    screenplay: dict | None = None

    def summary(self) -> dict:
        scenes = (self.screenplay or {}).get("scenes", [])
        shots = (self.screenplay or {}).get("shots", [])
        return {
            "id": self.id,
            "title": self.title,
            "mode": self.mode,
            "genre": self.genre,
            "tone": self.tone,
            "runtime_target_s": self.runtime_target_s,
            "audience": self.audience,
            "status": self.status,
            "tier": self.tier,
            "scene_count": len(scenes),
            "shot_count": len(shots),
            "word_count": (self.screenplay or {}).get("screenplay_word_count"),
        }

    def detail(self) -> dict:
        d = self.summary()
        d["screenplay"] = self.screenplay
        return d


class Store:
    """One store per process. Demo seed is loaded once; user projects are
    kept in insertion order so My Movies lists newest first."""

    def __init__(self, seed_dir: str = SEED_DIR):
        self._seed_dir = seed_dir
        self._projects: dict[str, Project] = {}
        self.seed_loaded = False
        self.seed_error: str | None = None
        self._load_seed()

    # -- seed ------------------------------------------------------------
    def _load_seed(self) -> None:
        try:
            screenplay = _load_json("screenplay.json")
            self._seed = screenplay
            demo = Project(
                id="demo-four-gitas",
                owner="demo-user",
                title=screenplay["title"],
                mode=screenplay["mode"],
                genre=screenplay["genre"],
                tone=screenplay["tone"],
                runtime_target_s=screenplay["runtime_target_s"],
                audience=screenplay["audience"],
                status="drafting",
                tier="free",
                screenplay=screenplay,
            )
            self._projects[demo.id] = demo
            self.seed_loaded = True
        except Exception as exc:  # seed files missing in a bare checkout
            self.seed_error = str(exc)

    @property
    def seed(self) -> dict:
        return getattr(self, "_seed", {})

    # -- projects --------------------------------------------------------
    def count_projects(self) -> int:
        return len(self._projects)

    def list_projects(self, owner: str) -> list[dict]:
        mine = [p for p in self._projects.values() if p.owner == owner]
        mine.sort(key=lambda p: 0 if p.id == "demo-four-gitas" else 1)  # demo first, then the rest
        return [p.summary() for p in mine]

    def get_project(self, owner: str, project_id: str) -> Project | None:
        p = self._projects.get(project_id)
        return p if p and p.owner == owner else None

    def create_project(self, owner: str, data: dict) -> Project:
        title = (data.get("title") or "").strip()
        if not title:
            raise ValueError("Give the movie a title.")
        mode = data.get("mode", "A")
        if mode not in VALID_MODES:
            raise ValueError("Mode must be A (prompt-only) or B (supply my own).")
        status = data.get("status", "drafting")
        if status not in VALID_STATUSES:
            raise ValueError(f"Status must be one of {', '.join(VALID_STATUSES)}.")
        p = Project(
            id=f"proj-{uuid.uuid4().hex[:12]}",
            owner=owner,
            title=title,
            mode=mode,
            genre=data.get("genre", ""),
            tone=data.get("tone", ""),
            runtime_target_s=int(data.get("runtime_target_s", 300)),
            audience=data.get("audience", ""),
            status=status,
            tier=data.get("tier", "free"),
            cost_cap_usd=float(data.get("cost_cap_usd", 0)),
            screenplay=None,
        )
        self._projects[p.id] = p
        return p

    def seed_characters(self) -> list[dict]:
        return _load_json("characters.json")["characters"]

    def seed_voice_options(self) -> list[dict]:
        return _load_json("voice-options.json")["options"]

    def seed_music(self) -> list[dict]:
        return _load_json("music.json")["tracks"]


_store: Store | None = None


def get_store() -> Store:
    global _store
    if _store is None:
        _store = Store()
    return _store


def reset_store() -> Store:
    """Tests only — fresh store with a re-loaded seed."""
    global _store
    _store = Store()
    return _store
