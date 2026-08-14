"""Token -> USD cost, so real margin stays visible as API pricing changes.

Rates are per million tokens and live here rather than in code paths, because
they move. The Sonnet 5 introductory rate ($2/$10) expires 2026-08-31; these are
the standard rates, which is what to budget against.
"""

from __future__ import annotations

from dataclasses import dataclass

MILLION = 1_000_000


@dataclass(frozen=True)
class ModelRates:
    input_per_mtok: float
    output_per_mtok: float
    # Cache reads bill at ~0.1x input, cache writes at ~1.25x (5-minute TTL).
    cache_read_multiplier: float = 0.1
    cache_write_multiplier: float = 1.25


RATES: dict[str, ModelRates] = {
    "claude-sonnet-5": ModelRates(3.00, 15.00),
    "claude-opus-5": ModelRates(5.00, 25.00),
    "claude-haiku-4-5": ModelRates(1.00, 5.00),
}

_FALLBACK = ModelRates(3.00, 15.00)


def rates_for(model: str) -> ModelRates:
    return RATES.get(model, _FALLBACK)


def compute_cost_usd(
    model: str,
    input_tokens: int = 0,
    output_tokens: int = 0,
    cache_read_input_tokens: int = 0,
    cache_creation_input_tokens: int = 0,
) -> float:
    r = rates_for(model)
    cost = (
        input_tokens * r.input_per_mtok
        + output_tokens * r.output_per_mtok
        + cache_read_input_tokens * r.input_per_mtok * r.cache_read_multiplier
        + cache_creation_input_tokens * r.input_per_mtok * r.cache_write_multiplier
    ) / MILLION
    return round(cost, 6)


def usage_to_cost(model: str, usage) -> tuple[dict[str, int], float]:
    """Pull the four token counters off an Anthropic usage object and price them."""
    counts = {
        "input_tokens": getattr(usage, "input_tokens", 0) or 0,
        "output_tokens": getattr(usage, "output_tokens", 0) or 0,
        "cache_read_input_tokens": getattr(usage, "cache_read_input_tokens", 0) or 0,
        "cache_creation_input_tokens": getattr(usage, "cache_creation_input_tokens", 0) or 0,
    }
    return counts, compute_cost_usd(model, **counts)


# --- Stripe -----------------------------------------------------------------
# Published rates as of Aug 2026: US domestic cards 2.9% + $0.30;
# EEA cards 1.5% + EUR 0.25 (premium EEA cards 2.8% + EUR 0.25);
# +1.5% for international cards, +1% when currency conversion is needed.
# Used only for margin estimates in the admin dashboard — actual fees are read
# back from the Stripe balance transaction and stored on the purchase row.
STRIPE_FEE_TABLE = {
    "usd": (0.029, 30),
    "eur": (0.015, 25),
    "gbp": (0.015, 20),
}


def estimate_stripe_fee_cents(amount_cents: int, currency: str = "usd") -> int:
    pct, fixed = STRIPE_FEE_TABLE.get(currency.lower(), STRIPE_FEE_TABLE["usd"])
    return round(amount_cents * pct) + fixed
