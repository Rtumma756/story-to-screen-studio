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

from .services import libraries as libraries_svc
from .services import writing as writing_svc

SEED_DIR = os.path.join(os.path.dirname(__file__), "..", "..", "..", "seed", "demo-four-gitas")
SEED_DIR = os.path.normpath(SEED_DIR)

VALID_STATUSES = ("drafting", "gates", "rendering", "ready")
VALID_MODES = ("A", "B")
MAX_UPLOAD_BYTES = 2_000_000  # demo-mode uploads are kept in memory; 2 MB cap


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
    # Weeks 2-4: per-project characters (copies of the Character Bible
    # defaults, editable, each with a locked look) and gate approvals.
    # Gates are stored as {"gate1": {"status": "pending"|"approved"}, ...}.
    characters: list = field(default_factory=list)
    gates: dict = field(default_factory=lambda: {
        "gate1": {"status": "pending"}, "gate2": {"status": "pending"}})
    uploads: list = field(default_factory=list)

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
        d["characters"] = self.characters
        d["gates"] = self.gates
        d["gate_status"] = writing_svc.gate_status(
            self.screenplay, self.characters, self.gates)
        return d

    # -- writing + gates (Weeks 2-4) ------------------------------------
    def _require_screenplay(self) -> dict:
        if not self.screenplay:
            raise ValueError("No screenplay yet — write one first (Mode A mock generation or Mode B import).")
        return self.screenplay

    def generate_screenplay(self, inputs: dict) -> dict:
        sp = writing_svc.generate_mock_screenplay({
            "title": self.title,
            "idea": inputs.get("idea", ""),
            "genre": inputs.get("genre") or self.genre or "Adventure",
            "tone": inputs.get("tone") or self.tone or "Warm",
            "runtime_target_s": inputs.get("runtime_target_s") or self.runtime_target_s,
            "audience": inputs.get("audience") or self.audience or "General",
        })
        self.screenplay = sp
        self.genre = sp["genre"]
        self.tone = sp["tone"]
        self.runtime_target_s = sp["runtime_target_s"]
        self.characters = [dict(c) for c in sp["cast"]]
        self.status = "gates"
        return sp

    def import_screenplay(self, text: str, inputs: dict) -> dict:
        sp = writing_svc.import_screenplay(text, {
            "title": self.title,
            "genre": inputs.get("genre") or self.genre or "Adventure",
            "tone": inputs.get("tone") or self.tone or "Warm",
            "audience": inputs.get("audience") or self.audience or "General",
        })
        self.screenplay = sp
        self.genre = sp["genre"]
        self.tone = sp["tone"]
        self.runtime_target_s = sp["runtime_target_s"]
        # Imported cast is unknown until the creator picks characters:
        # start from the demo Bible as editable, unlocked defaults.
        self.characters = [dict(c, locked=False, locked_reference=None,
                                source="library-default")
                           for c in libraries_svc.load_characters()]
        self.status = "gates"
        return sp

    def review_summary(self) -> dict:
        return writing_svc.review_summary(self._require_screenplay())

    def accept_scene(self, order: int) -> dict:
        return writing_svc.accept_scene(self._require_screenplay(), order)

    def edit_scene(self, order: int, updates: dict) -> dict:
        return writing_svc.edit_scene(self._require_screenplay(), order, updates)

    def regenerate_scene(self, order: int, inputs: dict) -> dict:
        return writing_svc.regenerate_scene(self._require_screenplay(), order, {
            "genre": inputs.get("genre") or self.genre,
            "tone": inputs.get("tone") or self.tone,
            "idea": inputs.get("idea", ""),
        })

    def gate_status(self) -> dict:
        return writing_svc.gate_status(self.screenplay, self.characters, self.gates)

    def approve_gate(self, gate: int) -> dict:
        if gate not in (1, 2):
            raise ValueError("Only Gates 1 and 2 can be approved in Weeks 2–4. "
                             "Gate 3 (voices and music) arrives in Weeks 4–6.")
        if not self.screenplay:
            raise ValueError("No screenplay yet — write one first.")
        # The scene-review rule applies to BOTH gates (QA B1): a project
        # cannot advance until every scene is accepted, and Gate 2 cannot
        # be approved before Gate 1.
        if not writing_svc.all_scenes_accepted(self.screenplay):
            raise ValueError("Every scene must be accepted before a gate can be approved. "
                             "Finish the scene review first.")
        status = self.gate_status()
        if gate == 2 and not status["gate1"]["approved"]:
            raise ValueError("Gate 1 (character stills) must be approved before Gate 2.")
        check = status["gate1"] if gate == 1 else status["gate2"]
        if not check["complete"]:
            raise ValueError(check["message"])
        self.gates[f"gate{gate}"] = {"status": "approved"}
        return self.gate_status()

    def get_character(self, key: str) -> dict | None:
        for c in self.characters:
            if c.get("key") == key:
                return c
        return None

    def update_character(self, key: str, updates: dict) -> dict:
        char = self.get_character(key)
        if char is None:
            raise ValueError(f"Character '{key}' is not in this project.")
        # Only a real change unlocks a locked look (QA B4): saving with no
        # edits, or with the same values, keeps the lock.
        changed = False
        for field_name in ("name", "look", "costume", "personality", "voice_style"):
            if field_name in updates and updates[field_name] is not None:
                if char.get(field_name) != updates[field_name]:
                    char[field_name] = updates[field_name]
                    changed = True
        if updates.get("image_url"):
            if char.get("image_url") != updates["image_url"]:
                changed = True
            char["image_url"] = updates["image_url"]
            new_reference = updates.get("locked_reference") or char.get("locked_reference")
            if char.get("locked_reference") != new_reference:
                changed = True
            char["locked_reference"] = new_reference
        # Editing a locked character unlocks the look — it must be locked again.
        if changed and char.get("locked"):
            char["locked"] = False
            char["locked_reference"] = None
        return char

    def add_character(self, data: dict) -> dict:
        key = (data.get("key") or "").strip().lower().replace(" ", "_")
        name = (data.get("name") or "").strip()
        if not key or not name:
            raise ValueError("A character needs a name.")
        if self.get_character(key) is not None:
            raise ValueError(f"A character called '{name}' is already in this project.")
        char = {
            "key": key, "name": name, "role": data.get("role", ""),
            "look": data.get("look", ""), "costume": data.get("costume", ""),
            "personality": data.get("personality", ""),
            "voice_style": data.get("voice_style", ""),
            "image_url": data.get("image_url"),
            "locked": False, "locked_reference": None,
            "source": data.get("source", "custom"),
        }
        self.characters.append(char)
        return char

    def lock_character_look(self, key: str) -> dict:
        char = self.get_character(key)
        if char is None:
            raise ValueError(f"Character '{key}' is not in this project.")
        if not (char.get("look") or "").strip():
            raise ValueError(f"Give {char.get('name')} a look first — describe how they look, then lock it.")
        char["locked"] = True
        char["locked_reference"] = char.get("locked_reference") or f"character:{key}"
        return char

    def link_shot_still(self, shot_id: str, still_id: str) -> dict:
        sp = self._require_screenplay()
        shot = next((s for s in sp["shots"] if s.get("shot") == shot_id), None)
        if shot is None:
            raise ValueError(f"Shot {shot_id} was not found in this screenplay.")
        still = libraries_svc.library_still(still_id)
        uploaded = next((u for u in self.uploads if u["id"] == still_id), None)
        if still is None and uploaded is None:
            raise ValueError(f"Still '{still_id}' was not found in the library or your uploads.")
        shot["scene_still_id"] = still_id
        shot["source"] = still["file"] if still else uploaded["name"]
        shot["source_status"] = "approved"
        shot["source_kind"] = "still"
        return shot

    def upload_asset(self, data: dict) -> dict:
        name = (data.get("name") or "").strip()
        kind = data.get("kind", "still")
        data_url = data.get("data_url") or ""
        if not name:
            raise ValueError("Give the upload a name.")
        if kind not in ("still", "video", "voice", "music"):
            raise ValueError("Upload kind must be still, video, voice, or music.")
        if not data_url.startswith("data:"):
            raise ValueError("The upload did not arrive as a file — try again.")
        if len(data_url) > MAX_UPLOAD_BYTES * 4 // 3 + 100:
            raise ValueError("That file is too large for a demo upload — keep it under 2 MB.")
        asset = {
            "id": f"upload-{uuid.uuid4().hex[:12]}",
            "name": name, "kind": kind, "data_url": data_url,
            "source": "upload",
            "rights": {"owner": "uploader", "source": "upload", "licence": "creator-owned upload"},
        }
        self.uploads.append(asset)
        return asset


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
            # Demo characters: the approved designs from the Character Bible,
            # locked from the start (their look is the reference for every shot).
            characters = [dict(c, locked=True,
                               locked_reference=f"library-character:{c['key']}",
                               source="library-default")
                          for c in libraries_svc.load_characters()]
            # Approved shots already link to their still (source file -> library
            # still id); planned shots (S5-S7) have no still yet and block
            # Gate 2 until one is linked — that is the gate working as designed.
            for shot in screenplay.get("shots", []):
                if shot.get("source") and shot.get("source_status") == "approved":
                    shot["scene_still_id"] = libraries_svc.still_id_for_file(shot["source"])
                else:
                    shot["scene_still_id"] = None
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
                characters=characters,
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
        # One source of truth: the Character Bible in seed/libraries/.
        return libraries_svc.load_characters()

    def seed_locations(self) -> dict:
        return libraries_svc.load_locations()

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
