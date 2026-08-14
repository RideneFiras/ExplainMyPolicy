import type { PolicyReport } from "../../lib/types";
import { Badge, PageLabel, SeverityBadge } from "../ui";

const EFFECT_LABEL: Record<string, string> = {
  expands: "Adds cover",
  restricts: "Removes cover",
  clarifies: "Clarifies wording",
  unclear: "Effect unclear",
};

function Section({
  title,
  count,
  children,
  defaultOpen = false,
}: {
  title: string;
  count: number;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  if (count === 0) return null;
  return (
    <details className="section" open={defaultOpen}>
      <summary>
        <span>
          {title} <span className="muted num">({count})</span>
        </span>
      </summary>
      <div className="section-body">{children}</div>
    </details>
  );
}

export function PolicySections({ report }: { report: PolicyReport }) {
  return (
    <div>
      <Section title="Exclusions — what isn't covered" count={report.exclusions.length} defaultOpen>
        {report.exclusions.map((exclusion, i) => (
          <div className="item" key={`${exclusion.title}-${i}`}>
            <div className="spread" style={{ alignItems: "flex-start", gap: "0.75rem" }}>
              <h5>{exclusion.title}</h5>
              <SeverityBadge severity={exclusion.severity} />
            </div>
            <p>{exclusion.plain_english}</p>
            <p className="tiny muted" style={{ marginBottom: 0 }}>
              {exclusion.why_it_matters}
            </p>
            {exclusion.quote && <blockquote className="quote">“{exclusion.quote}”</blockquote>}
            <div style={{ marginTop: "0.4rem" }}>
              <PageLabel page={exclusion.page} />
            </div>
          </div>
        ))}
      </Section>

      <Section title="Conditions — what you have to do" count={report.conditions.length}>
        {report.conditions.map((condition, i) => (
          <div className="item" key={`${condition.title}-${i}`}>
            <div className="spread" style={{ alignItems: "flex-start", gap: "0.75rem" }}>
              <h5>{condition.title}</h5>
              <SeverityBadge severity={condition.severity} />
            </div>
            <p>{condition.plain_english}</p>
            <div className="row tiny muted">
              <span>Obligation on: {condition.obligation_on}</span>
              {condition.deadline && <span>·&nbsp; Deadline: {condition.deadline}</span>}
              <PageLabel page={condition.page} />
            </div>
          </div>
        ))}
      </Section>

      <Section title="Endorsements — changes to the base policy" count={report.endorsements.length}>
        {report.endorsements.map((endorsement, i) => (
          <div className="item" key={`${endorsement.title}-${i}`}>
            <div className="spread" style={{ alignItems: "flex-start", gap: "0.75rem" }}>
              <h5>{endorsement.title}</h5>
              <div className="row" style={{ gap: "0.35rem" }}>
                <Badge>{EFFECT_LABEL[endorsement.effect] ?? endorsement.effect}</Badge>
                {endorsement.overrides_base_form && <Badge tone="yellow">Overrides base form</Badge>}
              </div>
            </div>
            <p>{endorsement.plain_english}</p>
            <div className="row tiny muted">
              {endorsement.form_number && <span>Form {endorsement.form_number}</span>}
              <PageLabel page={endorsement.page} />
            </div>
          </div>
        ))}
      </Section>

      <Section title="Definitions that change what's covered" count={report.key_definitions.length}>
        {report.key_definitions.map((definition, i) => (
          <div className="item" key={`${definition.term}-${i}`}>
            <div className="spread" style={{ alignItems: "flex-start", gap: "0.75rem" }}>
              <h5>{definition.term}</h5>
              {definition.narrower_than_expected && (
                <Badge tone="yellow">Narrower than you'd expect</Badge>
              )}
            </div>
            <p>{definition.plain_english}</p>
            <PageLabel page={definition.page} />
          </div>
        ))}
      </Section>

      {report.insuring_agreement.covered_perils.length > 0 && (
        <Section
          title="Covered causes of loss"
          count={report.insuring_agreement.covered_perils.length}
        >
          <ul className="small secondary" style={{ margin: 0, paddingLeft: "1.2rem" }}>
            {report.insuring_agreement.covered_perils.map((peril) => (
              <li key={peril}>{peril}</li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}
