"""Read a finished report."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, status

from ..config import settings
from ..schemas.api import ReportOut
from ..services import analytics, documents as docs
from ..services.supabase_client import db

router = APIRouter(prefix="/api/reports", tags=["reports"])

DISCLAIMER = (
    "This report is an automated, plain-English summary of the document you "
    "uploaded. It is informational only — it is not insurance advice, legal "
    "advice, or a coverage determination, and it does not create any "
    "relationship with an insurer or broker. AI systems make mistakes; always "
    "check anything that matters against your actual policy documents and "
    "confirm with your insurer or a licensed adviser before acting."
)


@router.get("/{document_id}", response_model=ReportOut)
async def get_report(document_id: str, token: str) -> ReportOut:
    doc = await docs.get_authorized(document_id, token)
    if not doc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Report not found.")

    report = await docs.get_report(document_id)
    if not report:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            f"This report isn't ready yet (status: {doc['status']}).",
        )

    client = await db()
    used = await client.table("qa_messages").select("id", count="exact").eq(
        "document_id", document_id
    ).eq("role", "user").execute()

    await analytics.track("report_viewed", wallet_id=doc.get("wallet_id"), document_id=document_id)

    return ReportOut(
        document_id=document_id,
        status=doc["status"],
        confidence=float(report["confidence"]),
        model=report["model"],
        generated_at=report["created_at"],
        filename=doc["filename"],
        report=report["data"],
        qa_messages_used=used.count or 0,
        qa_messages_allowed=settings.free_qa_messages,
        disclaimer=DISCLAIMER,
    )
