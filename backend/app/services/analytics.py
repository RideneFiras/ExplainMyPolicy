"""Minimal funnel events. Enough to compute landing -> purchase conversion."""

from __future__ import annotations

import logging

from .supabase_client import db

log = logging.getLogger(__name__)

KNOWN_EVENTS = {
    "landing_view",
    "upload_started",
    "upload_completed",
    "checkout_started",
    "purchase_completed",
    "report_viewed",
}


async def track(
    name: str,
    *,
    wallet_id: str | None = None,
    document_id: str | None = None,
    props: dict | None = None,
) -> None:
    if name not in KNOWN_EVENTS:
        return
    try:
        client = await db()
        await client.table("events").insert({
            "name": name,
            "wallet_id": wallet_id,
            "document_id": document_id,
            "props": props or {},
        }).execute()
    except Exception:  # noqa: BLE001 - analytics must never break a request
        log.exception("failed to record event %s", name)
