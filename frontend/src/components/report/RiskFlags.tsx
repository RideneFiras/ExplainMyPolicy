import type { RiskFlag, Severity } from "../../lib/types";
import { PageLabel, SeverityBadge } from "../ui";

const RANK: Record<Severity, number> = { red: 0, yellow: 1, green: 2 };

export function RiskFlags({ flags }: { flags: RiskFlag[] }) {
  if (flags.length === 0) {
    return (
      <p className="secondary">
        Nothing in this policy stood out as unusual or likely to catch you out.
      </p>
    );
  }

  const ordered = [...flags].sort((a, b) => RANK[a.severity] - RANK[b.severity]);

  return (
    <div>
      {ordered.map((flag, i) => (
        <article className="flag" data-severity={flag.severity} key={`${flag.title}-${i}`}>
          <div className="flag-rail" aria-hidden="true" />
          <div>
            <div className="spread" style={{ gap: "0.75rem", alignItems: "baseline" }}>
              <h4 style={{ margin: 0 }}>
                <span className="flag-index">{String(i + 1).padStart(2, "0")}</span>{" "}
                {flag.title}
              </h4>
              <SeverityBadge severity={flag.severity} />
            </div>
            <p style={{ marginTop: "0.4rem" }}>{flag.plain_english}</p>
            <div className="row tiny muted" style={{ marginTop: "0.5rem" }}>
              <span>{flag.source_section}</span>
              <PageLabel page={flag.page} />
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
