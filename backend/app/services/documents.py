"""Document row access."""

from __future__ import annotations

from datetime import datetime, timezone

from ..security import hash_token
from .supabase_client import db


async def create(
    *,
    filename: str,
    storage_path: str,
    size_bytes: int,
    page_count: int,
    access_token: str,
    wallet_id: str | None,
    policy_type_hint: str | None,
    retain_file: bool,
    deliver_to: str | None = None,
) -> dict:
    client = await db()
    res = await client.table("documents").insert({
        "filename": filename,
        "storage_path": storage_path,
        "size_bytes": size_bytes,
        "page_count": page_count,
        "access_token_hash": hash_token(access_token),
        "wallet_id": wallet_id,
        "policy_type_hint": policy_type_hint,
        "retain_file": retain_file,
        "status": "awaiting_payment",
        "deliver_to": deliver_to,
        "deliver_consent": bool(deliver_to),
        # Only kept when the user asked to be emailed — see the migration note.
        "deliver_token": access_token if deliver_to else None,
    }).execute()
    return res.data[0]


async def get(document_id: str) -> dict | None:
    client = await db()
    res = await client.table("documents").select("*").eq("id", document_id).limit(1).execute()
    return res.data[0] if res.data else None


async def get_authorized(document_id: str, access_token: str) -> dict | None:
    """Fetch a document only if the caller holds its access token."""
    client = await db()
    res = (
        await client.table("documents")
        .select("*")
        .eq("id", document_id)
        .eq("access_token_hash", hash_token(access_token))
        .limit(1)
        .execute()
    )
    return res.data[0] if res.data else None


async def _update(document_id: str, patch: dict) -> None:
    client = await db()
    patch = {**patch, "updated_at": datetime.now(timezone.utc).isoformat()}
    await client.table("documents").update(patch).eq("id", document_id).execute()


async def set_status(document_id: str, status: str) -> None:
    await _update(document_id, {"status": status})


async def set_attempts(document_id: str, attempts: int) -> None:
    await _update(document_id, {"attempts": attempts})


async def mark_failed(document_id: str, code: str, detail: str, status: str = "failed") -> None:
    await _update(document_id, {"status": status, "error_code": code, "error_detail": detail})


async def mark_file_deleted(document_id: str) -> None:
    await _update(document_id, {
        "storage_path": None,
        "file_deleted_at": datetime.now(timezone.utc).isoformat(),
    })


async def save_report(document_id: str, *, data: dict, confidence: float, model: str) -> dict:
    client = await db()
    res = await client.table("reports").upsert(
        {
            "document_id": document_id,
            "data": data,
            "confidence": round(confidence, 2),
            "model": model,
        },
        on_conflict="document_id",
    ).execute()
    return res.data[0]


async def get_report(document_id: str) -> dict | None:
    client = await db()
    res = (
        await client.table("reports")
        .select("*")
        .eq("document_id", document_id)
        .limit(1)
        .execute()
    )
    return res.data[0] if res.data else None


async def set_delivery(document_id: str, *, email: str, access_token: str) -> None:
    """Opt a document in to email delivery after the fact."""
    await _update(document_id, {
        "deliver_to": email,
        "deliver_consent": True,
        "deliver_token": access_token,
    })


async def mark_delivered(document_id: str) -> None:
    await _update(document_id, {"delivered_at": datetime.now(timezone.utc).isoformat()})
