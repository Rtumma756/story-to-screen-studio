"""Story-to-Screen Studio API — FastAPI service.

Weeks 1-2 scope: projects CRUD, auth check, health route, mock Model Router.
Persistence: in-memory store (store.py) until the Supabase project exists;
the data model in models.py + infra migrations (supabase/migrations/) is the
database source of truth. All business logic lives in stdlib-only modules so
the regression suite runs without third-party installs; main.py / routers are
a thin FastAPI layer over it.
"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .routers import gates as gates_router
from .routers import projects as projects_router
from .routers import router_api as router_router
from .routers import writing as writing_router
from .store import get_store

app = FastAPI(
    title="Story-to-Screen Studio API",
    version="0.2.0",
    description="Production + post-production studio for animated shorts. Weeks 2-4: writing + Gates 1-2.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    """Liveness + dependency state. Never leaks secrets."""
    store = get_store()
    return {
        "status": "ok",
        "version": "0.2.0",
        "demo_auth": settings.demo_auth,
        "supabase_configured": bool(settings.supabase_url),
        "projects": store.count_projects(),
        "seed_loaded": store.seed_loaded,
    }


app.include_router(projects_router.router, prefix="/api/v1")
app.include_router(router_router.router, prefix="/api/v1")
app.include_router(writing_router.router, prefix="/api/v1")
app.include_router(gates_router.router, prefix="/api/v1")
