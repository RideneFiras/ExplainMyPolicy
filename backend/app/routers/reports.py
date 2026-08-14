"""Read a finished report."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, status

from ..config import settings
from ..schemas.api import EmailReportIn, EmailReportOut, ReportOut
from ..services import analytics, documents as docs, email as mailer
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


@router.post("/{document_id}/email", response_model=EmailReportOut)
async def email_report(document_id: str, token: str, body: EmailReportIn) -> EmailReportOut:
    """Send this report to an address.

    Report links live only in the browser, so this is the recovery path for a
    cleared cache or a different device. Anyone holding the link can send it —
    which is the same authority the link already grants.
    """
    doc = await docs.get_authorized(document_id, token)
    if not doc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Report not found.")

    address = body.email.strip()
    if not mailer.looks_like_email(address):
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_ENTITY, "That email address doesn't look right."
        )

    report = await docs.get_report(document_id)
    if not report:
        raise HTTPException(status.HTTP_409_CONFLICT, "This report isn't ready yet.")

    data = report["data"]
    flags = [f for f in data.get("risk_flags", []) if f.get("severity") == "red"]
    flags = flags or data.get("risk_flags", [])
    headline = flags[0]["title"] if flags else None
    detail = flags[0].get("source_section") if flags else None

    # Remember the address so a later re-run reaches the same person.
    await docs.set_delivery(document_id, email=address, access_token=token)

    sent = await mailer.send_report_ready(
        to=address,
        document_id=document_id,
        access_token=token,
        policy_type=data.get("policy_type", "insurance"),
        headline=headline,
        detail=detail,
        resend=bool(doc.get("delivered_at")),
    )

    if not sent:
        raise HTTPException(
            status.HTTP_502_BAD_GATEWAY,
            "We couldn't send that email. Try again in a moment.",
        )

    await docs.mark_delivered(document_id)
    return EmailReportOut(sent=True, message=f"Sent to {address}.")
