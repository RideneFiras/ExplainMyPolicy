import type { Declarations } from "../../lib/types";
import { formatMoney } from "../../lib/storage";
import { PageLabel } from "../ui";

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
          {declarations.coverages.map((coverage, i) => (
            <tr key={`${coverage.name}-${i}`}>
              <th scope="row" style={{ fontWeight: 500 }}>
                {coverage.name}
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
          ))}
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
