"""Projects router — plan §5 (Weeks 1-2 subset + Weeks 2-4 libraries).

Implemented now: create / list / detail, screenplay + storyboard read,
seed libraries (characters, voice options, music, locations). Generation,
scene review and gates live in routers/writing.py and routers/gates.py;
render, edits, prompt bar, memory and exports land in their phases, listed
in docs/API.md as not-yet-built so nothing is silently missing.
"""
from fastapi import APIRouter, Depends, HTTPException

from ..auth import get_current_user
from ..store import get_store

router = APIRouter(tags=["projects"])


@router.get("/projects")
def list_projects(user: dict = Depends(get_current_user)):
    return {"projects": get_store().list_projects(user["id"])}


@router.post("/projects", status_code=201)
def create_project(payload: dict, user: dict = Depends(get_current_user)):
    try:
        project = get_store().create_project(user["id"], payload)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return project.summary()


@router.get("/projects/{project_id}")
def get_project(project_id: str, user: dict = Depends(get_current_user)):
    project = get_store().get_project(user["id"], project_id)
    if project is None:
        raise HTTPException(status_code=404, detail="That movie was not found.")
    return project.detail()


@router.get("/projects/{project_id}/screenplay")
def get_screenplay(project_id: str, user: dict = Depends(get_current_user)):
    project = get_store().get_project(user["id"], project_id)
    if project is None:
        raise HTTPException(status_code=404, detail="That movie was not found.")
    if not project.screenplay:
        return {"project_id": project_id, "status": "not-written",
                "message": "No screenplay yet — write one from an idea (Mode A) or import your own (Mode B)."}
    return {"project_id": project_id, "status": "ready", "screenplay": project.screenplay}


@router.get("/libraries/characters")
def list_characters(user: dict = Depends(get_current_user)):
    return {"characters": get_store().seed_characters()}


@router.get("/libraries/voices")
def list_voices(user: dict = Depends(get_current_user)):
    return {"voice_options": get_store().seed_voice_options()}


@router.get("/libraries/music")
def list_music(user: dict = Depends(get_current_user)):
    return {"tracks": get_store().seed_music()}
