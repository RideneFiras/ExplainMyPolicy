import type { ReportResult } from "./types";

/**
 * A fabricated policy for the public sample page. Everything here is invented —
 * "Northgate Mutual" is not a real insurer and the numbers are illustrative.
 * The point is to show what a report looks like before anyone pays.
 */
export const SAMPLE_REPORT: ReportResult = {
  document_id: "sample",
  status: "complete",
  confidence: 0.93,
  model: "claude-sonnet-5",
  generated_at: "2026-08-14T09:12:00Z",
  filename: "sample-homeowners-policy.pdf",
  qa_messages_used: 0,
  qa_messages_allowed: 0,
  disclaimer:
    "This is a sample report built from a fictional policy, shown to illustrate the " +
    "format. Real reports are informational only — not insurance advice, legal advice, " +
    "or a coverage determination. AI systems make mistakes; always check anything that " +
    "matters against your actual policy documents.",
  report: {
    is_insurance_policy: true,
    policy_type: "home",
    document_language: "en",
    declarations: {
      policyholder: "A. Sample",
      insurer: "Northgate Mutual (fictional)",
      policy_number: "NM-4417-882",
      form_number: "HO-3 (05/11)",
      policy_period_start: "2026-03-01",
      policy_period_end: "2027-03-01",
      premium: { amount: 1486, currency: "USD", raw: "$1,486.00" },
      premium_frequency: "annual",
      insured_property_or_persons: "14 Wilby Lane — single-family dwelling",
      coverages: [
        {
          name: "Coverage A — Dwelling",
          plain_english: "Rebuilding or repairing the house itself after a covered loss.",
          limit: { amount: 385000, currency: "USD", raw: "$385,000" },
          sub_limits: [],
          deductible: { amount: null, currency: null, raw: null },
          page: 1,
        },
        {
          name: "Coverage B — Other structures",
          plain_english: "Detached things on your lot: the garage, a fence, a shed.",
          limit: { amount: 38500, currency: "USD", raw: "$38,500 (10% of Coverage A)" },
          sub_limits: [],
          deductible: { amount: null, currency: null, raw: null },
          page: 1,
        },
        {
          name: "Coverage C — Personal property",
          plain_english: "Your belongings — furniture, clothes, electronics.",
          limit: { amount: 192500, currency: "USD", raw: "$192,500" },
          sub_limits: [
            {
              label: "Jewellery, watches and furs",
              amount: { amount: 1500, currency: "USD", raw: "$1,500" },
              basis: "in total, for theft",
            },
            {
              label: "Cash and bank notes",
              amount: { amount: 200, currency: "USD", raw: "$200" },
              basis: "in total",
            },
            {
              label: "Business property on premises",
              amount: { amount: 2500, currency: "USD", raw: "$2,500" },
              basis: "in total",
            },
          ],
          deductible: { amount: null, currency: null, raw: null },
          page: 2,
        },
        {
          name: "Coverage D — Loss of use",
          plain_english: "Hotel and extra living costs while your home is unliveable.",
          limit: { amount: 115500, currency: "USD", raw: "$115,500" },
          sub_limits: [],
          deductible: { amount: null, currency: null, raw: null },
          page: 2,
        },
        {
          name: "Coverage E — Personal liability",
          plain_english: "If someone is hurt on your property and holds you responsible.",
          limit: { amount: 300000, currency: "USD", raw: "$300,000 per occurrence" },
          sub_limits: [],
          deductible: { amount: null, currency: null, raw: null },
          page: 2,
        },
      ],
      deductibles: [
        {
          applies_to: "All perils except wind and hail",
          amount: { amount: 1000, currency: "USD", raw: "$1,000" },
          is_percentage: false,
          plain_english: "You pay the first $1,000 of any ordinary claim.",
          page: 1,
        },
        {
          applies_to: "Windstorm or hail",
          amount: { amount: 7700, currency: "USD", raw: "2% of Coverage A" },
          is_percentage: true,
          plain_english:
            "Wind and hail claims carry a percentage deductible instead — on this policy that's $7,700, nearly eight times the standard one.",
          page: 1,
        },
      ],
    },
    key_definitions: [
      {
        term: "Residence premises",
        plain_english:
          "Cover applies to the address on the declarations page while you live there. If you move out and rent it, most of this policy stops applying.",
        narrower_than_expected: true,
        page: 4,
      },
      {
        term: "Actual cash value",
        plain_english:
          "Replacement cost minus depreciation. A ten-year-old roof is paid at ten-year-old-roof value, not the price of a new one.",
        narrower_than_expected: true,
        page: 5,
      },
    ],
    insuring_agreement: {
      coverage_basis: "all_risk",
      plain_english:
        "The building itself is covered for any cause of loss unless the policy specifically excludes it. Your belongings work the other way round — they're only covered for the 16 causes the policy lists.",
      covered_perils: [],
      page: 6,
    },
    exclusions: [
      {
        title: "Flood and surface water",
        plain_english:
          "Water that arrives from outside — rising rivers, storm surge, water pooling on the ground — isn't covered, however it gets in.",
        why_it_matters:
          "Flood is the most common uncovered loss in homeowners policies and needs a separate policy.",
        severity: "red",
        quote: "We do not insure for loss caused by flood, surface water, waves, or overflow of a body of water",
        page: 9,
      },
      {
        title: "Gradual leaks and seepage",
        plain_english:
          "A pipe that bursts is covered. A pipe that has been weeping behind a wall for weeks is not.",
        why_it_matters:
          "Insurers routinely deny water damage claims on the basis that the leak was gradual, and the burden is on you to show it wasn't.",
        severity: "red",
        quote: "constant or repeated seepage or leakage of water over a period of weeks, months or years",
        page: 10,
      },
      {
        title: "Earth movement",
        plain_english:
          "Earthquakes, landslides, sinkholes and general ground shifting are excluded.",
        why_it_matters:
          "If you're in an area with any seismic or subsidence history, this is a separate policy.",
        severity: "yellow",
        quote: null,
        page: 9,
      },
      {
        title: "Mould, rot and fungus",
        plain_english:
          "Mould damage is excluded unless it results directly from a covered water loss, and even then it's capped.",
        why_it_matters:
          "Remediation runs into five figures, and the cap here is $10,000.",
        severity: "yellow",
        quote: null,
        page: 11,
      },
      {
        title: "Wear, tear and deterioration",
        plain_english: "Things wearing out with age is maintenance, not an insured loss.",
        why_it_matters: "Standard in every policy of this type.",
        severity: "green",
        quote: null,
        page: 10,
      },
      {
        title: "War and nuclear hazard",
        plain_english: "Acts of war and nuclear incidents are excluded.",
        why_it_matters: "Boilerplate — present in effectively every consumer policy.",
        severity: "green",
        quote: null,
        page: 12,
      },
      {
        title: "Intentional loss",
        plain_english: "Damage you cause on purpose isn't covered, for you or anyone insured.",
        why_it_matters: "Standard.",
        severity: "green",
        quote: null,
        page: 12,
      },
    ],
    conditions: [
      {
        title: "Notice of loss",
        plain_english:
          "You have to tell the insurer promptly after a loss, and give a signed proof of loss within 60 days of them asking.",
        obligation_on: "policyholder",
        deadline: "60 days from the insurer's request",
        severity: "red",
        page: 14,
      },
      {
        title: "Protect the property from further damage",
        plain_english:
          "After a loss you have to make reasonable temporary repairs. Damage that gets worse because you didn't may not be covered.",
        obligation_on: "policyholder",
        deadline: null,
        severity: "yellow",
        page: 14,
      },
      {
        title: "Suit against us",
        plain_english:
          "You can't sue the insurer over a claim more than two years after the date of loss.",
        obligation_on: "policyholder",
        deadline: "2 years from date of loss",
        severity: "yellow",
        page: 15,
      },
      {
        title: "Cancellation",
        plain_english: "The insurer can cancel with 30 days' written notice; you can cancel any time.",
        obligation_on: "both",
        deadline: "30 days' notice",
        severity: "green",
        page: 15,
      },
    ],
    endorsements: [
      {
        title: "Water back-up and sump overflow",
        form_number: "HO-0495",
        plain_english:
          "Adds $5,000 for water backing up through sewers or drains — normally excluded entirely.",
        effect: "expands",
        overrides_base_form: true,
        page: 18,
      },
      {
        title: "Roof surfacing payment schedule",
        form_number: "HO-0784",
        plain_english:
          "Changes roof claims from replacement cost to actual cash value, scaled by the roof's age.",
        effect: "restricts",
        overrides_base_form: true,
        page: 19,
      },
    ],
    risk_flags: [
      {
        title: "Your wind deductible is $7,700, not $1,000",
        plain_english:
          "Wind and hail use a 2% percentage deductible calculated on the dwelling limit. On a hail claim you'd pay $7,700 before the policy paid anything — most people assume the $1,000 figure on the front page applies to everything.",
        severity: "red",
        category: "deductible",
        source_section: "Declarations",
        page: 1,
      },
      {
        title: "Roof claims are paid at depreciated value",
        plain_english:
          "An endorsement changes roof payouts from replacement cost to actual cash value on a sliding scale by age. On a 15-year-old roof this can cut a payout by more than half.",
        severity: "red",
        category: "endorsement",
        source_section: "Endorsements — HO-0784",
        page: 19,
      },
      {
        title: "Flood isn't covered at all",
        plain_english:
          "Any water arriving from outside — river, storm surge, or pooling on the ground — is excluded regardless of how it enters the building. Cover for that is a separate policy.",
        severity: "red",
        category: "exclusion",
        source_section: "Exclusions",
        page: 9,
      },
      {
        title: "Slow leaks are excluded, and the line is blurry",
        plain_english:
          "Sudden bursts are covered; anything the insurer characterises as repeated seepage over weeks isn't. This is the exclusion most often used to deny water damage claims.",
        severity: "red",
        category: "exclusion",
        source_section: "Exclusions",
        page: 10,
      },
      {
        title: "Jewellery is capped at $1,500 for theft",
        plain_english:
          "Regardless of the $192,500 personal property limit, stolen jewellery, watches and furs are capped at $1,500 in total — not per item. Scheduling individual pieces is the usual fix.",
        severity: "yellow",
        category: "limit",
        source_section: "Declarations — Coverage C",
        page: 2,
      },
      {
        title: "60-day deadline for proof of loss",
        plain_english:
          "Once the insurer asks, you have 60 days to return a signed proof of loss. Missing it gives them grounds to deny the claim outright.",
        severity: "yellow",
        category: "condition",
        source_section: "Conditions",
        page: 14,
      },
      {
        title: "Cover follows you living there",
        plain_english:
          "The policy attaches to the 'residence premises' — the address where you live. Renting the place out without telling the insurer can leave you largely uncovered.",
        severity: "yellow",
        category: "definition",
        source_section: "Definitions",
        page: 4,
      },
      {
        title: "Mould remediation capped at $10,000",
        plain_english:
          "Mould is only covered when it follows a covered water loss, and then only up to $10,000. Full remediation of a serious case often costs more.",
        severity: "green",
        category: "limit",
        source_section: "Exclusions",
        page: 11,
      },
    ],
    questions_for_your_agent: [
      "What would my out-of-pocket cost actually be on a hail claim, given the 2% wind deductible?",
      "How much would it cost to move roof cover back to replacement cost instead of actual cash value?",
      "Is flood cover available for this address, and what would it cost?",
      "Can I schedule my jewellery separately to get past the $1,500 theft cap?",
    ],
    plain_english_summary:
      "This is a standard all-risk homeowners policy with a $385,000 dwelling limit and a $1,000 deductible on most claims. Two things are worth your attention before anything else: wind and hail claims carry a separate 2% deductible, which works out to $7,700 rather than $1,000, and an endorsement pays roof claims at depreciated value rather than replacement cost. Flood is excluded outright, as it is in almost every policy of this type, and would need a separate policy. Your belongings are covered for a listed set of causes rather than everything, with a hard $1,500 cap on stolen jewellery. Overall it is an ordinary policy, but the wind deductible and the roof endorsement are the two places it is meaningfully less generous than it first appears.",
    confidence: { score: 0.93, reasons: [] },
  },
};
