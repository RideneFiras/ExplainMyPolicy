"""Stripe Checkout, one-time payment mode. No subscriptions, no customers.

The wallet id rides on the session metadata, so the webhook can credit the right
anonymous wallet without any account lookup.
"""

from __future__ import annotations

import logging

import stripe

from ..config import settings

log = logging.getLogger(__name__)

stripe.api_key = settings.stripe_secret_key


class PackNotFound(Exception):
    pass


def get_pack(pack_key: str) -> dict:
    pack = settings.packs.get(pack_key)
    if not pack:
        raise PackNotFound(pack_key)
    return pack


def _line_item(pack: dict) -> dict:
    if pack["stripe_price_id"]:
        return {"price": pack["stripe_price_id"], "quantity": 1}
    # Inline price so the app runs without pre-created Stripe Prices.
    return {
        "quantity": 1,
        "price_data": {
            "currency": settings.currency,
            "unit_amount": pack["amount_cents"],
            "product_data": {
                "name": f"Explain My Policy — {pack['label']}",
                "description": (
                    f"{pack['credits']} policy report credit"
                    f"{'s' if pack['credits'] > 1 else ''}. Credits do not expire."
                ),
            },
        },
    }


async def create_checkout_session(
    *, pack_key: str, wallet_id: str, document_id: str | None
) -> stripe.checkout.Session:
    pack = get_pack(pack_key)

    if document_id:
        success_url = (
            f"{settings.app_base_url}/processing/{document_id}"
            "?session_id={CHECKOUT_SESSION_ID}"
        )
        cancel_url = f"{settings.app_base_url}/checkout/{document_id}?cancelled=1"
    else:
        success_url = f"{settings.app_base_url}/credits?session_id={{CHECKOUT_SESSION_ID}}"
        cancel_url = f"{settings.app_base_url}/pricing?cancelled=1"

    return await stripe.checkout.Session.create_async(
        mode="payment",
        line_items=[_line_item(pack)],
        success_url=success_url,
        cancel_url=cancel_url,
        automatic_tax={"enabled": False},
        billing_address_collection="auto",
        metadata={
            "wallet_id": wallet_id,
            "pack_key": pack_key,
            "credits": str(pack["credits"]),
            "document_id": document_id or "",
        },
    )


async def retrieve_session(session_id: str) -> stripe.checkout.Session:
    return await stripe.checkout.Session.retrieve_async(session_id)


def construct_event(payload: bytes, signature: str) -> stripe.Event:
    return stripe.Webhook.construct_event(payload, signature, settings.stripe_webhook_secret)


async def fetch_fee_cents(payment_intent_id: str | None) -> int | None:
    """Read the actual Stripe fee off the balance transaction, so admin margin
    numbers use real fees rather than the published rate card."""
    if not payment_intent_id:
        return None
    try:
        pi = await stripe.PaymentIntent.retrieve_async(
            payment_intent_id, expand=["latest_charge.balance_transaction"]
        )
        charge = pi.get("latest_charge")
        if not charge:
            return None
        txn = charge.get("balance_transaction")
        return txn.get("fee") if isinstance(txn, dict) else None
    except stripe.StripeError:
        log.exception("could not read Stripe fee for %s", payment_intent_id)
        return None
