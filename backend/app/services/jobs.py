"""The report pipeline: queued document -> Claude -> stored report.

Runs as a FastAPI background task. Credit policy per the build spec: a failed or
low-confidence extraction retries once for free, and if it still fails the credit
is refunded and the document is flagged for manual review.
"""

from __future__ import annotations

import logging

from ..config import settings
from . import documents as docs
from . import storage
from .extraction import ExtractionError, extract_policy
from .supabase_client import db
from .wallets import refund_credit

log = logging.getLogger(__name__)

MAX_ATTEMPTS = 2


async def _log_run(document_id: str, attempt: int, *, model: str, success: bool,
                   counts: dict | None = None, cost: float = 0.0,
                   duration_ms: int | None = None, error_code: str | None = None) -> None:
    client = await db()
    counts = counts or {}
    await client.table("extraction_runs").insert({
        "document_id": document_id,
        "attempt": attempt,
        "model": model,
        "input_tokens": counts.get("input_tokens", 0),
        "output_tokens": counts.get("output_tokens", 0),
        "cache_read_input_tokens": counts.get("cache_read_input_tokens", 0),
        "cache_creation_input_tokens": counts.get("cache_creation_input_tokens", 0),
        "cost_usd": cost,
        "duration_ms": duration_ms,
        "success": success,
        "error_code": error_code,
    }).execute()


async def run_extraction(document_id: str) -> None:
    """Process one queued document. Never raises — every failure path lands the
    document in a terminal state with the credit resolved."""
    doc = await docs.get(document_id)
    if not doc:
        log.error("run_extraction: document %s not found", document_id)
        return
    if doc["status"] not in ("queued", "processing"):
        log.info("run_extraction: document %s is %s, skipping", document_id, doc["status"])
        return
    if not doc.get("storage_path"):
        await docs.mark_failed(document_id, "file_missing", "The uploaded file is no longer available.")
        await refund_credit(document_id, "file_missing")
        return

    await docs.set_status(document_id, "processing")

    try:
        pdf_bytes = await storage.download(doc["storage_path"])
    except Exception as exc:  # noqa: BLE001
        log.exception("download failed for %s", document_id)
        await docs.mark_failed(document_id, "download_failed", str(exc)[:500])
        await refund_credit(document_id, "download_failed")
        return

    last_error = ("unknown", "")
    for attempt in range(1, MAX_ATTEMPTS + 1):
        await docs.set_attempts(document_id, attempt)
        try:
            result = await extract_policy(pdf_bytes, doc.get("policy_type_hint"))
        except ExtractionError as exc:
            last_error = (exc.code, exc.detail)
            await _log_run(document_id, attempt, model=settings.extraction_model,
                           success=False, error_code=exc.code)
            log.warning("extraction attempt %s failed for %s: %s", attempt, document_id, exc.code)
            continue

        await _log_run(document_id, attempt, model=result.model, success=True,
                       counts=result.token_counts, cost=result.cost_usd,
                       duration_ms=result.duration_ms)

        report = result.report
        confidence = report.confidence.score

        if not report.is_insurance_policy:
            await docs.mark_failed(
                document_id, "not_a_policy",
                "This file does not look like an insurance policy.",
            )
            await refund_credit(document_id, "not_a_policy")
            await _cleanup_file(doc)
            return

        if confidence < settings.min_confidence and attempt < MAX_ATTEMPTS:
            last_error = ("low_confidence", f"score={confidence:.2f}")
            log.warning("low confidence %.2f on attempt %s for %s", confidence, attempt, document_id)
            continue

        await docs.save_report(
            document_id,
            data=report.model_dump(mode="json"),
            confidence=confidence,
            model=result.model,
        )

        if confidence < settings.min_confidence:
            # Report is stored and viewable, but it isn't good enough to charge for.
            await refund_credit(document_id, f"low_confidence:{confidence:.2f}")
            await docs.set_status(document_id, "needs_review")
        else:
            await docs.set_status(document_id, "complete")

        await _cleanup_file(doc)
        return

    # Both attempts exhausted.
    code, detail = last_error
    await docs.mark_failed(document_id, code, detail[:500], status="needs_review")
    await refund_credit(document_id, f"failed:{code}")
    await _cleanup_file(doc)


async def _cleanup_file(doc: dict) -> None:
    """Delete the source PDF unless the user opted in to retention."""
    if doc.get("retain_file"):
        return
    path = doc.get("storage_path")
    if not path:
        return
    await storage.delete(path)
    await docs.mark_file_deleted(doc["id"])
