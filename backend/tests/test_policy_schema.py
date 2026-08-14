"""The extraction schema is the contract with the model — check its shape."""

from __future__ import annotations

import json

from app.schemas.policy import (
    POLICY_REPORT_JSON_SCHEMA,
    PolicyReport,
    _UNSUPPORTED_SCHEMA_KEYS,
)


def _walk(node, fn):
    if isinstance(node, dict):
        fn(node)
        for v in node.values():
            _walk(v, fn)
    elif isinstance(node, list):
        for v in node:
            _walk(v, fn)


def test_every_object_is_strict():
    """Structured outputs requires additionalProperties: false plus a complete
    `required` list on every object."""
    problems = []

    def check(node: dict):
        if node.get("type") == "object" and "properties" in node:
            if node.get("additionalProperties") is not False:
                problems.append(f"missing additionalProperties: {list(node['properties'])[:3]}")
            if set(node.get("required", [])) != set(node["properties"]):
                problems.append(f"incomplete required: {list(node['properties'])[:3]}")

    _walk(POLICY_REPORT_JSON_SCHEMA, check)
    assert not problems, problems


def test_no_unsupported_keywords():
    found = []

    def check(node: dict):
        found.extend(k for k in node if k in _UNSUPPORTED_SCHEMA_KEYS)

    _walk(POLICY_REPORT_JSON_SCHEMA, check)
    assert not found, f"unsupported schema keywords reached the API payload: {set(found)}"


def test_schema_is_json_serialisable():
    json.dumps(POLICY_REPORT_JSON_SCHEMA)


def test_top_level_sections_match_policy_anatomy():
    props = set(POLICY_REPORT_JSON_SCHEMA["properties"])
    for section in (
        "declarations", "key_definitions", "insuring_agreement",
        "exclusions", "conditions", "endorsements",
    ):
        assert section in props, section
    for derived in ("risk_flags", "plain_english_summary", "questions_for_your_agent", "confidence"):
        assert derived in props, derived


def test_minimal_report_validates():
    report = PolicyReport.model_validate(MINIMAL_REPORT)
    assert report.policy_type == "home"
    assert report.risk_flags[0].severity == "red"
    assert report.confidence.score == 0.9


def test_severity_is_constrained():
    bad = json.loads(json.dumps(MINIMAL_REPORT))
    bad["risk_flags"][0]["severity"] = "orange"
    try:
        PolicyReport.model_validate(bad)
    except Exception:
        return
    raise AssertionError("severity should reject values outside red/yellow/green")


MINIMAL_REPORT = {
    "is_insurance_policy": True,
    "policy_type": "home",
    "market": "us",
    "document_language": "en",
    "declarations": {
        "policyholder": "Jane Doe",
        "insurer": "Example Mutual",
        "policy_number": "H-12345",
        "form_number": "HO-3 (05/11)",
        "policy_period_start": "2026-01-01",
        "policy_period_end": "2027-01-01",
        "premium": {"amount": 1420.0, "currency": "USD", "raw": "$1,420.00"},
        "premium_frequency": "annual",
        "insured_property_or_persons": "12 Example St",
        "coverages": [
            {
                "name": "Coverage A - Dwelling",
                "plain_english": "Rebuilding the house itself after a covered loss.",
                "limit": {"amount": 320000.0, "currency": "USD", "raw": "$320,000"},
                "sub_limits": [{"label": "Jewellery", "amount": {"amount": 1500.0, "currency": "USD", "raw": "$1,500"}, "basis": "in total"}],
                "deductible": {"amount": None, "currency": None, "raw": None},
                "page": 1,
            }
        ],
        "deductibles": [
            {
                "applies_to": "All perils",
                "amount": {"amount": 1000.0, "currency": "USD", "raw": "$1,000"},
                "is_percentage": False,
                "plain_english": "You pay the first $1,000 of any claim.",
                "page": 1,
            }
        ],
    },
    "key_definitions": [
        {
            "term": "Occupant",
            "plain_english": "Only people who live there full time count.",
            "narrower_than_expected": True,
            "page": 3,
        }
    ],
    "insuring_agreement": {
        "coverage_basis": "all_risk",
        "plain_english": "Everything is covered unless it appears in the exclusions.",
        "covered_perils": [],
        "page": 2,
    },
    "exclusions": [
        {
            "title": "Flood damage",
            "plain_english": "Water that rises from outside the house isn't covered.",
            "why_it_matters": "Storm surge and river flooding are the most common uncovered losses.",
            "severity": "red",
            "quote": "We do not cover loss caused by flood",
            "page": 8,
        }
    ],
    "conditions": [
        {
            "title": "Notice of loss",
            "plain_english": "Tell the insurer within 60 days or the claim can be denied.",
            "obligation_on": "policyholder",
            "deadline": "60 days from date of loss",
            "severity": "red",
            "page": 11,
        }
    ],
    "endorsements": [
        {
            "title": "Water backup endorsement",
            "form_number": "HO-0495",
            "plain_english": "Adds $5,000 for sewer backup.",
            "effect": "expands",
            "overrides_base_form": True,
            "page": 14,
        }
    ],
    "risk_flags": [
        {
            "title": "Flood is not covered at all",
            "plain_english": "Any water rising from outside is excluded, including storm surge.",
            "severity": "red",
            "category": "exclusion",
            "source_section": "Exclusions",
            "page": 8,
        }
    ],
    "questions_for_your_agent": ["Can I add flood cover as a separate policy?"],
    "plain_english_summary": "This is an all-risk homeowners policy with a $320,000 dwelling limit.",
    "confidence": {"score": 0.9, "reasons": []},
}
