/**
 * The report as a real PDF — vector, selectable text, paginated.
 *
 * This is a document laid out for the page, not a screenshot of a web page.
 * @react-pdf/renderer draws it client-side, so there is no headless browser to
 * host and nothing to cold-start on a free-tier box.
 *
 * Fonts are the same families as the web report, loaded from the local
 * @fontsource packages, so the PDF and the screen agree.
 */

import React from "react";
import {
  Document,
  Font,
  Line,
  Page,
  Rect,
  StyleSheet,
  Svg,
  Text,
  View,
} from "@react-pdf/renderer";
import display700 from "@fontsource/archivo/files/archivo-latin-700-normal.woff?url";
import display800 from "@fontsource/archivo/files/archivo-latin-800-normal.woff?url";
import body400 from "@fontsource/public-sans/files/public-sans-latin-400-normal.woff?url";
import body600 from "@fontsource/public-sans/files/public-sans-latin-600-normal.woff?url";
// Plex Mono ships as WOFF on Fontsource, and fontkit throws
// "Offset is outside the bounds of the DataView" parsing those particular
// files. The upstream TTFs parse cleanly, so they're vendored in.
import mono400 from "../assets/fonts/IBMPlexMono-Regular.ttf?url";
import mono600 from "../assets/fonts/IBMPlexMono-SemiBold.ttf?url";

import { deductibleShock, limitsToScale, subLimitCliffs } from "../lib/insights";
import { formatDate, formatMoney } from "../lib/storage";
import type { ReportResult, Severity } from "../lib/types";

Font.register({
  family: "Display",
  fonts: [
    { src: display700, fontWeight: 700 },
    { src: display800, fontWeight: 800 },
  ],
});
Font.register({
  family: "Body",
  fonts: [
    { src: body400, fontWeight: 400 },
    { src: body600, fontWeight: 600 },
  ],
});
Font.register({
  family: "Mono",
  fonts: [
    { src: mono400, fontWeight: 400 },
    { src: mono600, fontWeight: 600 },
  ],
});
// Long coverage names and policy titles should break rather than overflow.
Font.registerHyphenationCallback((word) => [word]);

const INK = "#0d1a21";
const INK_70 = "#41525b";
const INK_45 = "#6f7f88";
const RULE = "#d3d9df";
const MARK = "#1baf7a";
const EXPOSURE = "#d03b3b";

const SEV: Record<Severity, { color: string; label: string }> = {
  red: { color: "#d03b3b", label: "HIGH IMPACT" },
  yellow: { color: "#b07d0a", label: "WORTH KNOWING" },
  green: { color: "#0ca30c", label: "STANDARD" },
};

const s = StyleSheet.create({
  page: {
    paddingTop: 54,
    paddingBottom: 62,
    paddingHorizontal: 54,
    fontFamily: "Body",
    fontSize: 9.5,
    color: INK,
    lineHeight: 1.5,
  },
  runningHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 7,
    letterSpacing: 1.1,
    color: INK_45,
    textTransform: "uppercase",
    marginBottom: 26,
  },
  h1: { fontFamily: "Display", fontSize: 30, fontWeight: 800, lineHeight: 1.1, marginBottom: 6 },
  meta: { fontSize: 9, color: INK_70, marginBottom: 20 },
  eyebrow: {
    fontFamily: "Mono",
    fontSize: 7,
    fontWeight: 600,
    letterSpacing: 1.3,
    textTransform: "uppercase",
    color: INK_45,
    borderBottomWidth: 1,
    borderBottomColor: INK,
    paddingBottom: 5,
    marginBottom: 12,
  },
  headlineBlock: { borderTopWidth: 2, borderTopColor: INK, paddingTop: 16, paddingBottom: 18, marginBottom: 24 },
  kicker: { fontFamily: "Mono", fontSize: 9.5, color: INK_70, marginBottom: 2 },
  figure: { fontFamily: "Display", fontSize: 46, fontWeight: 800, color: "#d03b3b", lineHeight: 1 },
  figureText: { fontFamily: "Display", fontSize: 22, fontWeight: 600, lineHeight: 1.15 },
  detail: { fontSize: 9.5, color: INK_70, marginTop: 6 },
  lede: { fontSize: 11, lineHeight: 1.5, color: INK_70, marginBottom: 6 },
  section: { marginTop: 22 },
  row: { flexDirection: "row", justifyContent: "space-between" },
  flag: { borderBottomWidth: 1, borderBottomColor: RULE, paddingVertical: 9, flexDirection: "row" },
  flagRail: { width: 2, marginRight: 10 },
  flagTitle: { fontSize: 10.5, fontWeight: 600, marginBottom: 2 },
  flagBody: { fontSize: 9, color: INK_70 },
  sevTag: { fontFamily: "Mono", fontSize: 6.5, fontWeight: 600, letterSpacing: 0.8 },
  th: {
    fontFamily: "Mono",
    fontSize: 6.5,
    fontWeight: 600,
    letterSpacing: 1.1,
    textTransform: "uppercase",
    color: INK_45,
    borderBottomWidth: 1,
    borderBottomColor: INK,
    paddingBottom: 4,
  },
  td: { borderBottomWidth: 1, borderBottomColor: RULE, paddingVertical: 6, fontSize: 9 },
  footer: {
    position: "absolute",
    bottom: 30,
    left: 54,
    right: 54,
    borderTopWidth: 1,
    borderTopColor: RULE,
    paddingTop: 7,
    fontSize: 6.8,
    color: INK_45,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  disclaimer: { fontSize: 7.5, color: INK_45, lineHeight: 1.45, marginTop: 18 },
});

const CHART_W = 487;

export function PolicyPdf({ result }: { result: ReportResult }) {
  const { report } = result;
  const dec = report.declarations;
  const shock = deductibleShock(report);
  const limits = limitsToScale(report);
  const cliffs = subLimitCliffs(report);
  const money = (n: number, c = "USD") => formatMoney({ amount: n, currency: c, raw: null });

  const title = `${report.policy_type.charAt(0).toUpperCase()}${report.policy_type.slice(1)} policy`;

  return (
    <Document
      title={`${title} — Explain My Policy`}
      author="Explain My Policy"
      subject="Plain-English insurance policy summary"
    >
      <Page size="A4" style={s.page}>
        <View style={s.runningHead} fixed>
          <Text>Explain My Policy</Text>
          <Text>{dec.insurer ?? "Policy report"}</Text>
        </View>

        <Text style={s.h1}>Your {report.policy_type} policy, explained</Text>
        <Text style={s.meta}>
          {[
            dec.insurer,
            dec.policy_number ? `Policy ${dec.policy_number}` : null,
            dec.form_number,
            dec.policy_period_start
              ? `${formatDate(dec.policy_period_start)} – ${formatDate(dec.policy_period_end)}`
              : null,
          ]
            .filter(Boolean)
            .join("  ·  ")}
        </Text>

        {shock && (
          <View style={s.headlineBlock}>
            <Text style={s.kicker}>Your {shock.high.label.toLowerCase()} deductible is</Text>
            <Text style={s.figure}>{money(shock.high.amount, shock.currency)}</Text>
            <Text style={s.detail}>
              not the {money(shock.low.amount, shock.currency)} on your declarations page —{" "}
              {shock.multiple >= 10 ? Math.round(shock.multiple) : shock.multiple.toFixed(1)}× higher
            </Text>
          </View>
        )}

        <Text style={s.eyebrow}>In short</Text>
        <Text style={s.lede}>{report.plain_english_summary}</Text>

        {shock && (
          <View style={s.section}>
            <Text style={s.eyebrow}>What you actually pay</Text>
            <DumbbellSvg shock={shock} money={money} />
          </View>
        )}

        {limits.length > 0 && (
          <View style={s.section} wrap={false}>
            <Text style={s.eyebrow}>Coverage limits, to scale</Text>
            <LimitsSvg limits={limits} />
          </View>
        )}

        <PageFooter />
      </Page>

      <Page size="A4" style={s.page}>
        <View style={s.runningHead} fixed>
          <Text>Explain My Policy</Text>
          <Text>What could hurt you</Text>
        </View>

        <Text style={s.eyebrow}>What could hurt you</Text>
        {report.risk_flags.map((flag, i) => (
          <View key={`${flag.title}-${i}`} style={s.flag} wrap={false}>
            <View style={[s.flagRail, { backgroundColor: SEV[flag.severity].color }]} />
            <View style={{ flex: 1 }}>
              <View style={s.row}>
                <Text style={[s.flagTitle, { flex: 1, paddingRight: 10 }]}>{flag.title}</Text>
                <Text style={[s.sevTag, { color: SEV[flag.severity].color }]}>
                  {SEV[flag.severity].label}
                </Text>
              </View>
              <Text style={s.flagBody}>{flag.plain_english}</Text>
              <Text style={[s.flagBody, { color: INK_45, fontSize: 7.5, marginTop: 3 }]}>
                {flag.source_section}
                {flag.page != null ? ` · page ${flag.page}` : ""}
              </Text>
            </View>
          </View>
        ))}

        {cliffs.length > 0 && (
          <View style={s.section}>
            <Text style={s.eyebrow}>Where your limit collapses</Text>
            {cliffs.map((c) => (
              <View key={`${c.coverage}-${c.label}`} style={[s.row, s.td]}>
                <Text style={{ flex: 1 }}>
                  {c.label}
                  <Text style={{ color: INK_45 }}> in {c.coverage}</Text>
                </Text>
                <Text style={{ color: EXPOSURE, fontWeight: 600, width: 78, textAlign: "right" }}>
                  {money(c.capped, c.currency)}
                </Text>
                <Text style={{ color: INK_45, width: 92, textAlign: "right" }}>
                  of {money(c.headline, c.currency)}
                </Text>
              </View>
            ))}
          </View>
        )}

        <PageFooter />
      </Page>

      <Page size="A4" style={s.page}>
        <View style={s.runningHead} fixed>
          <Text>Explain My Policy</Text>
          <Text>Cover and terms</Text>
        </View>

        <Text style={s.eyebrow}>What you're covered for</Text>
        <View style={s.row}>
          <Text style={[s.th, { flex: 1 }]}>Coverage</Text>
          <Text style={[s.th, { width: 96, textAlign: "right" }]}>Limit</Text>
        </View>
        {dec.coverages.map((c, i) => (
          <View key={`${c.name}-${i}`} style={[s.row, s.td]} wrap={false}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text>{c.name}</Text>
              <Text style={{ fontSize: 7.5, color: INK_45 }}>{c.plain_english}</Text>
              {c.sub_limits.map((sub) => (
                <Text key={sub.label} style={{ fontSize: 7.5, color: INK_45 }}>
                  · {sub.label}: {formatMoney(sub.amount)}
                  {sub.basis ? ` ${sub.basis}` : ""}
                </Text>
              ))}
            </View>
            <Text style={{ width: 96, textAlign: "right", fontWeight: 600 }}>
              {formatMoney(c.limit)}
            </Text>
          </View>
        ))}

        <View style={s.section}>
          <Text style={s.eyebrow}>Exclusions</Text>
          {report.exclusions.map((e, i) => (
            <View key={`${e.title}-${i}`} style={s.td} wrap={false}>
              <View style={s.row}>
                <Text style={{ fontWeight: 600, flex: 1, paddingRight: 10 }}>{e.title}</Text>
                <Text style={[s.sevTag, { color: SEV[e.severity].color }]}>
                  {SEV[e.severity].label}
                </Text>
              </View>
              <Text style={{ color: INK_70, fontSize: 8.5 }}>{e.plain_english}</Text>
            </View>
          ))}
        </View>

        {report.questions_for_your_agent.length > 0 && (
          <View style={s.section} wrap={false}>
            <Text style={s.eyebrow}>Questions worth asking your agent</Text>
            {report.questions_for_your_agent.map((q, i) => (
              <Text key={q} style={{ fontFamily: "Display", fontSize: 11, marginBottom: 5 }}>
                {i + 1}.  {q}
              </Text>
            ))}
          </View>
        )}

        <Text style={s.disclaimer}>{result.disclaimer}</Text>

        <PageFooter />
      </Page>
    </Document>
  );
}

function PageFooter() {
  return (
    <View style={s.footer} fixed>
      <Text>Informational only · not insurance or legal advice · verify against your policy</Text>
      <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
    </View>
  );
}

/** Same dumbbell as the web report, drawn with react-pdf's SVG primitives. */
function DumbbellSvg({
  shock,
  money,
}: {
  shock: NonNullable<ReturnType<typeof deductibleShock>>;
  money: (n: number, c?: string) => string;
}) {
  const w = CHART_W;
  const y = 34;
  const scale = (v: number) => (v / (shock.high.amount * 1.02)) * (w - 12);
  const lowX = scale(shock.low.amount);
  const highX = scale(shock.high.amount);
  const multiple =
    shock.multiple >= 10 ? `${Math.round(shock.multiple)}×` : `${shock.multiple.toFixed(1)}×`;

  return (
    <Svg width={w} height={76}>
      <Line x1={0} y1={y} x2={w - 12} y2={y} strokeWidth={1} stroke={RULE} />
      <Line x1={lowX} y1={y} x2={highX} y2={y} strokeWidth={3} stroke={EXPOSURE} />
      <Rect x={lowX - 4} y={y - 4} width={8} height={8} fill="#a8a79d" />
      <Rect x={highX - 6} y={y - 6} width={12} height={12} fill={EXPOSURE} />
      <Text x={lowX} y={y - 12} style={{ fontFamily: "Body", fontSize: 9, fill: INK }}>
        {money(shock.low.amount, shock.currency)}
      </Text>
      <Text x={Math.max(0, highX - 68)} y={y - 14} style={{ fontFamily: "Mono", fontSize: 13, fill: INK }}>
        {money(shock.high.amount, shock.currency)}
      </Text>
      <Text x={lowX} y={y + 18} style={{ fontFamily: "Body", fontSize: 7.5, fill: INK_45 }}>
        you think
      </Text>
      <Text x={Math.max(0, highX - 52)} y={y + 18} style={{ fontFamily: "Body", fontSize: 7.5, fill: INK_45 }}>
        {shock.high.label.toLowerCase()}
      </Text>
      <Text x={(lowX + highX) / 2 - 22} y={y + 34} style={{ fontFamily: "Body", fontSize: 9, fill: EXPOSURE }}>
        {multiple} higher
      </Text>
    </Svg>
  );
}

function LimitsSvg({ limits }: { limits: ReturnType<typeof limitsToScale> }) {
  const w = CHART_W;
  const labelW = 128;
  const valueW = 86;
  const plotW = w - labelW - valueW;
  const row = 22;

  return (
    <Svg width={w} height={limits.length * row + 6}>
      {limits.map((limit, i) => {
        const y = i * row + 4;
        return (
          <React.Fragment key={limit.name}>
            <Text x={0} y={y + 9} style={{ fontFamily: "Body", fontSize: 8, fill: INK_70 }}>
              {limit.shortName.length > 20 ? `${limit.shortName.slice(0, 19)}…` : limit.shortName}
            </Text>
            <Rect
              x={labelW}
              y={y}
              width={Math.max(1.5, limit.share * plotW)}
              height={11}
              fill={MARK}
            />
            <Text x={labelW + plotW + 6} y={y + 9} style={{ fontFamily: "Body", fontSize: 8.5, fill: INK }}>
              {formatMoney({ amount: limit.amount, currency: null, raw: null })}
            </Text>
          </React.Fragment>
        );
      })}
    </Svg>
  );
}
