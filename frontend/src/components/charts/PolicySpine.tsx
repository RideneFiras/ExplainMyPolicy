import type { SpineSection } from "../../lib/insights";
import type { Severity } from "../../lib/types";
import { SEVERITY_META } from "../ui";

/**
 * The six sections of a policy, with how much of the risk sits in each — a map
 * of the document the reader is holding.
 *
 * Severity is a status scale, so it uses the reserved status palette and every
 * segment is accompanied by its count and, in the key, its icon and word.
 */

const SEV_COLOR: Record<Severity, string> = {
  red: "var(--sev-red)",
  yellow: "var(--sev-yellow)",
  green: "var(--sev-green)",
};

const ORDER: Severity[] = ["red", "yellow", "green"];

export function PolicySpine({ sections }: { sections: SpineSection[] }) {
  const maxCount = Math.max(1, ...sections.map((s) => s.count));

  return (
    <figure className="figure-block">
      <p className="eyebrow">How this policy is built</p>
      <table className="data" style={{ marginTop: "-0.25rem" }}>
        <thead>
          <tr>
            <th scope="col">Section</th>
            <th scope="col">Weight</th>
            <th scope="col" className="n">
              Items
            </th>
          </tr>
        </thead>
        <tbody>
          {sections.map((section) => {
            const flagged = ORDER.reduce((sum, s) => sum + section.severities[s], 0);
            return (
              <tr key={section.key}>
                <th scope="row" style={{ fontWeight: 500 }}>
                  {section.label}
                </th>
                <td style={{ width: "55%", paddingRight: "1rem" }}>
                  <svg
                    className="chart-svg"
                    viewBox="0 0 200 12"
                    preserveAspectRatio="none"
                    style={{ height: 12 }}
                    role="img"
                    aria-label={
                      flagged > 0
                        ? `${section.count} items, ${ORDER.filter((s) => section.severities[s] > 0)
                            .map((s) => `${section.severities[s]} ${SEVERITY_META[s].label.toLowerCase()}`)
                            .join(", ")}`
                        : `${section.count} items`
                    }
                  >
                    {flagged > 0 ? (
                      (() => {
                        let cursor = 0;
                        const total = (section.count / maxCount) * 200;
                        return ORDER.filter((s) => section.severities[s] > 0).map((s) => {
                          const w = (section.severities[s] / flagged) * total;
                          const rect = (
                            <rect
                              key={s}
                              x={cursor}
                              y={0}
                              width={Math.max(0, w - 1)}
                              height={12}
                              fill={SEV_COLOR[s]}
                            />
                          );
                          cursor += w;
                          return rect;
                        });
                      })()
                    ) : (
                      <rect
                        x={0}
                        y={4}
                        width={(section.count / maxCount) * 200}
                        height={4}
                        fill="var(--ink-25)"
                      />
                    )}
                  </svg>
                </td>
                <td className="n">{section.count}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <figcaption>
        Bar length is the number of items in that section; colour is how severe
        they are. Exclusions are normally the longest section of any policy — a
        short one is worth a second look, not a relief.
        <span className="row" style={{ gap: "0.9rem", marginTop: "0.6rem" }}>
          {ORDER.map((s) => (
            <span key={s} className="row" style={{ gap: "0.3rem" }}>
              <span aria-hidden="true" style={{ color: SEV_COLOR[s] }}>
                {SEVERITY_META[s].icon}
              </span>
              {SEVERITY_META[s].label}
            </span>
          ))}
        </span>
      </figcaption>
    </figure>
  );
}
