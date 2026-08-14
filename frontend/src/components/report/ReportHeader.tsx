import type { ReactNode } from "react";
import type { ReportResult } from "../../lib/types";
import { formatDate } from "../../lib/storage";
import { Notice } from "../ui";

const BASIS_LABEL: Record<string, string> = {
  all_risk: "All-risk (open perils)",
  named_perils: "Named perils",
  mixed: "Mixed basis",
  unclear: "Basis not stated",
};

const BASIS_FALLBACK: Record<string, string> = {
  all_risk: "Everything is covered unless the policy specifically excludes it.",
  named_perils: "Only the causes of loss the policy lists are covered. Anything not listed isn't.",
  mixed: "Different parts of this policy use different rules — check each coverage.",
  unclear: "The document doesn't state which basis applies.",
};

export function ReportHeader({
  result,
  toolbarSlot,
}: {
  result: ReportResult;
  toolbarSlot?: ReactNode;
}) {
  const { report } = result;
  const dec = report.declarations;
  const basis = report.insuring_agreement.coverage_basis;

  const meta = [
    dec.insurer,
    dec.policy_number ? `Policy ${dec.policy_number}` : null,
    dec.form_number,
    dec.policy_period_start
      ? `${formatDate(dec.policy_period_start)} – ${formatDate(dec.policy_period_end)}`
      : null,
  ].filter(Boolean);

  return (
    <header className="stack">
      <div className="spread">
        <p className="eyebrow" style={{ margin: 0 }}>
          {meta.join("  ·  ") || result.filename}
        </p>
        {toolbarSlot}
      </div>

      <h1 style={{ margin: "0.25rem 0 0" }}>Your {report.policy_type} policy, explained</h1>

      <p className="secondary measure" style={{ margin: 0 }}>
        <strong>{BASIS_LABEL[basis] ?? basis}.</strong>{" "}
        {report.insuring_agreement.plain_english || BASIS_FALLBACK[basis] || ""}
      </p>

      {result.status === "needs_review" && (
        <Notice tone="warn">
          We weren't able to read this document with high confidence, so your credit has
          been refunded and a human will take a look. Treat everything below as a first
          pass and check it against your policy.
        </Notice>
      )}

      {report.confidence.reasons.length > 0 && (
        <Notice tone="warn">
          <strong>Worth knowing about this extraction:</strong>
          <ul style={{ margin: "0.4rem 0 0", paddingLeft: "1.2rem" }}>
            {report.confidence.reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        </Notice>
      )}
    </header>
  );
}
