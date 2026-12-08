"""Seed integrity — the demo seed must stay faithful to the source film work."""
import json
import os

SEED = os.path.normpath(os.path.join(os.path.dirname(__file__), "..", "..", "..", "seed", "demo-four-gitas"))


def load(name):
    with open(os.path.join(SEED, name), encoding="utf-8") as f:
        return json.load(f)


def test_screenplay_word_count_is_667():
    sp = load("screenplay.json")
    assert sp["screenplay_word_count"] == 667
    total = sum(s["word_count"] for s in sp["scenes"])
    assert total == 667


def test_seven_scenes_windows_sum_to_300s():
    sp = load("screenplay.json")
    assert len(sp["scenes"]) == 7
    assert sp["scenes"][-1]["end_s"] == 300
    for a, b in zip(sp["scenes"], sp["scenes"][1:]):
        assert a["end_s"] == b["start_s"], "scene windows must be contiguous"


def test_shots_cover_all_scenes_and_part1_is_approved():
    sp = load("screenplay.json")
    by_scene = {}
    for sh in sp["shots"]:
        by_scene.setdefault(sh["scene"], []).append(sh)
    assert len(sp["shots"]) == 64
    assert {len(v) for v in by_scene.values()} == {8, 6, 9, 10, 10, 12, 9} or \
        sorted(len(v) for v in by_scene.values()) == [6, 8, 9, 9, 10, 10, 12]
    for n in (1, 2, 3, 4):
        assert all(s["source_status"] == "approved" for s in by_scene[n])
        assert all(s["source"] for s in by_scene[n])
    for n in (5, 6, 7):
        assert all(s["source_status"] == "planned" for s in by_scene[n])


def test_characters_have_en_and_hi_kokoro_cast():
    chars = load("characters.json")["characters"]
    assert len(chars) == 5
    for c in chars:
        assert c["kokoro_en"]["voice"] and c["kokoro_hi"]["voice"]
        assert 0 < c["kokoro_en"]["speed"] <= 1.0


def test_voice_options_three_with_measured_timings():
    opts = load("voice-options.json")["options"]
    assert [o["key"] for o in opts] == ["calm-narrator", "dramatic", "intimate"]
    ref = opts[0]
    assert ref["status"] == "reference"
    # Measured Part 1 speech (cast sheet): EN 29.08+30.48+33.35+40.35 = 133.26 s,
    # HI 24.60+30.20+40.69+46.43 = 141.92 s. The sheet's totals (134.76 / 143.42)
    # add the 3 x 0.5 s scene gaps; the seed stores speech only.
    en14 = sum(float(ref["narration_en_s"][str(n)]) for n in (1, 2, 3, 4))
    assert abs(en14 - 133.26) < 0.01
    hi14 = sum(float(ref["narration_hi_s"][str(n)]) for n in (1, 2, 3, 4))
    assert abs(hi14 - 141.92) < 0.01


def test_music_licences_closed():
    tracks = load("music.json")["tracks"]
    licensed = [t for t in tracks if t["file"]]
    assert len(licensed) == 2
    for t in licensed:
        assert "Pixabay" in t["licence"] or "Mixkit" in t["licence"]
        assert "verified" in t["licence_status"] or "closed" in t["licence_status"]
        assert t["source_url"].startswith("https://")


def test_manifest_counts_match_files():
    m = load("manifest.json")
    assert m["screenplay_words"] == 667
    assert m["scenes"] == 7 and m["shots"] == 64
    assert m["stills"] == 11 and m["hero_videos"] == 5
    for f in ("cue-timings-en.json", "cue-timings-hi.json"):
        assert os.path.exists(os.path.join(SEED, f))
    for f in ("screenplay.json", "characters.json", "voice-options.json", "music.json", "stills.json"):
        assert os.path.exists(os.path.join(SEED, f))


def test_seed_binary_assets_present():
    assets = os.path.join(SEED, "assets")
    stills = [f for f in os.listdir(assets) if f.endswith(".png")]
    videos = [f for f in os.listdir(assets) if f.endswith(".mp4")]
    audio = [f for f in os.listdir(assets) if f.endswith(".mp3")]
    assert len(stills) == 11, stills
    assert len(videos) == 6, videos  # 5 hero + 1 test clip
    assert len(audio) == 10, audio  # 8 narration + 2 music
    for f in stills + videos + audio:
        assert os.path.getsize(os.path.join(assets, f)) > 0
