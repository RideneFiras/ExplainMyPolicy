from __future__ import annotations

from app.services.pricing import (
    compute_cost_usd,
    estimate_stripe_fee_cents,
)


def test_sonnet_typical_policy_cost():
    """A ~20-page home/auto policy: ~40K input, ~2.5K output at standard rates."""
    cost = compute_cost_usd("claude-sonnet-5", input_tokens=40_000, output_tokens=2_500)
    assert 0.15 < cost < 0.18


def test_long_policy_cost_stays_under_a_third_of_a_credit():
    """A 40-page commercial policy is the worst realistic case."""
    cost = compute_cost_usd("claude-sonnet-5", input_tokens=80_000, output_tokens=4_000)
    assert cost < 0.35


def test_cache_reads_are_cheaper_than_fresh_input():
    fresh = compute_cost_usd("claude-sonnet-5", input_tokens=10_000)
    cached = compute_cost_usd("claude-sonnet-5", cache_read_input_tokens=10_000)
    assert cached < fresh / 5


def test_haiku_qa_is_cents():
    cost = compute_cost_usd("claude-haiku-4-5", input_tokens=6_000, output_tokens=400)
    assert cost < 0.01


def test_unknown_model_falls_back_without_raising():
    assert compute_cost_usd("some-future-model", input_tokens=1000) > 0


def test_stripe_fees_match_published_rates():
    # US domestic cards: 2.9% + $0.30 on a $7.99 charge
    assert estimate_stripe_fee_cents(799, "usd") == 53
    # EEA cards: 1.5% + EUR 0.25
    assert estimate_stripe_fee_cents(799, "eur") == 37


def test_single_credit_tier_still_clears_margin():
    """The single-credit tier is the one Stripe's fixed fee bites hardest."""
    revenue = 799
    fee = estimate_stripe_fee_cents(revenue, "usd")
    api_cost_cents = compute_cost_usd("claude-sonnet-5", 40_000, 2_500) * 100
    margin = revenue - fee - api_cost_cents
    assert margin / revenue > 0.85
