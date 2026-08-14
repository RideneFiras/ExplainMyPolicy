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

const money = (n: number, currency: string) => formatMoney({ amount: n, currency, raw: null });

/**
 * Section marks follow the policy's own order — declarations, insuring
 * agreement, exclusions, conditions, endorsements — so the numbering means
 * something rather than decorating.
 */
function Mark({ no, children }: { no: string; children: ReactNode }) {
  return (
    <p className="mark">
      <span className="mark-no">{no}</span>
      <span>{children}</span>
    </p>
  );
}

export function ReportView({
  result,
  toolbarSlot,
  footerSlot,
  stamped = false,
}: {
  result: ReportResult;
  toolbarSlot?: ReactNode;
  footerSlot?: ReactNode;
  stamped?: boolean;
}) {
  const { report } = result;

  const shock = deductibleShock(report);
  const limits = limitsToScale(report);
  const cliffs = subLimitCliffs(report);
  const spine = policySpine(report);
  const lead = buildHeadline(report, money);

  return (
    <div className="container">
      <div className={`sheet${stamped ? " sheet-stamped" : ""}`}>
        {stamped && <div className="specimen">Specimen</div>}

        <div className="stack-lg">
          <ReportHeader result={result} toolbarSlot={toolbarSlot} />

          {lead && (
            <section className="exposure">
              <p className="kicker">{lead.kicker}</p>
              <p className={`figure${lead.value.length > 14 ? " figure-text" : ""}`}>
                {lead.value}
              </p>
              <p className="detail">{lead.detail}</p>
              <div style={{ marginTop: "1.1rem" }}>
                <SeverityBadge severity={lead.severity} />
              </div>
            </section>
          )}

          <section>
            <Mark no="§ 01">In short</Mark>
            <p className="lede measure">{report.plain_english_summary}</p>
          </section>

          {(shock || limits.length > 0) && (
            <section>
              <Mark no="§ 02">The numbers that matter</Mark>
              <div className="grid-2">
                {shock && <DeductibleShock shock={shock} />}
                {limits.length > 0 && <LimitsToScale limits={limits} />}
              </div>
            </section>
          )}

          {cliffs.length > 0 && (
            <section>
              <SubLimitCliffs cliffs={cliffs} width={820} />
            </section>
          )}

          <section>
            <Mark no="§ 03">What could hurt you</Mark>
            <p className="secondary measure" style={{ marginTop: "-0.5rem" }}>
              Ranked by how much it could cost you, not by where it appears in the document.
            </p>
            <RiskFlags flags={report.risk_flags} />
          </section>

          <section>
            <Mark no="§ 04">What you're covered for</Mark>
            <LimitsTable declarations={report.declarations} />
          </section>

          <section>
            <Mark no="§ 05">What you pay first</Mark>
            <div className="grid-2">
              <DeductiblesTable declarations={report.declarations} />
              <PolicyFacts declarations={report.declarations} />
            </div>
          </section>

          <section>
            <Mark no="§ 06">How this policy is built</Mark>
            <div className="grid-2">
              <PolicySpine sections={spine} />
              <p className="secondary small measure">
                Coverage is the interaction of all six sections, never one in isolation.
                A generous limit means little if an exclusion removes the peril, or a
                condition you'll miss voids the claim.
              </p>
            </div>
          </section>

          <section>
            <Mark no="§ 07">The full breakdown</Mark>
            <PolicySections report={report} />
          </section>

          {report.questions_for_your_agent.length > 0 && (
            <section>
              <Mark no="§ 08">Questions worth asking your agent</Mark>
              <ol className="measure" style={{ margin: 0, paddingLeft: "1.4rem", fontSize: "1.05rem" }}>
                {report.questions_for_your_agent.map((question) => (
                  <li key={question} style={{ marginBottom: "0.65rem" }}>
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
      </div>
    </div>
  );
}
