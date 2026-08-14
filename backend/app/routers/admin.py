"""Admin dashboard API. Guarded by a static X-Admin-Token header.

Covers what's needed to run this as a business rather than just ship it:
users/transactions, real cost per report, the flagged-extraction queue, and
funnel metrics.
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status

from ..config import settings
from ..security import require_admin
from ..services import jobs, wallets
from ..services.pricing import estimate_stripe_fee_cents
from ..services.supabase_client import db

router = APIRouter(prefix="/api/admin", tags=["admin"], dependencies=[Depends(require_admin)])


def _since(days: int) -> str:
    return (datetime.now(timezone.utc) - timedelta(days=days)).isoformat()


@router.get("/metrics")
async def metrics(days: int = 30) -> dict:
    sb = await db()
    since = _since(days)

    runs = (
        await sb.table("extraction_runs")
        .select("cost_usd, success, created_at, input_tokens, output_tokens")
        .gte("created_at", since)
        .execute()
    ).data or []

    purchases = (
        await sb.table("purchases")
        .select("amount_cents, currency, stripe_fee_cents, credits_granted, created_at, status")
        .eq("status", "paid")
        .gte("created_at", since)
        .execute()
    ).data or []

    reports = (
        await sb.table("reports").select("id, created_at").gte("created_at", since).execute()
    ).data or []

    events = (
        await sb.table("events").select("name, created_at").gte("created_at", since).execute()
    ).data or []

    api_cost = sum(float(r["cost_usd"] or 0) for r in runs)
    gross_cents = sum(p["amount_cents"] or 0 for p in purchases)
    fee_cents = sum(
        p["stripe_fee_cents"]
        if p.get("stripe_fee_cents") is not None
        else estimate_stripe_fee_cents(p["amount_cents"] or 0, p.get("currency") or "usd")
        for p in purchases
    )

    counts: dict[str, int] = {}
    for e in events:
        counts[e["name"]] = counts.get(e["name"], 0) + 1

    landing = counts.get("landing_view", 0)
    purchased = counts.get("purchase_completed", 0)

    def per_day(rows: list[dict]) -> dict[str, int]:
        out: dict[str, int] = {}
        for row in rows:
            day = str(row["created_at"])[:10]
            out[day] = out.get(day, 0) + 1
        return dict(sorted(out.items()))

    flagged = (
        await sb.table("documents")
        .select("id", count="exact")
        .eq("status", "needs_review")
        .execute()
    )

    return {
        "window_days": days,
        "reports_generated": len(reports),
        "reports_per_day": per_day(reports),
        "purchases": len(purchases),
        "purchases_per_day": per_day(purchases),
        "credits_sold": sum(p["credits_granted"] or 0 for p in purchases),
        "revenue_gross_cents": gross_cents,
        "stripe_fees_cents": fee_cents,
        "revenue_net_cents": gross_cents - fee_cents,
        "api_cost_usd": round(api_cost, 4),
        "avg_cost_per_report_usd": round(api_cost / len(reports), 4) if reports else 0.0,
        "gross_margin_cents": round(gross_cents - fee_cents - api_cost * 100),
        "extraction_success_rate": (
            round(sum(1 for r in runs if r["success"]) / len(runs), 3) if runs else None
        ),
        "flagged_for_review": flagged.count or 0,
        "funnel": counts,
        "landing_to_purchase_rate": round(purchased / landing, 4) if landing else None,
    }


@router.get("/documents")
async def list_documents(status_filter: str | None = None, limit: int = 50) -> dict:
    sb = await db()
    q = sb.table("documents").select(
        "id, filename, status, page_count, attempts, error_code, error_detail, "
        "credit_charged, wallet_id, created_at"
    ).order("created_at", desc=True).limit(min(limit, 200))
    if status_filter:
        q = q.eq("status", status_filter)
    return {"documents": (await q.execute()).data or []}


@router.get("/documents/{document_id}")
async def document_detail(document_id: str) -> dict:
    sb = await db()
    doc = (await sb.table("documents").select("*").eq("id", document_id).execute()).data
    if not doc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not found.")
    runs = (
        await sb.table("extraction_runs").select("*").eq("document_id", document_id)
        .order("created_at").execute()
    ).data or []
    report = (
        await sb.table("reports").select("confidence, model, created_at")
        .eq("document_id", document_id).execute()
    ).data
    return {"document": doc[0], "runs": runs, "report": report[0] if report else None}


@router.post("/documents/{document_id}/reprocess")
async def reprocess(document_id: str, background: BackgroundTasks) -> dict:
    """Re-run a flagged extraction without charging the user again."""
    sb = await db()
    doc = (await sb.table("documents").select("*").eq("id", document_id).execute()).data
    if not doc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not found.")
    if not doc[0].get("storage_path"):
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "The source PDF was deleted after processing, so it can't be re-run.",
        )
    await sb.table("documents").update(
        {"status": "queued", "attempts": 0, "error_code": None, "error_detail": None}
    ).eq("id", document_id).execute()
    background.add_task(jobs.run_extraction, document_id)
    return {"ok": True, "document_id": document_id}


@router.post("/documents/{document_id}/refund")
async def refund(document_id: str, note: str = "admin refund") -> dict:
    ok = await wallets.refund_credit(document_id, note)
    if not ok:
        raise HTTPException(status.HTTP_409_CONFLICT, "No charged credit to refund.")
    return {"ok": True}


@router.get("/wallets")
async def list_wallets(limit: int = 50) -> dict:
    sb = await db()
    rows = (
        await sb.table("wallets")
        .select("id, email, credits, created_at")
        .order("created_at", desc=True)
        .limit(min(limit, 200))
        .execute()
    ).data or []
    return {"wallets": rows}


@router.get("/wallets/{wallet_id}")
async def wallet_detail(wallet_id: str) -> dict:
    sb = await db()
    wallet = (await sb.table("wallets").select("*").eq("id", wallet_id).execute()).data
    if not wallet:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not found.")
    purchases = (
        await sb.table("purchases").select("*").eq("wallet_id", wallet_id)
        .order("created_at", desc=True).execute()
    ).data or []
    ledger = (
        await sb.table("credit_ledger").select("*").eq("wallet_id", wallet_id)
        .order("created_at", desc=True).limit(100).execute()
    ).data or []
    return {"wallet": wallet[0], "purchases": purchases, "ledger": ledger}


@router.post("/wallets/{wallet_id}/grant")
async def grant_credits(wallet_id: str, credits: int, note: str = "admin grant") -> dict:
    if credits == 0:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "credits must be non-zero.")
    sb = await db()
    wallet = (await sb.table("wallets").select("credits").eq("id", wallet_id).execute()).data
    if not wallet:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not found.")
    new_balance = max(0, wallet[0]["credits"] + credits)
    await sb.table("wallets").update({"credits": new_balance}).eq("id", wallet_id).execute()
    await sb.table("credit_ledger").insert({
        "wallet_id": wallet_id,
        "delta": credits,
        "reason": "admin_grant" if credits > 0 else "admin_revoke",
        "note": note,
    }).execute()
    return {"ok": True, "credits": new_balance}


@router.get("/config")
async def admin_config() -> dict:
    """What the running instance is actually configured with — useful when
    pricing or the model changes and you need to confirm what shipped."""
    return {
        "environment": settings.environment,
        "extraction_model": settings.extraction_model,
        "extraction_effort": settings.extraction_effort,
        "qa_model": settings.qa_model,
        "qa_enabled": settings.qa_enabled,
        "min_confidence": settings.min_confidence,
        "currency": settings.currency,
        "packs": settings.packs,
    }
