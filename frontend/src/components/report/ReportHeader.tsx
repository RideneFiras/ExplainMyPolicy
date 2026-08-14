import type { ReactNode } from "react";
import type { ReportResult } from "../../lib/types";
import { formatDate, formatMoney } from "../../lib/storage";
import { Notice } from "../ui";

/**
 * The head of the report is a declarations block: the same boxed fields, in the
 * same order, that open every real policy. It's the one page the reader already
 * recognises, so it's where the report starts.
 */

const BASIS_LABEL: Record<string, string> = {
  all_risk: "All-risk",
  named_perils: "Named perils",
  mixed: "Mixed basis",
  unclear: "Not stated",
};

const BASIS_FALLBACK: Record<string, string> = {
  all_risk: "Everything is covered unless the policy specifically excludes it.",
  named_perils: "Only the causes of loss the policy lists are covered. Anything not listed isn't.",
  mixed: "Different parts of this policy use different rules — check each coverage.",
  unclear: "The document doesn't state which basis applies.",
};

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="dec-cell">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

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

  return (
    <header className="stack">
      <div className="spread">
        <p className="code" style={{ margin: 0 }}>
          {dec.form_number ? `FORM ${dec.form_number}` : "POLICY REPORT"} ·{" "}
          {report.policy_type.toUpperCase()} · {report.document_language.toUpperCase()}
        </p>
        {toolbarSlot}
      </div>

      <h1 style={{ margin: "0.1rem 0 0.75rem" }}>
        Your {report.policy_type} policy,
        <br />
        explained
      </h1>

      <dl className="dec-grid" style={{ margin: "0.5rem 0 0" }}>
        <Field label="Insurer">{dec.insurer ?? "Not stated"}</Field>
        <Field label="Named insured">{dec.policyholder ?? "Not stated"}</Field>
        <Field label="Policy no.">
          <span className="num">{dec.policy_number ?? "—"}</span>
        </Field>
        <Field label="Policy period">
          <span className="num">
            {dec.policy_period_start
              ? `${formatDate(dec.policy_period_start)} – ${formatDate(dec.policy_period_end)}`
              : "Not stated"}
          </span>
        </Field>
        <Field label="Premium">
          <span className="num">{formatMoney(dec.premium)}</span>
          {dec.premium_frequency ? (
            <span className="tiny muted"> / {dec.premium_frequency}</span>
          ) : null}
        </Field>
        <Field label="Coverage basis">{BASIS_LABEL[basis] ?? basis}</Field>
      </dl>

      <p className="secondary measure" style={{ margin: "0.35rem 0 0" }}>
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
