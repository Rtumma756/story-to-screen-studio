"""SQLAlchemy models — plan §4 data model.

Mirrors infra/supabase/migrations/001_init.sql (the Postgres source of
truth). Versions are append-only: an edit creates a new version, never
overwrites the old one. Row-level security lives in the migration, not here.
Not wired to a session in Weeks 1-2 — the in-memory store (store.py) is the
runtime persistence until the Supabase project exists.
"""
from sqlalchemy import (
    JSON, Boolean, Column, DateTime, Enum, Float, ForeignKey, Integer,
    String, Text, func,
)
from sqlalchemy.dialects.postgresql import UUID, VECTOR
from sqlalchemy.orm import declarative_base, relationship

Base = declarative_base()

ProjectStatus = Enum("drafting", "gates", "rendering", "ready", name="project_status")
ReviewState = Enum("pending", "accepted", "edited", "regenerated", name="review_state")
JobStatus = Enum("queued", "drawing", "voicing", "assembling", "done", "failed",
                 "qc-flagged", name="job_status")


class Project(Base):
    __tablename__ = "projects"
    id = Column(UUID(as_uuid=True), primary_key=True)
    owner = Column(UUID(as_uuid=True), nullable=False, index=True)
    title = Column(String(300), nullable=False)
    mode = Column(String(1), nullable=False)  # A | B
    genre = Column(String(120), default="")
    tone = Column(String(120), default="")
    runtime_target_s = Column(Integer, default=300)
    audience = Column(String(120), default="")
    status = Column(ProjectStatus, default="drafting", nullable=False)
    tier = Column(String(20), default="free")  # free | budget | balanced | premium (flags only)
    cost_cap_usd = Column(Float, default=0.0)
    cost_estimate_usd = Column(Float, default=0.0)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    screenplays = relationship("Screenplay", back_populates="project")


class Screenplay(Base):
    __tablename__ = "screenplays"
    id = Column(UUID(as_uuid=True), primary_key=True)
    project_id = Column(UUID(as_uuid=True), ForeignKey("projects.id"), nullable=False)
    version = Column(Integer, nullable=False, default=1)
    full_text = Column(Text, nullable=False)
    source = Column(String(20), nullable=False)  # generated | uploaded
    genre_pass_notes = Column(Text, default="")
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    project = relationship("Project", back_populates="screenplays")


class Scene(Base):
    __tablename__ = "scenes"
    id = Column(UUID(as_uuid=True), primary_key=True)
    project_id = Column(UUID(as_uuid=True), ForeignKey("projects.id"), nullable=False)
    screenplay_version = Column(Integer, nullable=False, default=1)
    order = Column(Integer, nullable=False)
    title = Column(String(300), nullable=False)
    summary = Column(Text, default="")
    mood = Column(String(120), default="")
    music_choice = Column(JSON, default=dict)  # {track, alternates[2], reason}
    review_state = Column(ReviewState, default="pending", nullable=False)


class Shot(Base):
    __tablename__ = "shots"
    id = Column(UUID(as_uuid=True), primary_key=True)
    scene_id = Column(UUID(as_uuid=True), ForeignKey("scenes.id"), nullable=False)
    shot_number = Column(Integer, nullable=False)
    duration_s = Column(Float, nullable=False)
    visual_description = Column(Text, default="")
    dialogue = Column(Text, default="")
    speaker = Column(String(120), default="narrator")
    camera = Column(String(300), default="")
    mood = Column(String(120), default="")
    scene_still_id = Column(UUID(as_uuid=True), ForeignKey("scene_stills.id"))
    character_refs = Column(JSON, default=list)
    render_state = Column(String(40), default="not-started")


class Character(Base):
    __tablename__ = "characters"
    id = Column(UUID(as_uuid=True), primary_key=True)
    project_id = Column(UUID(as_uuid=True), ForeignKey("projects.id"), nullable=False)
    name = Column(String(120), nullable=False)
    look = Column(Text, default="")
    costume = Column(Text, default="")
    personality = Column(Text, default="")
    voice_style = Column(Text, default="")
    locked_reference_asset_id = Column(UUID(as_uuid=True), ForeignKey("assets.id"))
    voice_casting = Column(JSON, default=dict)


class SceneStill(Base):
    __tablename__ = "scene_stills"
    id = Column(UUID(as_uuid=True), primary_key=True)
    project_id = Column(UUID(as_uuid=True), ForeignKey("projects.id"))
    name = Column(String(200), nullable=False)
    asset_id = Column(UUID(as_uuid=True), ForeignKey("assets.id"))
    source = Column(String(20), default="library")  # library | generated | upload
    rights = Column(JSON, default=dict)


class VoiceLine(Base):
    __tablename__ = "voice_lines"
    id = Column(UUID(as_uuid=True), primary_key=True)
    project_id = Column(UUID(as_uuid=True), ForeignKey("projects.id"), nullable=False)
    option_key = Column(String(60), nullable=False)  # calm-narrator | dramatic | intimate
    scene_order = Column(Integer, nullable=False)
    text = Column(Text, nullable=False)
    start_s = Column(Float, default=0.0)
    end_s = Column(Float, default=0.0)
    voice = Column(String(60), default="")
    pace = Column(Float, default=1.0)
    pitch = Column(Float, default=1.0)
    emotion = Column(String(60), default="")
    audio_asset_id = Column(UUID(as_uuid=True), ForeignKey("assets.id"))
    volume = Column(Float, default=1.0)
    muted = Column(Boolean, default=False)
    solo = Column(Boolean, default=False)


class MusicChoice(Base):
    __tablename__ = "music_choices"
    id = Column(UUID(as_uuid=True), primary_key=True)
    project_id = Column(UUID(as_uuid=True), ForeignKey("projects.id"), nullable=False)
    scene_order = Column(Integer, nullable=False)
    track_id = Column(String(120), nullable=False)
    alternates = Column(JSON, default=list)
    mood = Column(String(120), default="")
    tempo = Column(Integer)
    instruments = Column(JSON, default=list)
    reason = Column(Text, default="")
    ducking = Column(JSON, default=dict)
    rights = Column(JSON, default=dict)


class Asset(Base):
    __tablename__ = "assets"
    id = Column(UUID(as_uuid=True), primary_key=True)
    project_id = Column(UUID(as_uuid=True), ForeignKey("projects.id"))
    kind = Column(String(20), nullable=False)  # still | video | voice | music | sfx | export
    storage_url = Column(Text, nullable=False)
    sha256 = Column(String(64), default="")
    source_provider = Column(String(60), default="")
    rights = Column(JSON, default=dict)
    created_by_job_id = Column(UUID(as_uuid=True), ForeignKey("jobs.id"))


class Job(Base):
    __tablename__ = "jobs"
    id = Column(UUID(as_uuid=True), primary_key=True)
    project_id = Column(UUID(as_uuid=True), ForeignKey("projects.id"), nullable=False)
    shot_id = Column(UUID(as_uuid=True), ForeignKey("shots.id"))
    kind = Column(String(40), nullable=False)
    provider = Column(String(60), default="mock")
    status = Column(JobStatus, default="queued", nullable=False)
    progress = Column(Float, default=0.0)
    eta_s = Column(Integer)
    retries = Column(Integer, default=0)
    cost_usd = Column(Float, default=0.0)


class Version(Base):
    __tablename__ = "versions"
    id = Column(UUID(as_uuid=True), primary_key=True)
    project_id = Column(UUID(as_uuid=True), ForeignKey("projects.id"), nullable=False)
    kind = Column(String(40), nullable=False)  # edit | prompt-bar
    actions = Column(JSON, nullable=False)  # structured edit actions
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class MemoryEntry(Base):
    __tablename__ = "memory_entries"
    id = Column(UUID(as_uuid=True), primary_key=True)
    user_id = Column(UUID(as_uuid=True), nullable=False, index=True)
    text = Column(Text, nullable=False)
    embedding = Column(VECTOR(1536))
    enabled = Column(Boolean, default=True)
    times_applied = Column(Integer, default=0)
    last_applied_project_id = Column(UUID(as_uuid=True), ForeignKey("projects.id"))


class Export(Base):
    __tablename__ = "exports"
    id = Column(UUID(as_uuid=True), primary_key=True)
    project_id = Column(UUID(as_uuid=True), ForeignKey("projects.id"), nullable=False)
    kind = Column(String(40), nullable=False)  # mp4 | stems | srt | docx | pdf | asset-pack | project-file
    asset_id = Column(UUID(as_uuid=True), ForeignKey("assets.id"))
    status = Column(String(20), default="queued")
    expires_at = Column(DateTime(timezone=True))
