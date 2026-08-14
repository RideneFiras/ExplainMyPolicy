import { Group } from "@visx/group";
import type { ScaledLimit } from "../../lib/insights";
import { formatMoney } from "../../lib/storage";

/**
 * Coverage limits at true proportion.
 *
 * One series, so no legend — the title names it and every bar is labelled. Bars
 * are thin, anchored to a shared left baseline, with the data end rounded and
 * the value set outside the mark so it never fights the fill.
 */

const ROW = 40;
const BAR = 13;
const LABEL_W = 148;
const VALUE_W = 96;

export function LimitsToScale({ limits, width = 520 }: { limits: ScaledLimit[]; width?: number }) {
  if (limits.length === 0) return null;

  const height = limits.length * ROW + 8;
  const plotW = Math.max(60, width - LABEL_W - VALUE_W);

  return (
    <figure className="figure-block">
      <p className="eyebrow">Coverage limits, to scale</p>
      <svg
        className="chart-svg"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`Coverage limits: ${limits
          .map((l) => `${l.shortName} ${formatMoney({ amount: l.amount, currency: null, raw: null })}`)
          .join("; ")}.`}
      >
        {limits.map((limit, i) => {
          const y = i * ROW + 10;
          const w = Math.max(2, limit.share * plotW);
          return (
            <Group key={limit.name} top={y}>
              <text className="chart-label" x={0} y={BAR - 2} textAnchor="start">
                {truncate(limit.shortName, 22)}
              </text>
              <rect
                x={LABEL_W}
                y={0}
                width={w}
                height={BAR}
                rx={2}
                fill="var(--mark-magnitude)"
              />
              <text
                className="chart-value"
                x={LABEL_W + plotW + VALUE_W - 8}
                y={BAR - 2}
                textAnchor="end"
              >
                {formatMoney({ amount: limit.amount, currency: null, raw: null })}
              </text>
            </Group>
          );
        })}
      </svg>
      <figcaption>
        Every limit drawn against the largest one. What looks like a long list of
        numbers on a declarations page is usually one big figure and several much
        smaller ones.
      </figcaption>
    </figure>
  );
}

function truncate(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1)}…`;
}
