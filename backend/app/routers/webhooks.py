"""Stripe webhook. The authoritative fulfilment path."""

from __future__ import annotations

import logging

import stripe
from fastapi import APIRouter, BackgroundTasks, Header, HTTPException, Request, status

from ..config import settings
from ..services import stripe_service
from .checkout import _fulfil

log = logging.getLogger(__name__)
router = APIRouter(prefix="/api/webhooks", tags=["webhooks"])


@router.post("/stripe", status_code=status.HTTP_200_OK)
async def stripe_webhook(
    request: Request,
    background: BackgroundTasks,
    stripe_signature: str = Header(default="", alias="Stripe-Signature"),
) -> dict:
    if not settings.stripe_webhook_secret:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Webhooks are not configured.")

    payload = await request.body()
    try:
        event = stripe_service.construct_event(payload, stripe_signature)
    except (ValueError, stripe.SignatureVerificationError) as exc:
        log.warning("rejected Stripe webhook: %s", exc)
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid signature.") from exc

    if event["type"] == "checkout.session.completed":
        session = event["data"]["object"]
        if session.get("payment_status") == "paid":
            await _fulfil(session, background)
        else:
            log.info("checkout.session.completed but unpaid: %s", session.get("id"))

    elif event["type"] == "charge.refunded":
        charge = event["data"]["object"]
        log.info("charge refunded: %s — review credits manually", charge.get("id"))

    return {"received": True}
