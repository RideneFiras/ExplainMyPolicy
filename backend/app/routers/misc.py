"""Health check and funnel event ingestion."""

from __future__ import annotations

from fastapi import APIRouter

from ..config import settings
from ..schemas.api import EventIn
from ..services import analytics, wallets

router = APIRouter(prefix="/api", tags=["misc"])


@router.get("/health")
async def health() -> dict:
    return {
        "ok": True,
        "environment": settings.environment,
        "extraction_model": settings.extraction_model,
        "qa_enabled": settings.qa_enabled,
    }


@router.post("/events", status_code=202)
async def record_event(body: EventIn) -> dict:
    wallet = await wallets.get_wallet_by_token(body.wallet_token) if body.wallet_token else None
    await analytics.track(
        body.name,
        wallet_id=(wallet or {}).get("id"),
        document_id=body.document_id,
        props=body.props,
    )
    return {"ok": True}
