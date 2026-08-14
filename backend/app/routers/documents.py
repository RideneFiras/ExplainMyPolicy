"""Upload a policy PDF, then start the report once a credit is available."""

from __future__ import annotations

import logging
import uuid

from fastapi import APIRouter, BackgroundTasks, File, Form, HTTPException, UploadFile, status

from ..config import settings
from ..schemas.api import DocumentStatusOut, StartOut, UploadOut
from ..security import new_token
from ..services import analytics, documents as docs, email as mailer, jobs, storage, wallets

log = logging.getLogger(__name__)
router = APIRouter(prefix="/api/documents", tags=["documents"])

_USER_MESSAGES = {
    "not_a_policy": "This file doesn't look like an insurance policy. Your credit wasn't used.",
    "file_too_large": "That file is larger than we can process.",
    "truncated": "This policy was too long to summarise in one pass. We've flagged it for review "
                 "and refunded your credit.",
    "refused": "We couldn't process this document. Your credit has been refunded.",
    "low_confidence": "We couldn't read this document reliably, so we've refunded your credit "
                      "and flagged it for a human to look at.",
}


def _user_message(code: str | None) -> str | None:
    if not code:
        return None
    return _USER_MESSAGES.get(
        code,
        "Something went wrong generating this report. Your credit has been refunded.",
    )


@router.post("", response_model=UploadOut, status_code=status.HTTP_201_CREATED)
async def upload_document(
    file: UploadFile = File(...),
    wallet_token: str | None = Form(default=None),
    policy_type_hint: str | None = Form(default=None),
    retain_file: bool = Form(default=False),
    deliver_to: str | None = Form(default=None),
) -> UploadOut:
    if file.content_type not in ("application/pdf", "application/x-pdf", "application/octet-stream"):
        raise HTTPException(status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, "Please upload a PDF.")

    data = await file.read()
    if len(data) > settings.max_upload_bytes:
        raise HTTPException(
            status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            f"PDFs must be under {settings.max_upload_bytes // (1024 * 1024)}MB.",
        )

    deliver_to = (deliver_to or "").strip() or None
    if deliver_to and not mailer.looks_like_email(deliver_to):
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            "That email address doesn't look right. Check it, or leave it blank.",
        )

    try:
        page_count = storage.inspect_pdf(data)
    except storage.InvalidPdf as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(exc)) from exc

    wallet, token = await wallets.ensure_wallet(wallet_token)

    access_token = new_token()
    path = f"{wallet['id']}/{uuid.uuid4()}.pdf"
    await storage.upload(path, data)

    doc = await docs.create(
        filename=file.filename or "policy.pdf",
        storage_path=path,
        size_bytes=len(data),
        page_count=page_count,
        access_token=access_token,
        wallet_id=wallet["id"],
        policy_type_hint=policy_type_hint,
        retain_file=retain_file,
        deliver_to=deliver_to,
    )

    await analytics.track("upload_completed", wallet_id=wallet["id"], document_id=doc["id"],
                          props={"pages": page_count})

    return UploadOut(
        document_id=doc["id"],
        access_token=access_token,
        wallet_token=token,
        credits=wallet["credits"],
        page_count=page_count,
        filename=doc["filename"],
        status=doc["status"],
    )


@router.post("/{document_id}/start", response_model=StartOut)
async def start_report(
    document_id: str,
    background: BackgroundTasks,
    token: str,
    wallet_token: str,
) -> StartOut:
    """Spend one credit from an existing balance and queue the extraction.

    Used when the wallet already has credits — no Stripe round trip needed.
    """
    doc = await docs.get_authorized(document_id, token)
    if not doc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Report not found.")

    wallet = await wallets.get_wallet_by_token(wallet_token)
    if not wallet:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Unknown wallet.")

    if doc["credit_charged"] or doc["status"] != "awaiting_payment":
        return StartOut(document_id=document_id, status=doc["status"], credits_remaining=wallet["credits"])

    if wallet["credits"] < 1:
        raise HTTPException(status.HTTP_402_PAYMENT_REQUIRED, "No credits left.")

    if not await wallets.spend_credit(wallet["id"], document_id):
        raise HTTPException(status.HTTP_409_CONFLICT, "Could not reserve a credit. Try again.")

    background.add_task(jobs.run_extraction, document_id)
    refreshed = await wallets.get_wallet(wallet["id"])
    return StartOut(
        document_id=document_id,
        status="queued",
        credits_remaining=(refreshed or {}).get("credits", 0),
    )


@router.get("/{document_id}", response_model=DocumentStatusOut)
async def document_status(document_id: str, token: str) -> DocumentStatusOut:
    doc = await docs.get_authorized(document_id, token)
    if not doc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Report not found.")

    report_ready = doc["status"] in ("complete", "needs_review") and bool(
        await docs.get_report(document_id)
    )

    return DocumentStatusOut(
        document_id=doc["id"],
        status=doc["status"],
        filename=doc["filename"],
        page_count=doc.get("page_count"),
        attempts=doc.get("attempts", 0),
        error_code=doc.get("error_code"),
        error_message=_user_message(doc.get("error_code")),
        report_ready=report_ready,
    )
