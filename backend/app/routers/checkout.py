"""Stripe Checkout: create a session, and confirm one after the redirect."""

from __future__ import annotations

import logging

from fastapi import APIRouter, BackgroundTasks, HTTPException, status

from ..config import settings
from ..schemas.api import (
    CheckoutIn, CheckoutOut, ConfirmIn, ConfirmOut, PackOut, PacksOut, WalletOut,
)
from ..services import analytics, documents as docs, jobs, stripe_service, wallets

log = logging.getLogger(__name__)
router = APIRouter(prefix="/api", tags=["checkout"])


@router.get("/packs", response_model=PacksOut)
async def list_packs() -> PacksOut:
    packs = [
        PackOut(
            key=p["key"],
            credits=p["credits"],
            amount_cents=p["amount_cents"],
            currency=settings.currency,
            label=p["label"],
            per_report_cents=round(p["amount_cents"] / p["credits"]),
        )
        for p in settings.packs.values()
    ]
    return PacksOut(packs=packs, currency=settings.currency)


@router.get("/wallet", response_model=WalletOut)
async def get_wallet(wallet_token: str | None = None) -> WalletOut:
    wallet, token = await wallets.ensure_wallet(wallet_token)
    return WalletOut(wallet_token=token, credits=wallet["credits"])


@router.post("/checkout", response_model=CheckoutOut)
async def create_checkout(body: CheckoutIn) -> CheckoutOut:
    if not settings.stripe_secret_key:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Payments are not configured.")

    wallet, token = await wallets.ensure_wallet(body.wallet_token)

    if body.document_id:
        doc = await docs.get(body.document_id)
        if not doc:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Document not found.")

    try:
        session = await stripe_service.create_checkout_session(
            pack_key=body.pack_key,
            wallet_id=wallet["id"],
            document_id=body.document_id,
        )
    except stripe_service.PackNotFound as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Unknown pack.") from exc

    await analytics.track("checkout_started", wallet_id=wallet["id"],
                          document_id=body.document_id, props={"pack": body.pack_key})

    return CheckoutOut(checkout_url=session.url, wallet_token=token)


@router.post("/checkout/confirm", response_model=ConfirmOut)
async def confirm_checkout(body: ConfirmIn, background: BackgroundTasks) -> ConfirmOut:
    """Confirm a completed Checkout session from the success redirect.

    The webhook is the source of truth, but on a free-tier host it can land
    seconds after the user is already back on the page. Both paths call the same
    idempotent grant, so whichever arrives first wins and the other is a no-op.
    """
    session = await stripe_service.retrieve_session(body.session_id)
    if session.get("payment_status") != "paid":
        wallet = await wallets.get_wallet_by_token(body.wallet_token)
        return ConfirmOut(
            paid=False,
            credits=(wallet or {}).get("credits", 0),
            wallet_token=body.wallet_token or "",
        )

    document_id = await _fulfil(session, background)

    wallet_id = (session.get("metadata") or {}).get("wallet_id")
    wallet = await wallets.get_wallet(wallet_id) if wallet_id else None
    doc = await docs.get(document_id) if document_id else None

    return ConfirmOut(
        paid=True,
        credits=(wallet or {}).get("credits", 0),
        wallet_token=body.wallet_token or "",
        document_id=document_id,
        document_status=(doc or {}).get("status"),
    )


async def _fulfil(session, background: BackgroundTasks) -> str | None:
    """Grant credits for a paid session and, if it was tied to an upload, start
    that report. Safe to call more than once for the same session."""
    meta = session.get("metadata") or {}
    wallet_id = meta.get("wallet_id")
    pack_key = meta.get("pack_key")
    document_id = meta.get("document_id") or None

    if not wallet_id or not pack_key:
        log.error("checkout session %s has no wallet metadata", session.get("id"))
        return None

    pack = settings.packs.get(pack_key)
    credits = pack["credits"] if pack else int(meta.get("credits", 1))

    customer_details = session.get("customer_details") or {}
    await wallets.grant_purchase(
        wallet_id=wallet_id,
        stripe_session_id=session["id"],
        payment_intent_id=session.get("payment_intent"),
        pack_key=pack_key,
        credits=credits,
        amount_cents=session.get("amount_total") or (pack or {}).get("amount_cents", 0),
        currency=(session.get("currency") or settings.currency),
        email=customer_details.get("email"),
    )

    await analytics.track("purchase_completed", wallet_id=wallet_id, document_id=document_id,
                          props={"pack": pack_key, "credits": credits})

    background.add_task(_record_fee, session.get("id"), session.get("payment_intent"))

    if document_id:
        doc = await docs.get(document_id)
        if doc and not doc["credit_charged"] and doc["status"] == "awaiting_payment":
            if await wallets.spend_credit(wallet_id, document_id):
                background.add_task(jobs.run_extraction, document_id)

    return document_id


async def _record_fee(session_id: str | None, payment_intent_id: str | None) -> None:
    if not session_id:
        return
    fee = await stripe_service.fetch_fee_cents(payment_intent_id)
    if fee is None:
        return
    from ..services.supabase_client import db

    client = await db()
    await client.table("purchases").update({"stripe_fee_cents": fee}).eq(
        "stripe_session_id", session_id
    ).execute()
