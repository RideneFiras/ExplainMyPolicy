/**
 * Turning an extracted policy into the handful of numbers worth drawing.
 *
 * The first version of this report charted counts — five coverages against
 * seven exclusions — which compares unlike things and tells the reader nothing.
 * What actually decides a claim is money: the deductible that isn't the one on
 * the front page, the limit that collapses for the item you care about, the
 * relative size of what you're covered for. Those are the three things here.
 */

import type { Coverage, Money, PolicyReport, Severity } from "./types";

const amountOf = (money: Money | null | undefined): number | null =>
  money && typeof money.amount === "number" && Number.isFinite(money.amount) && money.amount > 0
    ? money.amount
    : null;

// --- 1. the deductible shock ------------------------------------------------

export interface DeductibleShock {
  low: { label: string; amount: number; raw: string | null };
  high: { label: string; amount: number; raw: string | null; isPercentage: boolean };
  multiple: number;
  currency: string;
}

/**
 * Most policies carry one headline deductible and one much larger one hiding
 * behind a percentage — wind/hail on a home policy, typically. The gap between
 * them is the single most surprising number in the document, so it only earns a
 * chart when the gap is real: at least 1.5x, on two different deductibles.
 */
export function deductibleShock(report: PolicyReport): DeductibleShock | null {
  const priced = report.declarations.deductibles
    .map((d) => ({ d, value: amountOf(d.amount) }))
    .filter((entry): entry is { d: (typeof entry)["d"]; value: number } => entry.value !== null)
    .sort((a, b) => a.value - b.value);

  if (priced.length < 2) return null;

  const low = priced[0];
  const high = priced[priced.length - 1];
  const multiple = high.value / low.value;
  if (multiple < 1.5) return null;

  return {
    low: { label: low.d.applies_to, amount: low.value, raw: low.d.amount.raw },
    high: {
      label: high.d.applies_to,
      amount: high.value,
      raw: high.d.amount.raw,
      isPercentage: high.d.is_percentage,
    },
    multiple,
    currency: high.d.amount.currency ?? low.d.amount.currency ?? "USD",
  };
}

// --- 2. limits to scale -----------------------------------------------------

export interface ScaledLimit {
  name: string;
  shortName: string;
  amount: number;
  raw: string | null;
  share: number;
  page: number | null;
}

/**
 * Coverage limits drawn against each other at true proportion. A reader who has
 * only ever seen these as a column of numbers on a declarations page has never
 * actually seen how lopsided they are.
 */
export function limitsToScale(report: PolicyReport): ScaledLimit[] {
  const priced = report.declarations.coverages
    .map((c) => ({ coverage: c, value: amountOf(c.limit) }))
    .filter((e): e is { coverage: Coverage; value: number } => e.value !== null);

  if (priced.length < 2) return [];

  const max = Math.max(...priced.map((e) => e.value));

  return priced
    .sort((a, b) => b.value - a.value)
    .map(({ coverage, value }) => ({
      name: coverage.name,
      shortName: shortenCoverageName(coverage.name),
      amount: value,
      raw: coverage.limit.raw,
      share: value / max,
      page: coverage.page,
    }));
}

/** "Coverage A — Dwelling" reads as "Dwelling" once it's on an axis. */
function shortenCoverageName(name: string): string {
  const stripped = name.replace(/^coverage\s+[a-z0-9]+\s*[-–—:]\s*/i, "").trim();
  return stripped.length > 0 ? stripped : name;
}

// --- 3. sub-limit cliffs ----------------------------------------------------

export interface Cliff {
  coverage: string;
  label: string;
  headline: number;
  capped: number;
  basis: string | null;
  dropFactor: number;
  currency: string;
}

/**
 * Where a coverage's headline number collapses for particular items. A $192,500
 * contents limit with a $1,500 cap on jewellery is a 128x drop, and it is
 * invisible in the policy unless you read the schedule.
 */
export function subLimitCliffs(report: PolicyReport, minDrop = 3): Cliff[] {
  const cliffs: Cliff[] = [];

  for (const coverage of report.declarations.coverages) {
    const headline = amountOf(coverage.limit);
    if (headline === null) continue;

    for (const sub of coverage.sub_limits) {
      const capped = amountOf(sub.amount);
      if (capped === null || capped >= headline) continue;

      const dropFactor = headline / capped;
      if (dropFactor < minDrop) continue;

      cliffs.push({
        coverage: shortenCoverageName(coverage.name),
        label: sub.label,
        headline,
        capped,
        basis: sub.basis,
        dropFactor,
        currency: sub.amount.currency ?? coverage.limit.currency ?? "USD",
      });
    }
  }

  return cliffs.sort((a, b) => b.dropFactor - a.dropFactor).slice(0, 6);
}

// --- 4. policy spine --------------------------------------------------------

export interface SpineSection {
  key: string;
  label: string;
  count: number;
  severities: Record<Severity, number>;
  worst: Severity | null;
}

const SEVERITY_RANK: Record<Severity, number> = { red: 0, yellow: 1, green: 2 };

function tally(items: Array<{ severity: Severity }>): Record<Severity, number> {
  return {
    red: items.filter((i) => i.severity === "red").length,
    yellow: items.filter((i) => i.severity === "yellow").length,
    green: items.filter((i) => i.severity === "green").length,
  };
}

function worstOf(counts: Record<Severity, number>): Severity | null {
  return (["red", "yellow", "green"] as Severity[])
    .filter((s) => counts[s] > 0)
    .sort((a, b) => SEVERITY_RANK[a] - SEVERITY_RANK[b])[0] ?? null;
}

/**
 * The six sections of a policy, with how much of the risk sits in each. Doubles
 * as navigation: it's a map of the document the reader is holding.
 */
export function policySpine(report: PolicyReport): SpineSection[] {
  const none: Record<Severity, number> = { red: 0, yellow: 0, green: 0 };

  const sections: SpineSection[] = [
    {
      key: "declarations",
      label: "Declarations",
      count: report.declarations.coverages.length + report.declarations.deductibles.length,
      severities: none,
      worst: null,
    },
    {
      key: "definitions",
      label: "Definitions",
      count: report.key_definitions.length,
      severities: {
        ...none,
        yellow: report.key_definitions.filter((d) => d.narrower_than_expected).length,
      },
      worst: report.key_definitions.some((d) => d.narrower_than_expected) ? "yellow" : null,
    },
    {
      key: "insuring_agreement",
      label: "Insuring agreement",
      count: 1,
      severities: none,
      worst: null,
    },
    {
      key: "exclusions",
      label: "Exclusions",
      count: report.exclusions.length,
      severities: tally(report.exclusions),
      worst: worstOf(tally(report.exclusions)),
    },
    {
      key: "conditions",
      label: "Conditions",
      count: report.conditions.length,
      severities: tally(report.conditions),
      worst: worstOf(tally(report.conditions)),
    },
    {
      key: "endorsements",
      label: "Endorsements",
      count: report.endorsements.length,
      severities: {
        ...none,
        red: report.endorsements.filter((e) => e.effect === "restricts").length,
        green: report.endorsements.filter((e) => e.effect === "expands").length,
      },
      worst: report.endorsements.some((e) => e.effect === "restricts") ? "red" : null,
    },
  ];

  return sections;
}

// --- 5. the headline --------------------------------------------------------

export interface Headline {
  kicker: string;
  value: string;
  detail: string;
  severity: Severity;
}

/**
 * One finding to lead the report and the share card with. Preference order:
 * the deductible shock (a concrete number the reader is wrong about), then the
 * worst sub-limit cliff, then the top-ranked risk flag.
 */
export function headline(report: PolicyReport, fmt: (n: number, c: string) => string): Headline | null {
  const shock = deductibleShock(report);
  if (shock && shock.multiple >= 2) {
    return {
      kicker: `Your ${shock.high.label.toLowerCase()} deductible is`,
      value: fmt(shock.high.amount, shock.currency),
      detail: `not the ${fmt(shock.low.amount, shock.currency)} on your declarations page — ${
        shock.multiple >= 10 ? Math.round(shock.multiple) : shock.multiple.toFixed(1)
      }× higher`,
      severity: "red",
    };
  }

  const [cliff] = subLimitCliffs(report, 5);
  if (cliff) {
    return {
      kicker: `${cliff.label} is capped at`,
      value: fmt(cliff.capped, cliff.currency),
      detail: `inside a ${fmt(cliff.headline, cliff.currency)} ${cliff.coverage.toLowerCase()} limit`,
      severity: "red",
    };
  }

  const flag = report.risk_flags.find((f) => f.severity === "red") ?? report.risk_flags[0];
  if (flag) {
    return {
      kicker: "The clause worth knowing about",
      value: flag.title,
      detail: flag.source_section,
      severity: flag.severity,
    };
  }

  return null;
}
