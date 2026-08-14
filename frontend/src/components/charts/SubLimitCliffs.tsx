import { Group } from "@visx/group";
import { scaleLog } from "@visx/scale";
import type { Cliff } from "../../lib/insights";
import { formatMoney } from "../../lib/storage";

/**
 * Where a headline limit collapses for particular items.
 *
 * The drops here span orders of magnitude — a $192,500 limit against a $200 cash
 * cap is nearly 1000×. On a linear scale every capped value would collapse onto
 * the axis and the chart would show nothing, so the position scale is
 * logarithmic. That is a real reading burden, so it is stated in the caption
 * and every value is direct-labelled: the ranking and the labels carry the
 * meaning, the geometry only carries "much smaller".
 */

const ROW = 46;
const LABEL_W = 168;
const PAD_R = 96;

export function SubLimitCliffs({ cliffs, width = 520 }: { cliffs: Cliff[]; width?: number }) {
  if (cliffs.length === 0) return null;

  const height = cliffs.length * ROW + 12;
  const plotW = Math.max(80, width - LABEL_W - PAD_R);

  const min = Math.min(...cliffs.map((c) => c.capped));
  const max = Math.max(...cliffs.map((c) => c.headline));

  const x = scaleLog<number>({
    domain: [Math.max(1, min * 0.7), max],
    range: [0, plotW],
  });

  return (
    <figure className="figure-block">
      <p className="eyebrow">Where your limit collapses</p>
      <svg
        className="chart-svg"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={cliffs
          .map(
            (c) =>
              `${c.label}: capped at ${formatMoney({
                amount: c.capped,
                currency: c.currency,
                raw: null,
              })} inside a ${formatMoney({
                amount: c.headline,
                currency: c.currency,
                raw: null,
              })} limit.`,
          )
          .join(" ")}
      >
        {cliffs.map((cliff, i) => {
          const y = i * ROW + 16;
          const capX = LABEL_W + x(cliff.capped);
          const headX = LABEL_W + x(cliff.headline);
          const money = (n: number) => formatMoney({ amount: n, currency: cliff.currency, raw: null });

          return (
            <Group key={`${cliff.coverage}-${cliff.label}`} top={y}>
              <text className="chart-label-strong" x={0} y={4}>
                {truncate(cliff.label, 24)}
              </text>
              <text className="chart-muted" x={0} y={18}>
                in {truncate(cliff.coverage, 22)}
              </text>

              {/* the fall, drawn from headline down to the cap */}
              <line
                x1={capX}
                x2={headX}
                y1={0}
                y2={0}
                stroke="var(--rule)"
                strokeWidth={2}
                strokeDasharray="2 3"
              />
              <circle cx={headX} cy={0} r={5} fill="var(--mark-magnitude)" />
              <circle cx={capX} cy={0} r={6} fill="var(--mark-exposure)" stroke="var(--paper)" strokeWidth={2} />

              <text className="chart-value" x={capX} y={-12} textAnchor="middle" fill="var(--mark-exposure)">
                {money(cliff.capped)}
              </text>
              <text className="chart-muted" x={width - 8} y={4} textAnchor="end">
                of {money(cliff.headline)}
              </text>
            </Group>
          );
        })}
      </svg>
      <figcaption>
        Each line runs from the coverage's headline limit down to the cap that
        actually applies to that item. Drawn on a logarithmic scale, because the
        drops are too large to show side by side otherwise — read the labels, not
        the distances.
      </figcaption>
    </figure>
  );
}

function truncate(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1)}…`;
}
