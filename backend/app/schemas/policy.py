"""The domain schema for an insurance policy report.

This mirrors the standard anatomy of a policy document (declarations →
definitions → insuring agreement → exclusions → conditions → endorsements),
which is stable enough across insurers and policy types to hardcode rather than
have the model infer it per document.

This module is the single source of truth: the Pydantic models validate what
comes back, and `POLICY_REPORT_JSON_SCHEMA` — derived from the same models — is
what gets sent to the API as `output_config.format`. They cannot drift.
"""

from __future__ import annotations

import copy
from typing import Any, Literal

from pydantic import BaseModel, Field

Severity = Literal["red", "yellow", "green"]

# Keywords the structured-outputs schema compiler does not accept. We never set
# them in the models below; the stripper is a guard against a future edit
# silently breaking every extraction call.
_UNSUPPORTED_SCHEMA_KEYS = {
    "minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum", "multipleOf",
    "minLength", "maxLength", "pattern", "minItems", "maxItems", "uniqueItems",
    "minProperties", "maxProperties", "format",
}


class Money(BaseModel):
    amount: float | None = Field(
        description="Numeric amount, no currency symbol or separators. null if the "
        "policy states the value in words or does not state it at all."
    )
    currency: str | None = Field(
        description="ISO 4217 code (USD, EUR, GBP...). null if not stated."
    )
    raw: str | None = Field(
        description="The value exactly as printed in the policy, e.g. "
        "'$250,000 per occurrence' or '2% of Coverage A'. Use this for anything "
        "that is not a plain number."
    )


class SubLimit(BaseModel):
    """A cap that applies to specific items inside a coverage.

    These are where headline limits quietly collapse — a $192,500 contents limit
    with a $1,500 cap on jewellery. The report charts that drop, so the amount
    needs to be a number wherever the policy makes one computable.
    """

    label: str = Field(description="What the cap applies to, e.g. 'Jewellery, watches and furs'.")
    amount: Money = Field(description="The capped amount.")
    basis: str | None = Field(
        description="How the cap applies, e.g. 'per item', 'in total', 'per occurrence'. "
        "null if the policy does not say."
    )


class Coverage(BaseModel):
    name: str = Field(description="Coverage name as the policy labels it, e.g. "
                      "'Coverage A - Dwelling', 'Bodily Injury Liability'.")
    plain_english: str = Field(
        description="One or two sentences on what this actually pays for, in "
        "everyday language. No insurance jargon."
    )
    limit: Money = Field(description="The maximum the insurer will pay for this coverage.")
    sub_limits: list[SubLimit] = Field(
        description="Caps on specific items inside this coverage. Empty list if none."
    )
    deductible: Money = Field(
        description="Deductible that applies to this coverage specifically. All "
        "fields null if the policy uses a single policy-wide deductible."
    )
    page: int | None = Field(description="1-indexed PDF page where this appears. null if unclear.")


class Deductible(BaseModel):
    applies_to: str = Field(description="What this deductible applies to, e.g. "
                            "'All perils', 'Windstorm or hail', 'Collision'.")
    amount: Money = Field(
        description="The deductible amount. When the policy states a percentage "
        "rather than a figure, work out the cash amount from the coverage limit it "
        "applies to and put that number in `amount`, keeping the percentage wording "
        "in `raw` — a buyer needs the dollar figure to understand their exposure."
    )
    is_percentage: bool = Field(
        description="true when the policy expresses this deductible as a percentage "
        "of a coverage limit rather than a fixed sum."
    )
    plain_english: str = Field(
        description="What the policyholder pays out of pocket before the insurer "
        "pays anything, stated concretely."
    )
    page: int | None


class Declarations(BaseModel):
    """The declarations page: who, what, how much, how long."""

    policyholder: str | None = Field(description="Named insured. null if not found.")
    insurer: str | None = Field(description="Insurance company name. null if not found.")
    policy_number: str | None
    form_number: str | None = Field(
        description="Policy form/edition number, e.g. 'HO-3 (05/11)'. null if not found."
    )
    policy_period_start: str | None = Field(description="ISO date (YYYY-MM-DD). null if not found.")
    policy_period_end: str | None = Field(description="ISO date (YYYY-MM-DD). null if not found.")
    premium: Money = Field(description="Total premium for the policy period.")
    premium_frequency: str | None = Field(
        description="e.g. 'annual', 'semi-annual', 'monthly'. null if not stated."
    )
    insured_property_or_persons: str | None = Field(
        description="What or who is insured — address, vehicle, named persons. "
        "null if not applicable or not found."
    )
    coverages: list[Coverage] = Field(description="Every coverage listed with a limit.")
    deductibles: list[Deductible] = Field(description="Every deductible stated in the policy.")


class Definition(BaseModel):
    term: str
    plain_english: str = Field(
        description="Why this definition matters in practice — especially where the "
        "policy's meaning is narrower than the everyday meaning."
    )
    narrower_than_expected: bool = Field(
        description="true when the policy defines a common word more narrowly than a "
        "normal reader would assume, in a way that could reduce a payout."
    )
    page: int | None


class InsuringAgreement(BaseModel):
    coverage_basis: Literal["named_perils", "all_risk", "mixed", "unclear"] = Field(
        description="'named_perils' = only listed causes of loss are covered. "
        "'all_risk' (open perils) = everything is covered unless excluded. "
        "'mixed' = different basis for different coverages. 'unclear' if the "
        "document does not say."
    )
    plain_english: str = Field(
        description="Two or three sentences explaining what the insurer is promising "
        "to do, and what the coverage basis means for the policyholder."
    )
    covered_perils: list[str] = Field(
        description="For named-perils policies, the listed covered causes of loss. "
        "Empty list for all-risk policies."
    )
    page: int | None


class Exclusion(BaseModel):
    title: str = Field(description="Short label for the exclusion, e.g. 'Flood damage'.")
    plain_english: str = Field(
        description="What is not covered, in one or two everyday sentences. Start "
        "with the concrete situation, not the legal category."
    )
    why_it_matters: str = Field(
        description="The realistic scenario where this bites the policyholder. Be "
        "specific and factual; do not speculate about their circumstances."
    )
    severity: Severity = Field(
        description="Judged against what is normal in this policy's own market. "
        "'red' = commonly triggered and expensive, or removes coverage a reasonable "
        "buyer in that market would assume they had. 'yellow' = worth knowing, "
        "situational, or has a workaround such as a rider. 'green' = standard "
        "boilerplate present in nearly every policy of this type, low practical impact."
    )
    quote: str | None = Field(
        description="A short verbatim quote (under 30 words) from the exclusion text. "
        "null if you cannot quote it exactly."
    )
    page: int | None


class Condition(BaseModel):
    title: str
    plain_english: str = Field(
        description="What the policyholder must do, or must not do, to keep coverage."
    )
    obligation_on: Literal["policyholder", "insurer", "both"]
    deadline: str | None = Field(
        description="Any time limit stated, e.g. '60 days from date of loss'. null if none."
    )
    severity: Severity = Field(
        description="'red' = missing this can void coverage or forfeit a claim. "
        "'yellow' = procedural but consequential. 'green' = administrative."
    )
    page: int | None


class Endorsement(BaseModel):
    title: str
    form_number: str | None
    plain_english: str
    effect: Literal["expands", "restricts", "clarifies", "unclear"] = Field(
        description="Whether this endorsement adds coverage, takes coverage away, or "
        "only clarifies existing wording."
    )
    overrides_base_form: bool = Field(
        description="true when this endorsement conflicts with, and therefore "
        "supersedes, the base policy form."
    )
    page: int | None


class RiskFlag(BaseModel):
    """The ranked 'what could hurt you' list — the headline of the report."""

    title: str = Field(description="Short, concrete headline. No more than 10 words.")
    plain_english: str = Field(
        description="Two or three sentences: what the clause does, and what it means "
        "for the policyholder in practice."
    )
    severity: Severity
    category: Literal["exclusion", "limit", "deductible", "condition", "endorsement", "definition"]
    source_section: str = Field(description="Where in the policy this comes from.")
    page: int | None


class Confidence(BaseModel):
    score: float = Field(
        description="0.0 to 1.0. How reliable this extraction is. Be honest: score "
        "below 0.5 when the document is unreadable, is not an insurance policy, is "
        "only a fragment, or when you had to guess at key limits."
    )
    reasons: list[str] = Field(
        description="Short notes on anything that reduced confidence — missing pages, "
        "poor scan quality, sections referenced but not included. Empty list if the "
        "document was complete and legible."
    )


class PolicyReport(BaseModel):
    """The complete extraction result for one policy document."""

    is_insurance_policy: bool = Field(
        description="false if the document is not an insurance policy at all. When "
        "false, fill the remaining fields with empty values and explain in "
        "confidence.reasons."
    )
    policy_type: Literal[
        "home", "auto", "renters", "health", "life", "travel", "umbrella", "business", "other"
    ]
    market: Literal["us", "uk", "fr", "de", "other"] = Field(
        description="Which market's rules this policy is written under. Decide from "
        "the language, currency, regulator references and vocabulary — not from "
        "where the reader might live."
    )
    document_language: str = Field(description="ISO 639-1 code of the policy's language, e.g. 'en'.")
    declarations: Declarations
    key_definitions: list[Definition] = Field(
        description="Only definitions that change what is actually covered. Skip "
        "obvious ones. Aim for the 3-8 that matter most."
    )
    insuring_agreement: InsuringAgreement
    exclusions: list[Exclusion] = Field(
        description="Every material exclusion. This is usually the longest section of "
        "the policy — do not summarise it into three bullets."
    )
    conditions: list[Condition]
    endorsements: list[Endorsement] = Field(
        description="Endorsements and riders attached to the base form. Empty list if none."
    )
    risk_flags: list[RiskFlag] = Field(
        description="The clauses most likely to cost this policyholder money, ordered "
        "most severe first. Draw from every section above. Aim for 5-10."
    )
    questions_for_your_agent: list[str] = Field(
        description="3-6 specific questions the policyholder should ask their agent or "
        "broker, each tied to something concrete in this document."
    )
    plain_english_summary: str = Field(
        description="4-6 sentences a non-expert can read in under a minute: what this "
        "policy covers, the most important thing it does not cover, and the single "
        "clause most worth their attention. No jargon, no hedging, no advice on what "
        "they should buy."
    )
    confidence: Confidence


def _strictify(node: Any) -> Any:
    """Make a Pydantic-generated JSON Schema acceptable to structured outputs.

    Every object gets `additionalProperties: false` and lists all of its
    properties as required (nullable types carry 'unknown', not absence), and
    unsupported validation keywords are dropped.
    """
    if isinstance(node, list):
        return [_strictify(item) for item in node]
    if not isinstance(node, dict):
        return node

    out = {k: _strictify(v) for k, v in node.items() if k not in _UNSUPPORTED_SCHEMA_KEYS}

    if out.get("type") == "object" and "properties" in out:
        out["additionalProperties"] = False
        out["required"] = list(out["properties"].keys())

    # Pydantic emits `anyOf: [{...}, {type: null}]` for optional fields, which is
    # supported as-is. Nothing to do there.
    return out


def build_policy_report_schema() -> dict[str, Any]:
    schema = copy.deepcopy(PolicyReport.model_json_schema())
    schema.pop("title", None)
    return _strictify(schema)


POLICY_REPORT_JSON_SCHEMA: dict[str, Any] = build_policy_report_schema()
