"""Gates router — plan §5 (Weeks 2-4, Gates 1-2).

Built-in libraries (Character Bible, Scene/Location Library), per-project
characters with locked looks, shot-to-still linking, demo uploads, and gate
approval with server-side completeness verification. Gate 3 (voices and
music) is a Weeks 4-6 gate and cannot be approved here.
"""
from fastapi import APIRouter, Depends, HTTPException

from ..auth import get_current_user
from ..store import get_store

router = APIRouter(tags=["gates"])


def _project_or_404(project_id: str, user: dict):
    project = get_store().get_project(user["id"], project_id)
    if project is None:
        raise HTTPException(status_code=404, detail="That movie was not found.")
    return project


# -- libraries -------------------------------------------------------------

@router.get("/libraries/locations")
def list_locations(user: dict = Depends(get_current_user)):
    data = get_store().seed_locations()
    return {"locations": data["locations"], "stills": data["stills"]}


# -- characters ------------------------------------------------------------

@router.get("/projects/{project_id}/characters")
def list_characters(project_id: str, user: dict = Depends(get_current_user)):
    project = _project_or_404(project_id, user)
    return {"project_id": project_id, "characters": project.characters}


@router.post("/projects/{project_id}/characters", status_code=201)
def add_character(project_id: str, payload: dict, user: dict = Depends(get_current_user)):
    project = _project_or_404(project_id, user)
    try:
        char = project.add_character(payload or {})
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return char


@router.patch("/projects/{project_id}/characters/{key}")
def update_character(project_id: str, key: str, payload: dict,
                     user: dict = Depends(get_current_user)):
    project = _project_or_404(project_id, user)
    try:
        char = project.update_character(key, payload or {})
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return char


@router.post("/projects/{project_id}/characters/{key}:lock-look")
def lock_character_look(project_id: str, key: str, user: dict = Depends(get_current_user)):
    project = _project_or_404(project_id, user)
    try:
        char = project.lock_character_look(key)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return char


# -- stills + uploads ------------------------------------------------------

@router.post("/projects/{project_id}/shots/{shot_id}:link-still")
def link_shot_still(project_id: str, shot_id: str, payload: dict,
                    user: dict = Depends(get_current_user)):
    project = _project_or_404(project_id, user)
    still_id = (payload or {}).get("still_id") or ""
    if not still_id:
        raise HTTPException(status_code=400, detail="Pick a scene still to link this shot to.")
    try:
        shot = project.link_shot_still(shot_id, still_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {"project_id": project_id, "shot": shot, "gates": project.gate_status()}


@router.post("/projects/{project_id}/assets:upload", status_code=201)
def upload_asset(project_id: str, payload: dict, user: dict = Depends(get_current_user)):
    project = _project_or_404(project_id, user)
    try:
        asset = project.upload_asset(payload or {})
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    # Never echo the file bytes back in full — the id is what the client keeps.
    return {"id": asset["id"], "name": asset["name"], "kind": asset["kind"],
            "source": asset["source"], "rights": asset["rights"]}


# -- gates -----------------------------------------------------------------

@router.get("/projects/{project_id}/gates")
def gate_status(project_id: str, user: dict = Depends(get_current_user)):
    project = _project_or_404(project_id, user)
    return {"project_id": project_id, **project.gate_status()}


@router.post("/projects/{project_id}/gates/{gate}:approve")
def approve_gate(project_id: str, gate: int, user: dict = Depends(get_current_user)):
    project = _project_or_404(project_id, user)
    try:
        status = project.approve_gate(gate)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {"project_id": project_id, **status}
