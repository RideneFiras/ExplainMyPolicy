import type { ReactNode } from "react";
import {
  deductibleShock,
  headline as buildHeadline,
  limitsToScale,
  policySpine,
  subLimitCliffs,
} from "../../lib/insights";
import { formatMoney } from "../../lib/storage";
import type { ReportResult } from "../../lib/types";
import { DeductibleShock } from "../charts/DeductibleShock";
import { LimitsToScale } from "../charts/LimitsToScale";
import { PolicySpine } from "../charts/PolicySpine";
import { SubLimitCliffs } from "../charts/SubLimitCliffs";
import { DeductiblesTable, LimitsTable, PolicyFacts } from "./CoverageDetails";
import { PolicySections } from "./PolicySections";
import { ReportHeader } from "./ReportHeader";
import { RiskFlags } from "./RiskFlags";
import { SeverityBadge } from "../ui";

const money = (n: number, currency: string) =>
  formatMoney({ amount: n, currency, raw: null });

/** The report layout. Shared by the real report page and the public sample. */
export function ReportView({
  result,
  toolbarSlot,
  footerSlot,
}: {
  result: ReportResult;
  toolbarSlot?: ReactNode;
  footerSlot?: ReactNode;
}) {
  const { report } = result;

  const shock = deductibleShock(report);
  const limits = limitsToScale(report);
  const cliffs = subLimitCliffs(report);
  const spine = policySpine(report);
  const lead = buildHeadline(report, money);

  return (
    <div className="container stack-lg">
      <ReportHeader result={result} toolbarSlot={toolbarSlot} />

      {lead && (
        <section className="headline">
          <p className="kicker">{lead.kicker}</p>
          <p className={`figure${lead.value.length > 14 ? " figure-text" : ""}`}>{lead.value}</p>
          <p className="detail">{lead.detail}</p>
          <div style={{ marginTop: "1rem" }}>
            <SeverityBadge severity={lead.severity} />
          </div>
        </section>
      )}

      <section>
        <p className="eyebrow eyebrow-rule">In short</p>
        <p className="lede measure">{report.plain_english_summary}</p>
      </section>

      {(shock || limits.length > 0) && (
        <section>
          <p className="eyebrow eyebrow-rule">The numbers that matter</p>
          <div className="grid-2">
            {shock && <DeductibleShock shock={shock} />}
            {limits.length > 0 && <LimitsToScale limits={limits} />}
          </div>
        </section>
      )}

      {cliffs.length > 0 && (
        <section>
          <SubLimitCliffs cliffs={cliffs} width={780} />
        </section>
      )}

      <section>
        <p className="eyebrow eyebrow-rule">What could hurt you</p>
        <p className="secondary measure" style={{ marginTop: "-0.75rem" }}>
          Ranked by how much it could cost you, not by where it appears in the document.
        </p>
        <RiskFlags flags={report.risk_flags} />
      </section>

      <section>
        <p className="eyebrow eyebrow-rule">What you're covered for</p>
        <div className="grid-2">
          <LimitsTable declarations={report.declarations} />
          <div className="stack-lg">
            <DeductiblesTable declarations={report.declarations} />
            <PolicyFacts declarations={report.declarations} />
          </div>
        </div>
      </section>

      <section>
        <p className="eyebrow eyebrow-rule">The document itself</p>
        <div className="grid-2">
          <PolicySpine sections={spine} />
          <div>
            <p className="secondary small measure">
              Coverage is the interaction of all six sections, never one in isolation.
              A generous limit means little if an exclusion removes the peril, or a
              condition you'll miss voids the claim.
            </p>
          </div>
        </div>
      </section>

      <section>
        <p className="eyebrow eyebrow-rule">The full breakdown</p>
        <PolicySections report={report} />
      </section>

      {report.questions_for_your_agent.length > 0 && (
        <section>
          <p className="eyebrow eyebrow-rule">Questions worth asking your agent</p>
          <ol className="measure serif" style={{ margin: 0, paddingLeft: "1.3rem", fontSize: "1.075rem" }}>
            {report.questions_for_your_agent.map((question) => (
              <li key={question} style={{ marginBottom: "0.6rem" }}>
                {question}
              </li>
            ))}
          </ol>
        </section>
      )}

      {footerSlot}

      <section>
        <p className="disclaimer">{result.disclaimer}</p>
      </section>
    </div>
  );
}
