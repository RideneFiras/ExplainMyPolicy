"""Consistency checks on an extracted report.

A second model call to "check the numbers" would cost tokens and could itself
hallucinate. Most of what actually goes wrong in an extraction is arithmetic or
internal contradiction, and that is checkable exactly, for free, in Python.

Findings don't reject a report — they lower its confidence and are surfaced to
the reader in `confidence.reasons`. If that pushes the score under the
threshold, the existing pipeline retries once and then refunds, so a badly
extracted report can't quietly be charged for.
"""

from __future__ import annotations

import logging
import re
from dataclasses import dataclass
from datetime import date

from ..schemas.policy import Money, PolicyReport

log = logging.getLogger(__name__)

# How much each class of problem costs the confidence score.
PENALTY = {
    "percentage_mismatch": 0.15,
    "sublimit_exceeds_parent": 0.10,
    "period_backwards": 0.10,
    "no_coverages": 0.20,
    "no_exclusions": 0.10,
    "premium_implausible": 0.05,
    "flag_without_source": 0.05,
}

_PERCENT_RE = re.compile(r"(\d+(?:[.,]\d+)?)\s*%")


@dataclass
class Finding:
    code: str
    message: str

    @property
    def penalty(self) -> float:
        return PENALTY.get(self.code, 0.05)


def _amount(money: Money | None) -> float | None:
    if money is None or money.amount is None:
        return None
    return money.amount if money.amount > 0 else None


def _parse_date(value: str | None) -> date | None:
    if not value:
        return None
    try:
        return date.fromisoformat(value[:10])
    except ValueError:
        return None


def check(report: PolicyReport) -> list[Finding]:
    """Every check that can be made without re-reading the document."""
    findings: list[Finding] = []
    dec = report.declarations

    # A policy with no priced coverage is either unreadable or not a policy.
    if not dec.coverages:
        findings.append(Finding("no_coverages", "No coverages with limits were extracted."))

    # Exclusions are normally the longest section; none at all is a red flag
    # about the extraction, not about the policy.
    if not report.exclusions:
        findings.append(
            Finding("no_exclusions", "No exclusions were extracted, which is unusual for a policy.")
        )

    # A percentage deductible's cash figure should match the coverage it is a
    # percentage of. This is the number the whole report leads with, so it is
    # the one most worth checking.
    limits = [v for v in (_amount(c.limit) for c in dec.coverages) if v is not None]
    largest = max(limits) if limits else None

    for deductible in dec.deductibles:
        if not deductible.is_percentage:
            continue
        stated = _amount(deductible.amount)
        raw = deductible.amount.raw or ""
        match = _PERCENT_RE.search(raw)
        if stated is None or match is None or largest is None:
            continue

        pct = float(match.group(1).replace(",", ".")) / 100
        # The base is usually the dwelling/largest limit; allow any coverage as
        # the base before calling it wrong.
        plausible = [round(pct * limit, 2) for limit in limits]
        if not any(abs(stated - candidate) <= max(1.0, candidate * 0.02) for candidate in plausible):
            findings.append(
                Finding(
                    "percentage_mismatch",
                    f"The {deductible.applies_to} deductible is stated as {raw} but "
                    f"extracted as {stated:,.0f}, which doesn't match any coverage limit "
                    "in the document.",
                )
            )

    # A cap inside a coverage cannot exceed the coverage.
    for coverage in dec.coverages:
        parent = _amount(coverage.limit)
        if parent is None:
            continue
        for sub in coverage.sub_limits:
            capped = _amount(sub.amount)
            if capped is not None and capped > parent:
                findings.append(
                    Finding(
                        "sublimit_exceeds_parent",
                        f"'{sub.label}' is recorded as {capped:,.0f}, above the "
                        f"{parent:,.0f} limit it sits inside.",
                    )
                )

    start, end = _parse_date(dec.policy_period_start), _parse_date(dec.policy_period_end)
    if start and end and end <= start:
        findings.append(
            Finding("period_backwards", "The policy period ends on or before it starts.")
        )

    # A premium larger than every coverage limit means something was misread.
    premium = _amount(dec.premium)
    if premium is not None and largest is not None and premium > largest:
        findings.append(
            Finding(
                "premium_implausible",
                f"The premium ({premium:,.0f}) is larger than the largest coverage "
                f"limit ({largest:,.0f}).",
            )
        )

    # Risk flags are the headline output; each should point at a real section.
    known = {
        "declarations", "definitions", "insuring agreement", "exclusions",
        "conditions", "endorsements",
    }
    for flag in report.risk_flags:
        source = (flag.source_section or "").lower()
        if source and not any(word in source for word in known):
            findings.append(
                Finding(
                    "flag_without_source",
                    f"Risk flag '{flag.title}' cites '{flag.source_section}', which "
                    "isn't a recognisable policy section.",
                )
            )
            break  # one note is enough; don't bury the reader

    return findings


def apply(report: PolicyReport) -> tuple[PolicyReport, list[Finding]]:
    """Run the checks and fold the result into the report's own confidence."""
    findings = check(report)
    if not findings:
        return report, []

    penalty = sum(f.penalty for f in findings)
    report.confidence.score = max(0.0, round(report.confidence.score - penalty, 2))
    report.confidence.reasons.extend(f.message for f in findings)

    log.info(
        "verification found %s issue(s), confidence -%.2f -> %.2f",
        len(findings), penalty, report.confidence.score,
    )
    return report, findings
