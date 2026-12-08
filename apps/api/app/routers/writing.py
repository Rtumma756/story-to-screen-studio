"""Writing router — plan §5 (Weeks 2-4).

Mode A mock generation, Mode B import, and scene review (accept / edit /
regenerate). Nothing advances until every scene is accepted — the review
summary is the server-side check, and gate approval re-checks it.
"""
from fastapi import APIRouter, Depends, HTTPException

from ..auth import get_current_user
from ..store import get_store

router = APIRouter(tags=["writing"])


def _project_or_404(project_id: str, user: dict):
    project = get_store().get_project(user["id"], project_id)
    if project is None:
        raise HTTPException(status_code=404, detail="That movie was not found.")
    return project


@router.post("/projects/{project_id}/screenplay:generate")
def generate_screenplay(project_id: str, payload: dict, user: dict = Depends(get_current_user)):
    project = _project_or_404(project_id, user)
    try:
        sp = project.generate_screenplay(payload or {})
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {"project_id": project_id, "status": "ready", "screenplay": sp}


@router.post("/projects/{project_id}/screenplay:import")
def import_screenplay(project_id: str, payload: dict, user: dict = Depends(get_current_user)):
    project = _project_or_404(project_id, user)
    text = (payload or {}).get("text") or ""
    try:
        sp = project.import_screenplay(text, payload or {})
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {"project_id": project_id, "status": "ready", "screenplay": sp}


@router.get("/projects/{project_id}/review")
def review_summary(project_id: str, user: dict = Depends(get_current_user)):
    project = _project_or_404(project_id, user)
    try:
        return {"project_id": project_id, **project.review_summary()}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/projects/{project_id}/scenes/{order}:accept")
def accept_scene(project_id: str, order: int, user: dict = Depends(get_current_user)):
    project = _project_or_404(project_id, user)
    try:
        scene = project.accept_scene(order)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {"project_id": project_id, "scene": scene, "review": project.review_summary()}


@router.patch("/projects/{project_id}/scenes/{order}")
def edit_scene(project_id: str, order: int, payload: dict, user: dict = Depends(get_current_user)):
    project = _project_or_404(project_id, user)
    try:
        scene = project.edit_scene(order, payload or {})
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {"project_id": project_id, "scene": scene, "review": project.review_summary()}


@router.post("/projects/{project_id}/scenes/{order}:regenerate")
def regenerate_scene(project_id: str, order: int, payload: dict | None = None,
                     user: dict = Depends(get_current_user)):
    project = _project_or_404(project_id, user)
    try:
        scene = project.regenerate_scene(order, payload or {})
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {"project_id": project_id, "scene": scene, "review": project.review_summary()}
