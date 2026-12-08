#!/usr/bin/env python3
"""Build the Week 1-2 demo seed (seed/demo-four-gitas/*.json) from the
existing Many Gitas film work in ~/workspace/many-gitas/.

Sources (all read, none modified):
- screenplay.md — FINAL SHOOTING SCRIPT, tightened 5:00, 667 words (approved Dec 6)
- shot-list-part1.md — Part 1 shots S1-S4 (33 shots, round 9)
- assets/voices/FINAL-CAST-SHEET.md — Kokoro EN/HI cast + per-scene narration totals
- MUSIC-LICENSE.md — two Pixabay-licensed tracks + Mixkit alternate
- cue-tables-final-en-v2.json / cue-tables-final-hi-v4.json — word timings (copied as-is)

S5-S7 have no shot list yet (Part 1 only covers S1-S4): their shots are
derived from the screenplay lines and marked source_status "planned".
"""
import json, math, os, shutil, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)  # story-to-screen-studio/
MG = os.path.expanduser("~/workspace/many-gitas")
OUT = os.path.join(ROOT, "seed", "demo-four-gitas")

# ---------------------------------------------------------------- screenplay
# Tightened 5:00 shooting script, verbatim lines. Scene windows sum to 300 s.
SCENES = [
    dict(order=1, title="The Question Nobody Asks", start_s=0, end_s=38,
         location="Night sky, then a distant battlefield silhouette",
         emotion="Mystery, curiosity, anticipation",
         visual="Complete darkness. Distant conch. Very slow reveal of stars; a faint golden light; camera moves slowly through the stars. Do not reveal Krishna. Camera approaches a distant battlefield silhouette.",
         camera="Extremely slow push through the starfield.",
         music_sfx="Distant conch, atmospheric drone.",
         transition="Battlefield silhouette resolves into Scene 2.",
         on_screen="ONE DIVINE VOICE. MANY CONVERSATIONS. TIMELESS WISDOM.",
         lines=[
             ("narrator", "How many Bhagavad Gitas are there?"),
             ("narrator", "One?"),
             ("narrator", "Most of us would answer without a second thought."),
             ("narrator", "The Bhagavad Gita. The divine revelation spoken by Sri Krishna to Arjuna, on the battlefield of Kurukshetra."),
             ("narrator", "But what if I told you…"),
             ("narrator", "That was not the only time Krishna revealed the wisdom of the Gita?"),
             ("narrator", "What if the same divine wisdom was revealed in another moment, to another seeker, under completely different circumstances?"),
         ]),
    dict(order=2, title="The First Revelation", start_s=38, end_s=69,
         location="Kurukshetra battlefield. Day, sunlight and dust.",
         emotion="Conflict, vulnerability, divine reassurance",
         visual="Vast battlefield, two armies, dust in sunlight, banners. Camera travels to Krishna's chariot. Arjuna sits, head lowered. Close-ups: trembling hands, troubled eyes. Subtle light surrounds the chariot.",
         camera="Wide establishing → tracking to chariot → close-ups → two-shot.",
         music_sfx="Grand orchestral and Indian-inspired score, restrained during dialogue.",
         transition="Battlefield dissolves into a peaceful palace.",
         on_screen=None,
         lines=[
             ("arjuna", "Krishna… how can I fight my own people? What is the meaning of victory when everything I love stands on the other side?"),
             ("krishna", "Arjuna, you see only what stands before you — bodies, relationships, the fear of loss. But there is a truth beyond what the eyes can see."),
             ("narrator", "And so, on a battlefield, Krishna reveals duty, the eternal soul, and action without attachment."),
             ("narrator", "The world remembers this as the Bhagavad Gita."),
         ]),
    dict(order=3, title="The Gita After the Gita", start_s=69, end_s=103,
         location="A magnificent palace associated with the Pandavas. Warm golden sunlight.",
         emotion="Friendship, remembrance, rediscovery",
         visual="Krishna and Arjuna sit together as friends. Intimate, peaceful atmosphere. No longer a battlefield.",
         camera="Slow, gentle movement; slow pull-back at the end as the palace fades into forest.",
         music_sfx="Warm flute and strings. Birds and wind replace palace ambience at the transition.",
         transition="Palace fades into a forest landscape.",
         on_screen=None,
         lines=[
             ("arjuna", "Krishna… do you remember what you taught me on the battlefield? Those divine words… I have forgotten much of it. Will you teach me again?"),
             ("krishna", "Arjuna, what I revealed then came from divine realization. I cannot simply reproduce it. But I shall share ancient wisdom through other stories."),
             ("narrator", "And this conversation became known as the Anugita."),
             ("narrator", "The Gita after the Gita."),
             ("narrator", "A reminder that even the highest wisdom can be forgotten — and the journey must continue."),
         ]),
    dict(order=4, title="A Different Seeker", start_s=103, end_s=147,
         location="A peaceful forest hermitage. Gentle, reflective light.",
         emotion="Devotion, impending separation, vulnerability",
         visual="Krishna and Uddhava together. Krishna serene; Uddhava troubled. Uddhava approaches Krishna.",
         camera="Emotional close-ups, restrained movement, atmospheric lighting.",
         music_sfx="Gentle, emotional, reflective. Music gradually removed. Cut to black; brief silence.",
         transition="Fade to darkness / cut to black, then Scene 5.",
         on_screen=None,
         lines=[
             ("uddhava", "My Lord, how will I live without you? How will I find peace when you are no longer here? Teach me to see the truth, even as the world changes."),
             ("krishna", "The world will change. Relationships, circumstances — all will change. But one who knows the true nature of the self need not be shaken by change."),
             ("narrator", "But there is another conversation — and this time, the seeker is not Arjuna."),
             ("narrator", "It is Uddhava, his dear companion."),
             ("narrator", "Krishna is preparing to depart from the world."),
             ("narrator", "The Srimad Bhagavatam preserves them as the Uddhava Gita."),
             ("narrator", "A story about a man who lost everything."),
         ]),
    dict(order=5, title="The Man Who Lost Everything", start_s=147, end_s=188,
         location="The Avanti Brahmin's household, then the road. Day.",
         emotion="Human tragedy, loss, isolation",
         visual="Wealthy household — architecture, gold, abundance. He sits alone, counting and protecting his possessions; family looks on with disappointment. Family grows distant; wealth disappears; house empties. Camera follows him as he leaves. He walks alone as a wandering mendicant; people mock him, turn him away, insult him. Realistic, not overdramatized.",
         camera="Slow movement through the house; follow him out; walking shots on the road.",
         music_sfx="Sparse music, low ambient textures, moments of silence.",
         transition="The mockery continues into Scene 6 — same road, same day.",
         on_screen=None,
         lines=[
             ("narrator", "Once, in the land of Avanti, there lived a wealthy Brahmin."),
             ("narrator", "He had riches, property — everything the world calls valuable."),
             ("narrator", "But he had one weakness."),
             ("narrator", "He was miserly, consumed by his wealth, trusting possessions more than people."),
             ("narrator", "In time, his wealth was lost, his family turned away, his possessions disappeared."),
             ("narrator", "The man who spent his life protecting his wealth was left with nothing."),
             ("narrator", "He renounced the world and became a wandering mendicant."),
             ("narrator", "But life did not become kind to him."),
             ("narrator", "People mocked him. Some insulted him."),
             ("narrator", "He did not allow the world to conquer his mind."),
         ]),
    dict(order=6, title="The Greatest Battle Is Within", start_s=188, end_s=255,
         location="Beside a road. Day, moving toward peaceful light.",
         emotion="Humiliation, awakening, inner strength, freedom",
         visual="The Brahmin sits beside a road. A villager approaches and insults him; the sound is loud, then gradually fades. Camera moves toward the Brahmin's face. He remains still; his eyes reflect understanding, not anger. Memories: his former wealth; his empty home; his family's departure; people insulting him — images gradually fade. Close-up; camera slowly moves around him; background becomes quiet and peaceful. Darker tones give way to peaceful light.",
         camera="Slow push to his face; slow orbit; memory images fading.",
         music_sfx="Minimal score, subtle emotional build, silence before the key lines. Wind and environmental sound.",
         transition="The peaceful light carries into the return to Krishna and Uddhava.",
         on_screen=None,
         lines=[
             ("bhikshu", "These people are not the cause of my happiness or sorrow."),
             ("bhikshu", "My own mind, when attached to expectations, possessions and the opinions of others, becomes the source of my suffering."),
             ("bhikshu", "People may insult me. I may lose everything I once possessed."),
             ("bhikshu", "But why should I give them the power to take away my inner peace?"),
             ("bhikshu", "If I allow every insult to enter my heart, every rejection to define my worth, and every loss to destroy my peace…"),
             ("bhikshu", "Then I have made myself a prisoner of the world."),
             ("bhikshu", "But if I master my mind, the world may take my possessions…"),
             ("bhikshu", "It cannot take away my freedom."),
             ("narrator", "Uddhava listens as Krishna tells him this story."),
             ("narrator", "But how could a person endure such humiliation — and what had he discovered?"),
             ("narrator", "And this is the extraordinary teaching of the Bhikshu Gita."),
             ("narrator", "The world brings circumstances, pain, loss. But whether we stay trapped is decided within."),
         ]),
    dict(order=7, title="One Eternal Truth", start_s=255, end_s=300,
         location="Forest hermitage (return). Luminous, peaceful.",
         emotion="Revelation, peace, reflection",
         visual="Return to Krishna and Uddhava; camera slowly approaches. Montage: Arjuna on the battlefield; Krishna and Arjuna in the palace; Uddhava listening; the Avanti Brahmin walking peacefully along a forest path. Fade to black.",
         camera="Slow approach; montage of earlier shots; fade to black.",
         music_sfx="Peaceful orchestral resolution, gentle flute, final silence.",
         transition="Fade to black; end titles.",
         on_screen="THE MANY GITAS — Bhagavad Gita · Anugita · Uddhava Gita · Bhikshu Gita — Different conversations. Different seekers. One timeless journey towards freedom.",
         lines=[
             ("uddhava", "Lord, is this then the greatest lesson? That a person can remain peaceful even when the world is against him?"),
             ("krishna", "Uddhava, the mind alone is the cause of bondage and liberation."),
             ("krishna", "One who is controlled by the mind becomes entangled. One who understands and disciplines the mind discovers freedom."),
             ("narrator", "Three conversations. One journey."),
             ("narrator", "Perhaps the greatest Gita is not the one we simply read."),
             ("narrator", "It is the one we learn to live."),
             ("narrator", "When life takes what you love, when people hurt you, when nothing goes your way…"),
             ("narrator", "Remember the Bhikshu."),
             ("narrator", "You cannot always control what happens outside you — but you can master what happens within."),
         ]),
]

# Shot list Part 1 (round 9), scene-relative times. source is a still or hero
# video file under seed/demo-four-gitas/assets/ (stills) or the web public dir.
SHOTS_P1 = {
    1: [  # S1 — 8 shots, 40.79 s scene time (film 153.46 s cut; screenplay window 38 s)
        (1, 0.00, 6.00, "establishing", "s1-3.png", "s1-3 'The Question' — near-black starfield, one faint golden light, slow push-in. Titles 1-2 over it."),
        (2, 6.00, 3.00, "establishing", "s1-1.png", "s1-1 night-sky wide, brief beat."),
        (3, 9.00, 9.00, "establishing", "s1-4.png", "s1-4 'The Distant Battlefield' — distant night battlefield, golden horizon, very slow push-in."),
        (4, 18.00, 6.00, "establishing", "hero-1-opening.mp4", "Hero clip, starfield push under the 'what if' lines."),
        (5, 24.00, 4.50, "wide", "s1-2.png", "s1-2 wide, slow zoom-out / high drift."),
        (6, 28.50, 4.50, "detail", "s1-2.png", "Tight crop: the golden light on the horizon."),
        (7, 33.00, 3.50, "detail", "s1-2.png", "Tight crop: battlefield standards, left foreground. Music-only tail."),
        (8, 36.50, 4.29, "reveal", "s1-2.png", "Progressive push-in toward the light, into the S1→S2 dissolve."),
    ],
    2: [  # S2 — 6 shots
        (1, 0.00, 9.21, "establishing", "test-clip-s2-2-draft.mp4", "FLUX test clip (Krishna + Arjuna chariot), first 9.21 s. Carries Arjuna's whole opening question."),
        (2, 9.21, 4.42, "close-up", "s2-2.png", "Krishna close-up."),
        (3, 13.62, 4.29, "dialogue", "s2-2.png", "Chariot two-shot."),
        (4, 17.92, 5.04, "close-up", "s2-2.png", "Krishna tighter close-up."),
        (5, 22.96, 7.88, "reveal", "s2-3.png", "s2-3 'The Vishwaroopa' — Krishna deep-blue, multi-armed, crowned in golden light; Arjuna kneeling in prayer."),
        (6, 30.83, 3.79, "dialogue", "s2-2.png", "Two-shot push-in."),
    ],
    3: [  # S3 — 9 shots
        (1, 0.00, 4.00, "dialogue", "s3-2.png", "Arjuna framing."),
        (2, 4.00, 5.92, "dialogue", "s3-2.png", "Arjuna closer (progressive push-in)."),
        (3, 9.92, 6.00, "statement", "s3-2.png", "Krishna framing — philosophical statement."),
        (4, 15.92, 3.08, "dialogue", "s3-2.png", "Krishna closer; cut on the pause after 'reproduce it.'."),
        (5, 19.00, 5.08, "dialogue", "s3-2.png", "Two-shot."),
        (6, 24.08, 4.29, "reveal", "s3-2.png", "Arjuna listening reaction — the Anugita reveal."),
        (7, 28.38, 3.58, "detail", "hero-4-palace.mp4", "Hero clip — moving palace interior (environmental detail)."),
        (8, 31.96, 2.50, "detail", "s3-2.png", "Tight crop: Krishna's hand on the flute."),
        (9, 34.46, 2.96, "wide", "s3-1.png", "Palace wide, reverse angle."),
    ],
    4: [  # S4 — 10 shots
        (1, 0.00, 6.00, "establishing", "hero-5-hermitage.mp4", "Hero clip — forest hermitage video."),
        (2, 6.00, 4.50, "close-up", "s4-1.png", "Uddhava close-up."),
        (3, 10.50, 4.50, "wide", "s4-1.png", "Very slow lateral drift across the clearing."),
        (4, 15.00, 4.00, "dialogue", "s4-1.png", "Medium shot, both figures."),
        (5, 19.00, 6.58, "statement", "s4-2.png", "Krishna close-up — philosophical statement."),
        (6, 25.58, 5.29, "dialogue", "s4-2.png", "Two-shot."),
        (7, 30.88, 3.58, "reveal", "s4-2.png", "Uddhava close-up — the Uddhava reveal."),
        (8, 34.46, 3.50, "reaction", "s4-2.png", "Uddhava tightest (push-in step 2)."),
        (9, 37.96, 4.00, "reaction", "s4-2.png", "Krishna reaction close-up."),
        (10, 41.96, 3.21, "reveal", "s4-2.png", "Final two-shot push-in. 'To be continued...' card over the last 2.5 s."),
    ],
}

# ---------------------------------------------------------------- characters
# Character Bible (screenplay.md) + Kokoro cast (FINAL-CAST-SHEET.md, latest: EN round 8, HI v3).
CHARACTERS = [
    dict(key="narrator", name="Narrator", role="Narrator — the voice of the film",
         look="Deep, warm, contemplative male voice; serene and calming; the mood-setter for the whole film.",
         costume="—", personality="Measured, contemplative, never rushed, never theatrical.",
         voice_style="Serene and calming throughout.",
         kokoro_en=dict(voice="am_michael", speed=0.9),
         kokoro_hi=dict(voice="hm_psi", speed=0.9, note="HI v3: moved off hm_omega so narrator and Arjuna sound different")),
    dict(key="krishna", name="Krishna", role="The divine teacher",
         look="Young adult divine figure; serene deep-blue skin; long wavy black hair with a single peacock feather and small golden crown; ornate gold jewellery; yellow dhoti (pitambara); often with his flute; gentle, compassionate expression.",
         costume="Yellow dhoti, gold jewellery, peacock feather, small crown.",
         personality="Calm, compassionate, gentle authority; serene; never angry or commanding.",
         voice_style="Calm, compassionate, gentle authority.",
         kokoro_en=dict(voice="bm_lewis", speed=0.80),
         kokoro_hi=dict(voice="hm_psi", speed=0.85)),
    dict(key="arjuna", name="Arjuna", role="Warrior prince, the first seeker",
         look="Young warrior prince; warm brown skin; black hair tied back; royal armour over a deep-red and cream dhoti; bow and quiver; gold armlets; expressive face — distressed on the battlefield, open and sincere in the palace.",
         costume="Royal armour, deep-red and cream dhoti, bow and quiver.",
         personality="Emotionally conflicted at first (tense but not shouting), then respectful and sincere.",
         voice_style="Conflicted, then sincere.",
         kokoro_en=dict(voice="am_liam", speed=0.80),
         kokoro_hi=dict(voice="hm_omega", speed=0.90, note="HI v3: 0.85 → 0.90, a little faster")),
    dict(key="uddhava", name="Uddhava", role="Krishna's dear companion, the second seeker",
         look="Middle-aged devotee; warm brown skin; gentle lined face; hair in a topknot/bun; blue shawl over simple cream robes; wooden prayer beads; hands often folded or open in questioning.",
         costume="Blue shawl over simple cream robes, prayer beads.",
         personality="Devoted, emotional, thoughtful; tender and vulnerable.",
         voice_style="Tender and vulnerable.",
         kokoro_en=dict(voice="am_echo", speed=0.85),
         kokoro_hi=dict(voice="hm_psi", speed=0.90)),
    dict(key="bhikshu", name="Avanti Brahmin (Bhikshu)", role="The man who lost everything",
         look="Older man, lean build, grey-streaked hair, kind eyes. Four stages: (a) wealthy — rich cream-and-gold robes, ornaments, guarded expression; (b) diminished — plain robes, worried; (c) mendicant — simple saffron-ochre cloth, wooden staff, bare feet, weathered; (d) peaceful — same mendicant dress, calm and luminous, slight smile.",
         costume="Cream-and-gold robes → plain robes → saffron-ochre mendicant cloth.",
         personality="Initially restrained and reflective; later calm, mature, deeply introspective — quiet strength, not flatness.",
         voice_style="Restrained, reflective, then calm and luminous.",
         kokoro_en=dict(voice="bm_george", speed=0.85, note="No Part 1 lines"),
         kokoro_hi=dict(voice="hm_omega", speed=0.90, note="No Part 1 lines")),
]

# ---------------------------------------------------------------- voice options
# Gate 3: three complete voice-over options. Option 1 is the shipped Kokoro
# cast (real audio + measured timings). Options 2-3 are mock alternates:
# same lines, different pace/voice character, timings scaled from option 1.
# Measured EN narration (round 8, s): S1 29.08, S2 30.48, S3 33.35, S4 40.35 (total 134.76).
# Measured HI narration (v3, s): S1 24.60, S2 30.20, S3 40.69, S4 46.43 (total 143.42).
# S5-S7 timings are estimates from words at 140 wpm narration / 150 wpm dialogue.
VOICE_OPTIONS = [
    dict(key="calm-narrator", name="Calm Narrator", style="Serene, measured, contemplative — the shipped final cast.",
         status="reference", audio="real",
         cast={c["key"]: c["kokoro_en"] for c in CHARACTERS},
         narration_en_s={1: 29.08, 2: 30.48, 3: 33.35, 4: 40.35},
         narration_hi_s={1: 24.60, 2: 30.20, 3: 40.69, 4: 46.43}),
    dict(key="dramatic", name="Dramatic", style="Slower, weightier delivery; longer pauses on the revelations.",
         status="mock", audio="mock",
         cast={c["key"]: dict(c["kokoro_en"], speed=round(c["kokoro_en"]["speed"] * 0.9, 2)) for c in CHARACTERS},
         narration_en_s={1: 32.0, 2: 33.5, 3: 36.7, 4: 44.4},
         narration_hi_s={1: 27.1, 2: 33.2, 3: 44.8, 4: 51.1}),
    dict(key="intimate", name="Intimate", style="Warmer, closer, a little quicker — as if told to one listener.",
         status="mock", audio="mock",
         cast={c["key"]: dict(c["kokoro_en"], speed=round(c["kokoro_en"]["speed"] * 1.08, 2)) for c in CHARACTERS},
         narration_en_s={1: 26.9, 2: 28.2, 3: 30.9, 4: 37.3},
         narration_hi_s={1: 22.8, 2: 28.0, 3: 37.7, 4: 43.0}),
]

# ---------------------------------------------------------------- music
# MUSIC-LICENSE.md — licence CLOSED Dec 7, 2026 for both Pixabay tracks.
MUSIC = [
    dict(key="krishna-flute", title="Krishna Flute", artist="echoes_of_lumen",
         alt_identification="Shazam: 'swear on thunder' by Feycee69 (same recording, same 201.12 s duration)",
         source="Pixabay", source_url="https://pixabay.com/music/india-krishna-flute-596320/",
         licence="Pixabay Content License", licence_status="closed — verified Dec 7, 2026",
         duration_s=201.12, file="track-scene-start-swear-on-thunder.mp3",
         character="Low flute/bansuri over a deep drone, steady throughout.",
         placement={1: 1.0, 2: 1.0, 3: 1.0, 4: 0.6, 5: 0.0, 6: 0.0, 7: 1.0},
         role="Opens the film (S1–S3) and returns for S7."),
    dict(key="inspiring-krishna-light", title="Inspiring Krishna Light", artist="Krasnoshchok (Pavlo Krasnoshchok)",
         alt_identification="ISRC DGA052608270; album 'Inspiring Krishna Light – Single', released 2026-10-21",
         source="Pixabay", source_url="https://pixabay.com/music/build-up-scenes-indian-hindu-krishna-music-493534/",
         licence="Pixabay Content License", licence_status="closed — verified Dec 7, 2026",
         duration_s=153.05, file="track-buildup-inspiring-krishna-light.mp3",
         character="Ambient piano + pads, two swells (quiet open → peaks ~60–80 s and ~130–140 s → release into silence).",
         placement={1: 0.0, 2: 0.0, 3: 0.0, 4: 0.6, 5: 1.0, 6: 0.05, 7: 0.0},
         role="Carries the rising arc (S4–S5); S6 keeps the scripted near-silence (gain 0.05)."),
    dict(key="indian-meditations", title="Indian Meditations", artist="Ahjay Stelino",
         alt_identification="Mixkit track 21",
         source="Mixkit", source_url="https://mixkit.co/free-stock-music/indian-meditations-21/",
         licence="Mixkit Stock Music Free License", licence_status="verified Dec 7, 2026",
         duration_s=168.0, file=None,
         character="Continuous flute melody (~1.3–2.1 kHz) over a low drone bed.",
         placement={}, role="Alternate / kept aside — previous track, not in the final cut."),
]

STILLS = [
    # (file, scene, caption, role)
    ("s1-1.png", 1, "Night sky, wide", "Scene still"),
    ("s1-2.png", 1, "Golden light on the horizon", "Scene still"),
    ("s1-3.png", 1, "The Question — near-black starfield, one faint golden light", "Scene still — approved new, round 9"),
    ("s1-4.png", 1, "The Distant Battlefield — distant night battlefield, golden horizon", "Scene still — approved new, round 9"),
    ("s2-1.png", 2, "Battlefield armies", "Scene still"),
    ("s2-2.png", 2, "Krishna and Arjuna on the chariot", "Scene still — dialogue framing"),
    ("s2-3.png", 2, "The Vishwaroopa — Krishna multi-armed in golden light, Arjuna kneeling", "Scene still — approved, round 9"),
    ("s3-1.png", 3, "Palace wide, reverse angle", "Scene still"),
    ("s3-2.png", 3, "Krishna and Arjuna in the palace", "Scene still — dialogue framing"),
    ("s4-1.png", 4, "Forest hermitage clearing", "Scene still"),
    ("s4-2.png", 4, "Krishna and Uddhava, two-shot", "Scene still — dialogue framing"),
]

HERO_VIDEOS = [
    ("hero-1-opening.mp4", 1, "Opening — starfield push", "Hero video"),
    ("hero-2-battlefield.mp4", 2, "Battlefield — armies marching", "Hero video — removed from Part 1 round 8 (replaced by test clip); kept as reference"),
    ("hero-3-chariot.mp4", 2, "Chariot two-shot", "Hero video — replaced in Part 1 round 9 by the Vishwaroopa still; kept as reference"),
    ("hero-4-palace.mp4", 3, "Palace interior, moving", "Hero video"),
    ("hero-5-hermitage.mp4", 4, "Forest hermitage", "Hero video"),
]

# ---------------------------------------------------------------- helpers
def words(text):
    # Match the source's verified count: exclude punctuation-only tokens
    # (7 standalone em-dashes in the tightened script: 674 split-tokens - 7 = 667).
    import re as _re
    return sum(1 for t in text.split() if _re.search(r'[A-Za-z0-9\u0900-\u097F]', t))

def scene_word_count(scene):
    return sum(words(t) for _, t in scene["lines"])

def estimate_scene_seconds(scene):
    """Speech seconds at 140 wpm narration / 150 wpm dialogue."""
    total = 0.0
    for speaker, text in scene["lines"]:
        wpm = 140 if speaker == "narrator" else 150
        total += words(text) / wpm * 60
    return round(total, 2)

def derive_shots(scene):
    """S5-S7: one shot per line, durations from words, scaled to the scene window.
    Marked source_status 'planned' — no stills exist yet for these scenes."""
    window = scene["end_s"] - scene["start_s"]
    raw = []
    for speaker, text in scene["lines"]:
        wpm = 140 if speaker == "narrator" else 150
        raw.append(max(2.0, words(text) / wpm * 60))
    scale = window / sum(raw)
    shots, t = [], 0.0
    for i, ((speaker, text), dur) in enumerate(zip(scene["lines"], raw), 1):
        d = round(dur * scale, 2)
        shots.append(dict(
            shot=f"S{scene['order']}-{i:02d}", scene=scene["order"], number=i,
            start_s=round(t, 2), duration_s=d,
            type="dialogue" if speaker != "narrator" else "narration",
            speaker=speaker, text=text, source=None, source_status="planned",
            note="Derived from the screenplay line; still to be generated in Weeks 2–4."))
        t += d
    # fix rounding drift on the last shot
    if shots:
        drift = round(window - (shots[-1]["start_s"] + shots[-1]["duration_s"]), 2)
        shots[-1]["duration_s"] = round(shots[-1]["duration_s"] + drift, 2)
    return shots

def build():
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(os.path.join(OUT, "assets"), exist_ok=True)

    total_words = sum(scene_word_count(s) for s in SCENES)
    assert total_words == 667, f"screenplay word count drifted: {total_words} != 667"

    scenes_out, shots_out = [], []
    for s in SCENES:
        dur = s["end_s"] - s["start_s"]
        scenes_out.append(dict(
            order=s["order"], title=s["title"], start_s=s["start_s"], end_s=s["end_s"],
            duration_s=dur, location=s["location"], emotion=s["emotion"],
            visual=s["visual"], camera=s["camera"], music_sfx=s["music_sfx"],
            transition=s["transition"], on_screen=s["on_screen"],
            word_count=scene_word_count(s),
            estimated_speech_s=estimate_scene_seconds(s),
            review_state="pending",
            lines=[dict(speaker=sp, text=tx, kind="narration" if sp == "narrator" else "dialogue")
                   for sp, tx in s["lines"]]))
        if s["order"] in SHOTS_P1:
            for (num, start, d, typ, src, note) in SHOTS_P1[s["order"]]:
                shots_out.append(dict(
                    shot=f"S{s['order']}-{num:02d}", scene=s["order"], number=num,
                    start_s=start, duration_s=d, type=typ, source=src,
                    source_status="approved",
                    source_kind="video" if src.endswith(".mp4") else "still",
                    note=note))
        else:
            shots_out.extend(derive_shots(s))

    project = dict(
        id="demo-four-gitas", title="The Many Gitas",
        subtitle="One Krishna. Different moments. One eternal truth.",
        mode="B", genre="Spiritual storytelling / philosophical drama",
        tone="Serene, contemplative", runtime_target_s=300, audience="General",
        status="drafting", tier="free", cost_cap_usd=0,
        source="Mode B import — screenplay supplied by the user Dec 6, 2026; tightened 5:00 shooting script approved Dec 6, 23:17 EST (667 words, verified by script).",
        screenplay_word_count=total_words,
        reference_render="assembly/part1-final-en-golden.mp4 (EN) and part1-final-hi-v3-golden.mp4 (HI) — QA SHIP; the Studio's first assembly is compared against these known-good cuts.",
        scenes=scenes_out, shots=shots_out)

    # voice options: fill S5-S7 estimates
    voice_out = []
    for opt in VOICE_OPTIONS:
        en = dict(opt["narration_en_s"]); hi = dict(opt["narration_hi_s"])
        for s in SCENES:
            if s["order"] > 4:
                est = estimate_scene_seconds(s)
                en[s["order"]] = round(est * (sum(en.values()) / 134.76 if opt["key"] == "calm-narrator" else 1.0), 2) if opt["key"] == "calm-narrator" else round(est, 2)
                hi[s["order"]] = round(est * 1.08, 2)
        voice_out.append(dict(
            key=opt["key"], name=opt["name"], style=opt["style"],
            status=opt["status"], audio=opt["audio"], cast=opt["cast"],
            narration_en_s={str(k): v for k, v in en.items()},
            narration_hi_s={str(k): v for k, v in hi.items()},
            audio_files={str(n): f"assets/voices/final-en/narration-s{n}.mp3" for n in (1, 2, 3, 4)},
            audio_files_hi={str(n): f"assets/voices/final-hi/narration-s{n}.mp3" for n in (1, 2, 3, 4)}))

    def dump(name, data):
        p = os.path.join(OUT, name)
        with open(p, "w") as f:
            json.dump(data, f, indent=2, ensure_ascii=False)
        print(f"wrote {p}")

    dump("screenplay.json", project)
    dump("characters.json", dict(characters=CHARACTERS,
         style="Painterly anime / epic-illustration — detailed 2D painted look, golden-hour light, rich saturated colour, expressive faces, cinematic 16:9. Style reference: assets/style-reference-krishna-uddhava.jpg. NOT 3D.",
         continuity_rule="One approved design per character; face, skin tone, hair, crown, clothing and ornaments never change between scenes (except the Brahmin's staged transformation, which is the story)."))
    dump("voice-options.json", dict(options=voice_out,
         notes="Option 1 (Calm Narrator) is the shipped Kokoro cast with real audio and measured timings. Options 2–3 are mock alternates for Gate 3 review; real audio lands when Kokoro is wired in Weeks 4–6."))
    dump("music.json", dict(tracks=MUSIC,
         per_scene_reason={
            "1": "Low flute over a drone opens the mystery — the scene-starter carries S1–S3.",
            "2": "Scene-starter continues under the battlefield; grand score is restrained during dialogue.",
            "3": "Warm flute and strings for the palace friendship; scene-starter still present.",
            "4": "Build-up enters at 0.6 as the arc rises; scene-starter crossfades down.",
            "5": "Build-up at full gain carries the rising arc of loss.",
            "6": "Near-silence (gain 0.05) — the scripted silence before the Bhikshu's key lines.",
            "7": "Scene-starter returns at full gain for the peaceful resolution."}))
    dump("stills.json", dict(stills=[dict(file=f, scene=sc, caption=c, role=r) for f, sc, c, r in STILLS],
         hero_videos=[dict(file=f, scene=sc, caption=c, role=r) for f, sc, c, r in HERO_VIDEOS],
         note="11 approved stills + 5 hero videos. hero-2 and hero-3 were removed from the Part 1 cut by user direction but are kept as reference assets."))
    dump("manifest.json", dict(
        seed="demo-four-gitas", version=1, built="2026-12-08",
        project="The Many Gitas", screenplay_words=total_words,
        scenes=len(SCENES), shots=len(shots_out),
        shots_by_scene={str(n): len([s for s in shots_out if s["scene"] == n]) for n in range(1, 8)},
        stills=len(STILLS), hero_videos=len(HERO_VIDEOS),
        sources={
            "screenplay": "~/workspace/many-gitas/screenplay.md (FINAL SHOOTING SCRIPT — tightened 5:00)",
            "shots_s1_s4": "~/workspace/many-gitas/shot-list-part1.md (round 9)",
            "cast": "~/workspace/many-gitas/assets/voices/FINAL-CAST-SHEET.md (EN round 8, HI v3)",
            "music_licence": "~/workspace/many-gitas/MUSIC-LICENSE.md (licence CLOSED Dec 7, 2026)",
            "word_timings_en": "cue-tables-final-en-v2.json (copied as-is)",
            "word_timings_hi": "cue-tables-final-hi-v4.json (copied as-is)",
            "reference_renders": "assembly/part1-final-en-golden.mp4, part1-final-hi-v3-golden.mp4 (QA SHIP)"},
        gaps=["S5–S7 shots are derived from screenplay lines (source_status planned) — no stills exist yet; stills land in Weeks 2–4.",
              "Hero videos live in the seed as files; they move to Supabase Storage once the project exists.",
              "HI v2/v3 narration audio (final-hi-v2/v3) is referenced by the cast sheet; seed ships v1 per-scene audio (final-hi/) as the reference."]))

    # ---- copy reference files as-is
    for src, dst in [
        ("cue-tables-final-en-v2.json", "cue-timings-en.json"),
        ("cue-tables-final-hi-v4.json", "cue-timings-hi.json"),
    ]:
        shutil.copy(os.path.join(MG, src), os.path.join(OUT, dst))
        print(f"copied {src} -> {dst}")
    # ---- copy binary assets into seed/assets (stills + hero videos + narration mp3s)
    copied = []
    for f, _, _, _ in STILLS:
        shutil.copy(os.path.join(MG, "assets", "stills", f), os.path.join(OUT, "assets", f)); copied.append(f)
    for f, _, _, _ in HERO_VIDEOS:
        shutil.copy(os.path.join(MG, "assets", "videos", f), os.path.join(OUT, "assets", f)); copied.append(f)
    shutil.copy(os.path.join(MG, "assets", "videos", "test-clip-s2-2-draft.mp4"),
                os.path.join(OUT, "assets", "test-clip-s2-2-draft.mp4")); copied.append("test-clip-s2-2-draft.mp4")
    for lang in ("final-en", "final-hi"):
        for n in (1, 2, 3, 4):
            f = f"narration-s{n}.mp3"
            shutil.copy(os.path.join(MG, "assets", "voices", lang, f),
                        os.path.join(OUT, "assets", f"narration-{lang[-2:]}-s{n}.mp3")); copied.append(f"narration-{lang[-2:]}-s{n}.mp3")
    for f in ("track-scene-start-swear-on-thunder.mp3", "track-buildup-inspiring-krishna-light.mp3"):
        shutil.copy(os.path.join(MG, "assets", f), os.path.join(OUT, "assets", f)); copied.append(f)
    print(f"copied {len(copied)} binary assets")

    # ---- validation
    assert len(shots_out) == 33 + sum(len(derive_shots(s)) for s in SCENES if s["order"] > 4)
    for s in SCENES:
        ss = [x for x in shots_out if x["scene"] == s["order"]]
        tot = round(sum(x["duration_s"] for x in ss), 2)
        print(f"scene {s['order']}: {len(ss)} shots, {tot}s (window {s['end_s'] - s['start_s']}s), {scene_word_count(s)} words")
    print(f"TOTAL: {len(shots_out)} shots, {total_words} words — seed OK")

if __name__ == "__main__":
    build()
