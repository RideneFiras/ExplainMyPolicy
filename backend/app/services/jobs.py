"""The report pipeline: queued document -> Claude -> stored report.

Runs as a FastAPI background task. Credit policy per the build spec: a failed or
low-confidence extraction retries once for free, and if it still fails the credit
is refunded and the document is flagged for manual review.
"""

from __future__ import annotations

import logging

from ..config import settings
from . import documents as docs
from . import email as mailer
from . import storage
from . import verify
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

        # Arithmetic and internal-consistency checks before we trust the score.
        report, findings = verify.apply(result.report)
        if findings:
            log.info("document %s: %s", document_id, "; ".join(f.code for f in findings))
        confidence = report.confidence.score

        if not report.is_insurance_policy:
            await docs.mark_failed(
                document_id, "not_a_policy",
                "This file does not look like an insurance policy.",
            )
            await refund_credit(document_id, "not_a_policy")
            await _notify_failure(doc, "That file doesn't look like an insurance policy, so "
                                       "we couldn't build a report. Your credit is back.")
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

        await _deliver(doc, report)
        await _cleanup_file(doc)
        return

    # Both attempts exhausted.
    code, detail = last_error
    await docs.mark_failed(document_id, code, detail[:500], status="needs_review")
    await refund_credit(document_id, f"failed:{code}")
    await _notify_failure(doc, "We couldn't read this document reliably. Your credit has "
                               "been returned and someone is taking a look.")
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


async def _deliver(doc: dict, report) -> None:
    """Email the finished report if the buyer asked for it.

    Report links live in the browser only, so this is the sole way back in for
    anyone who clears their storage or switches device.
    """
    to = doc.get("deliver_to")
    if not to or not doc.get("deliver_consent"):
        return

    token = doc.get("deliver_token")
    if not token:
        log.warning("document %s opted in to email but has no delivery token", doc["id"])
        return

    lead = None
    detail = None
    flags = [f for f in report.risk_flags if f.severity == "red"] or report.risk_flags
    if flags:
        lead = flags[0].title
        detail = flags[0].source_section

    sent = await mailer.send_report_ready(
        to=to,
        document_id=doc["id"],
        access_token=token,
        policy_type=report.policy_type,
        headline=lead,
        detail=detail,
    )
    if sent:
        await docs.mark_delivered(doc["id"])


async def _notify_failure(doc: dict, message: str) -> None:
    to = doc.get("deliver_to")
    if to and doc.get("deliver_consent"):
        await mailer.send_extraction_failed(to=to, document_id=doc["id"], message=message)
