import { Group } from "@visx/group";
import { scaleLinear } from "@visx/scale";
import type { DeductibleShock as Shock } from "../../lib/insights";
import { formatMoney } from "../../lib/storage";

/**
 * A dumbbell: what the buyer thinks they pay, against what they actually pay.
 *
 * One measure, two states, and the whole point is the distance between them —
 * so the encoding is horizontal position on a shared scale, and the gap is
 * drawn as a rule rather than left implicit. Bars would have made this a size
 * comparison; the story is the jump.
 */

const H = 132;
const PAD = { top: 34, right: 8, bottom: 30, left: 8 };

export function DeductibleShock({ shock, width = 520 }: { shock: Shock; width?: number }) {
  const inner = width - PAD.left - PAD.right;
  const y = PAD.top + 22;

  // Start the scale at zero so the positions are honest, and leave room at the
  // right for the label to sit outside the mark.
  const x = scaleLinear<number>({
    domain: [0, shock.high.amount * 1.02],
    range: [0, inner - 4],
  });

  const money = (n: number) => formatMoney({ amount: n, currency: shock.currency, raw: null });
  const lowX = x(shock.low.amount);
  const highX = x(shock.high.amount);
  const multiple =
    shock.multiple >= 10 ? `${Math.round(shock.multiple)}×` : `${shock.multiple.toFixed(1)}×`;

  return (
    <figure className="figure-block">
      <p className="eyebrow">What you actually pay</p>
      <svg
        className="chart-svg"
        viewBox={`0 0 ${width} ${H}`}
        role="img"
        aria-label={`Your standard deductible is ${money(shock.low.amount)}, but ${
          shock.high.label
        } claims carry ${money(shock.high.amount)} — ${multiple} higher.`}
      >
        <Group left={PAD.left}>
          {/* baseline the marks sit on */}
          <line x1={0} x2={inner - 4} y1={y} y2={y} stroke="var(--rule)" strokeWidth={1} />

          {/* the gap — the actual subject of the chart */}
          <line
            x1={lowX}
            x2={highX}
            y1={y}
            y2={y}
            stroke="var(--mark-exposure)"
            strokeWidth={3}
            strokeLinecap="round"
          />

          {/* low: neutral, this is the number they already know */}
          <circle cx={lowX} cy={y} r={6} fill="var(--paper)" stroke="var(--mark-neutral)" strokeWidth={2} />
          <text className="chart-value" x={lowX} y={y - 16} textAnchor="middle">
            {money(shock.low.amount)}
          </text>
          <text className="chart-muted" x={lowX} y={y + 22} textAnchor="middle">
            you think
          </text>

          {/* high: the exposure */}
          <circle cx={highX} cy={y} r={8} fill="var(--mark-exposure)" stroke="var(--paper)" strokeWidth={2} />
          <text className="chart-value-lg" x={highX} y={y - 18} textAnchor="end">
            {money(shock.high.amount)}
          </text>
          <text className="chart-muted" x={highX} y={y + 22} textAnchor="end">
            {shock.high.label.toLowerCase()}
          </text>

          {/* the multiple, centred over the gap */}
          <text
            className="chart-label-strong"
            x={(lowX + highX) / 2}
            y={y + 40}
            textAnchor="middle"
            fill="var(--mark-exposure)"
          >
            {multiple} higher
          </text>
        </Group>
      </svg>
      <figcaption>
        {shock.high.isPercentage && shock.high.raw
          ? `Your policy states this one as ${shock.high.raw}, which works out to ${money(
              shock.high.amount,
            )} — percentage deductibles scale with your coverage limit, so they rise as your home's value does.`
          : `Two different deductibles apply depending on what caused the loss.`}
      </figcaption>
    </figure>
  );
}
