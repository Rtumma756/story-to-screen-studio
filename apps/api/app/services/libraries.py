"""Built-in library defaults (Weeks 2-4, plan §5 libraries endpoints).

Stdlib only. The defaults are data, not code: seed/libraries/*.json is the
canonical source, and these loaders read it. The web client mirrors the
same defaults as client-side constants (apps/web/lib/libraries.ts) because
library assets with NULL project_id have no RLS path yet (QA #14) — library
defaults stay client-side constants this phase rather than DB rows.
"""
from __future__ import annotations

import json
import os

SEED_DIR = os.path.join(os.path.dirname(__file__), "..", "..", "..", "..", "seed")
SEED_DIR = os.path.normpath(SEED_DIR)
LIBRARIES_DIR = os.path.join(SEED_DIR, "libraries")
DEMO_DIR = os.path.join(SEED_DIR, "demo-four-gitas")


def _load_json(path: str):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def load_characters() -> list[dict]:
    """Character Bible defaults — the 5 demo characters."""
    data = _load_json(os.path.join(LIBRARIES_DIR, "characters.json"))
    return data["characters"]


def load_locations() -> dict:
    """Scene / Location Library — 5 built-in locations + 11 demo stills."""
    return _load_json(os.path.join(LIBRARIES_DIR, "locations.json"))


def load_stills() -> list[dict]:
    return load_locations()["stills"]


def still_id_for_file(filename: str) -> str:
    return "lib-still-" + filename.replace(".png", "").replace(".mp4", "")


def demo_character(key: str) -> dict | None:
    for c in load_characters():
        if c.get("key") == key:
            return c
    return None


def library_still(still_id: str) -> dict | None:
    for s in load_stills():
        if s.get("id") == still_id:
            return s
    return None
