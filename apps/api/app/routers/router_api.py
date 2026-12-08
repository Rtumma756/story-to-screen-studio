"""Model Router API — provider list + mock generation (plan §5)."""
from fastapi import APIRouter, Depends, HTTPException

from ..auth import get_current_user
from ..router import GenerationRequest, router as model_router

router = APIRouter(tags=["model-router"])


@router.get("/router/providers")
def list_providers(user: dict = Depends(get_current_user)):
    return {"providers": model_router.list_providers()}


@router.post("/router/generate")
def generate(payload: dict, user: dict = Depends(get_current_user)):
    kind = payload.get("kind", "")
    prompt = (payload.get("prompt") or "").strip()
    if kind not in ("image", "video", "voice", "music", "llm"):
        raise HTTPException(status_code=400, detail="Kind must be image, video, voice, music, or llm.")
    if not prompt:
        raise HTTPException(status_code=400, detail="Give the generation a prompt.")
    try:
        result = model_router.generate(GenerationRequest(
            kind=kind, prompt=prompt,
            shot_type=payload.get("shot_type", "narration"),
            reference_asset=payload.get("reference_asset"),
            project_id=payload.get("project_id"),
        ))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {
        "provider": result.provider, "kind": result.kind, "status": result.status,
        "asset_ref": result.asset_ref, "route": result.route,
        "note": result.note, "cost_usd": result.cost_usd,
    }
