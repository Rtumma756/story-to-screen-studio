"""Settings — everything from the environment, nothing secret in code.

SUPABASE_URL / SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY come from the
Supabase project dashboard once the project exists (see docs/SUPABASE-SETUP.md).
Until then the API runs in demo mode: DEMO_AUTH=true accepts any Bearer token
as the demo user. Demo mode must never be enabled in production.
"""
import os
from dataclasses import dataclass, field


def _origins() -> list[str]:
    raw = os.environ.get("CORS_ORIGINS", "http://localhost:3000")
    return [o.strip() for o in raw.split(",") if o.strip()]


@dataclass
class Settings:
    demo_auth: bool = os.environ.get("DEMO_AUTH", "true").lower() == "true"
    supabase_url: str = os.environ.get("SUPABASE_URL", "")
    supabase_anon_key: str = os.environ.get("SUPABASE_ANON_KEY", "")
    supabase_service_role_key: str = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
    supabase_jwt_secret: str = os.environ.get("SUPABASE_JWT_SECRET", "")
    database_url: str = os.environ.get("DATABASE_URL", "")
    cors_origins: list[str] = field(default_factory=_origins)


settings = Settings()
