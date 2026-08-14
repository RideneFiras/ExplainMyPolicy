"""Anonymous credit wallets."""

from __future__ import annotations

import logging

from ..security import hash_token, new_token
from .supabase_client import db, rpc

log = logging.getLogger(__name__)


async def get_wallet_by_token(token: str | None) -> dict | None:
    if not token:
        return None
    client = await db()
    res = (
        await client.table("wallets")
        .select("*")
        .eq("token_hash", hash_token(token))
        .limit(1)
        .execute()
    )
    return res.data[0] if res.data else None


async def get_wallet(wallet_id: str) -> dict | None:
    client = await db()
    res = await client.table("wallets").select("*").eq("id", wallet_id).limit(1).execute()
    return res.data[0] if res.data else None


async def create_wallet() -> tuple[dict, str]:
    """Returns (wallet_row, raw_token). The raw token is only ever returned here."""
    token = new_token()
    client = await db()
    res = await client.table("wallets").insert({"token_hash": hash_token(token)}).execute()
    return res.data[0], token


async def ensure_wallet(token: str | None) -> tuple[dict, str]:
    wallet = await get_wallet_by_token(token)
    if wallet:
        return wallet, token  # type: ignore[return-value]
    return await create_wallet()


async def spend_credit(wallet_id: str, document_id: str) -> bool:
    res = await rpc("spend_credit", {"p_wallet_id": wallet_id, "p_document_id": document_id})
    return bool(res.data)


async def refund_credit(document_id: str, note: str | None = None) -> bool:
    res = await rpc("refund_credit", {"p_document_id": document_id, "p_note": note})
    if res.data:
        log.info("refunded credit for document=%s note=%s", document_id, note)
    return bool(res.data)


async def grant_purchase(
    *,
    wallet_id: str,
    stripe_session_id: str,
    payment_intent_id: str | None,
    pack_key: str,
    credits: int,
    amount_cents: int,
    currency: str,
    email: str | None,
) -> str | None:
    res = await rpc(
        "grant_purchase",
        {
            "p_wallet_id": wallet_id,
            "p_stripe_session_id": stripe_session_id,
            "p_payment_intent_id": payment_intent_id,
            "p_pack_key": pack_key,
            "p_credits": credits,
            "p_amount_cents": amount_cents,
            "p_currency": currency,
            "p_email": email,
        },
    )
    return res.data
