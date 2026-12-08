"""Auth check.

Demo mode (DEMO_AUTH=true, the Weeks 1-2 default while no Supabase project
exists): any request carrying an Authorization header is the demo user; a
request with no header is rejected so callers still have to present a token.
This keeps the shape of authenticated calls without pretending to verify.

Supabase mode (DEMO_AUTH=false, SUPABASE_JWT_SECRET set): verifies the
Supabase Auth JWT (HS256, the legacy secret) and returns the `sub` as the
user id. When neither is configured, every protected route returns 503 with
a plain-language message — never an open door.
"""
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from .config import settings

_bearer = HTTPBearer(auto_error=False)

DEMO_USER = {"id": "demo-user", "email": "demo@story-to-screen.studio", "mode": "demo"}


def get_current_user(creds: HTTPAuthorizationCredentials | None = Depends(_bearer)):
    if settings.demo_auth:
        if creds is None or not creds.credentials:
            raise HTTPException(status_code=401, detail="Sign in first — send an Authorization Bearer token.")
        return DEMO_USER
    if not settings.supabase_jwt_secret:
        raise HTTPException(
            status_code=503,
            detail="Sign-in is not set up yet — the Supabase project still needs to be created.",
        )
    if creds is None or not creds.credentials:
        raise HTTPException(status_code=401, detail="Sign in first — send an Authorization Bearer token.")
    try:
        import jwt  # PyJWT — only needed in Supabase mode
    except ImportError as exc:  # pragma: no cover
        raise HTTPException(status_code=503, detail="Sign-in is not set up yet — server is missing its auth library.") from exc
    try:
        payload = jwt.decode(
            creds.credentials,
            settings.supabase_jwt_secret,
            algorithms=["HS256"],
            audience="authenticated",
        )
    except Exception as exc:
        raise HTTPException(status_code=401, detail="That sign-in has expired or is not valid. Sign in again.") from exc
    return {"id": payload.get("sub"), "email": payload.get("email"), "mode": "supabase"}
