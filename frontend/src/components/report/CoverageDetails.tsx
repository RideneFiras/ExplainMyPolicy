import type { Declarations } from "../../lib/types";
import { formatMoney } from "../../lib/storage";
import { PageLabel } from "../ui";

/**
 * Every policy labels its coverages "Coverage A - Dwelling". That letter is the
 * document's own row marker, so it becomes the marker here and stops being
 * repeated in the name: "A / Dwelling", not "A / Coverage A - Dwelling".
 * Policies that don't follow the convention keep their name intact.
 */
function splitCoverage(name: string): { letter: string | null; label: string } {
  const match = name.match(/^coverage\s+([A-Za-z0-9]{1,2})\s*[-–—:]\s*(.+)$/i);
  return match
    ? { letter: match[1].toUpperCase(), label: match[2].trim() }
    : { letter: null, label: name };
}

export function LimitsTable({ declarations }: { declarations: Declarations }) {
  if (declarations.coverages.length === 0) {
    return <p className="secondary">No coverage limits were found on the declarations page.</p>;
  }

  return (
    <div className="table-scroll">
      <table className="data">
        <thead>
          <tr>
            <th scope="col">Coverage</th>
            <th scope="col" className="n">
              Limit
            </th>
          </tr>
        </thead>
        <tbody>
          {declarations.coverages.map((coverage, i) => {
            const { letter, label } = splitCoverage(coverage.name);
            return (
            <tr key={`${coverage.name}-${i}`}>
              <th scope="row" style={{ fontWeight: 500 }}>
                <span className={letter ? "cov-row" : "cov-row cov-row-plain"}>
                  {letter && <span className="cov-letter" aria-hidden="true">{letter}</span>}
                  <span className="cov-name">{label}</span>
                </span>
                <span className="tiny muted" style={{ display: "block", fontWeight: 400, marginTop: "0.2rem" }}>
                  {coverage.plain_english}
                </span>
                {coverage.sub_limits.length > 0 && (
                  <ul className="tiny muted" style={{ margin: "0.45rem 0 0", paddingLeft: "1rem", fontWeight: 400 }}>
                    {coverage.sub_limits.map((sub) => (
                      <li key={sub.label}>
                        {sub.label}: <span className="num">{formatMoney(sub.amount)}</span>
                        {sub.basis ? ` ${sub.basis}` : ""}
                      </li>
                    ))}
                  </ul>
                )}
              </th>
              <td className="n">
                <strong>{formatMoney(coverage.limit)}</strong>
                <span className="tiny muted" style={{ display: "block", fontWeight: 400 }}>
                  <PageLabel page={coverage.page} />
                </span>
              </td>
            </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function DeductiblesTable({ declarations }: { declarations: Declarations }) {
  if (declarations.deductibles.length === 0) return null;

  return (
    <div>
      <p className="eyebrow">What you pay first</p>
      <div className="table-scroll">
        <table className="data">
          <tbody>
            {declarations.deductibles.map((d, i) => (
              <tr key={`${d.applies_to}-${i}`}>
                <th scope="row" style={{ fontWeight: 500 }}>
                  {d.applies_to}
                  <span className="tiny muted" style={{ display: "block", fontWeight: 400, marginTop: "0.2rem" }}>
                    {d.plain_english}
                  </span>
                </th>
                <td className="n">
                  <strong>{formatMoney(d.amount)}</strong>
                  {d.is_percentage && d.amount.raw && (
                    <span className="tiny muted" style={{ display: "block", fontWeight: 400 }}>
                      {d.amount.raw}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function PolicyFacts({ declarations }: { declarations: Declarations }) {
  const facts: Array<[string, string]> = [
    ["Policyholder", declarations.policyholder ?? "Not stated"],
    ["Insurer", declarations.insurer ?? "Not stated"],
    ["Policy form", declarations.form_number ?? "Not stated"],
    [
      "Premium",
      declarations.premium.amount != null || declarations.premium.raw
        ? `${formatMoney(declarations.premium)}${
            declarations.premium_frequency ? ` (${declarations.premium_frequency})` : ""
          }`
        : "Not stated",
    ],
    ["Insured", declarations.insured_property_or_persons ?? "Not stated"],
  ];

  return (
    <div>
      <p className="eyebrow">Policy details</p>
      <div className="table-scroll">
        <table className="data">
          <tbody>
            {facts.map(([label, value]) => (
              <tr key={label}>
                <th scope="row" style={{ width: "38%", fontWeight: 500, color: "var(--ink-45)" }}>
                  {label}
                </th>
                <td>{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
