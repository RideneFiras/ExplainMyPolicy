"""The verification pass catches what an extraction most often gets wrong."""

from __future__ import annotations

import copy

from app.schemas.policy import PolicyReport
from app.services import verify
from tests.test_policy_schema import MINIMAL_REPORT


def build(**overrides) -> PolicyReport:
    data = copy.deepcopy(MINIMAL_REPORT)
    for path, value in overrides.items():
        node = data
        *parents, leaf = path.split(".")
        for part in parents:
            node = node[int(part)] if part.isdigit() else node[part]
        node[leaf] = value
    return PolicyReport.model_validate(data)


def codes(report: PolicyReport) -> set[str]:
    return {f.code for f in verify.check(report)}


def test_clean_report_has_no_findings():
    # The fixture has one coverage, one exclusion and consistent numbers.
    assert codes(build()) == set()


def test_percentage_deductible_that_does_not_match_any_limit():
    report = build()
    report.declarations.deductibles[0].is_percentage = True
    report.declarations.deductibles[0].amount.raw = "2% of Coverage A"
    report.declarations.deductibles[0].amount.amount = 50_000.0  # 2% of 320,000 is 6,400
    assert "percentage_mismatch" in codes(report)


def test_percentage_deductible_that_does_match_is_accepted():
    report = build()
    report.declarations.deductibles[0].is_percentage = True
    report.declarations.deductibles[0].amount.raw = "2% of Coverage A"
    report.declarations.deductibles[0].amount.amount = 6_400.0
    assert "percentage_mismatch" not in codes(report)


def test_sublimit_larger_than_its_parent_is_caught():
    report = build()
    report.declarations.coverages[0].sub_limits[0].amount.amount = 999_999.0
    assert "sublimit_exceeds_parent" in codes(report)


def test_backwards_policy_period_is_caught():
    report = build()
    report.declarations.policy_period_end = "2025-01-01"
    assert "period_backwards" in codes(report)


def test_premium_above_every_limit_is_implausible():
    report = build()
    report.declarations.premium.amount = 5_000_000.0
    assert "premium_implausible" in codes(report)


def test_empty_extraction_is_flagged():
    report = build()
    report.declarations.coverages = []
    report.exclusions = []
    found = codes(report)
    assert "no_coverages" in found and "no_exclusions" in found


def test_apply_lowers_confidence_and_explains_why():
    report = build()
    report.declarations.policy_period_end = "2025-01-01"
    before = report.confidence.score

    report, findings = verify.apply(report)

    assert findings
    assert report.confidence.score < before
    # The reader is told what was wrong, not just given a lower number.
    assert any("policy period" in reason.lower() for reason in report.confidence.reasons)


def test_enough_problems_push_a_report_under_the_refund_threshold():
    """Confidence has to be able to fall far enough to trigger the refund path."""
    report = build()
    report.declarations.coverages = []
    report.exclusions = []
    report.declarations.policy_period_end = "2025-01-01"
    report.confidence.score = 0.8

    report, _ = verify.apply(report)
    assert report.confidence.score < 0.55
