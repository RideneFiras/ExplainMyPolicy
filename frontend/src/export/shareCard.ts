/**
 * The share card: one 1200×630 image carrying the headline finding.
 *
 * Built as an SVG string and painted to a canvas — no extra dependency, and no
 * headless browser. Fonts are inlined as data URIs before rasterising, because
 * an SVG drawn into a canvas cannot reach out for a webfont: without that step
 * the card silently falls back to a system serif.
 */

import serif600 from "@fontsource/source-serif-4/files/source-serif-4-latin-600-normal.woff?url";
import sans400 from "@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-normal.woff?url";
import sans600 from "@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-600-normal.woff?url";

import { headline as buildHeadline } from "../lib/insights";
import { formatMoney } from "../lib/storage";
import type { PolicyReport, Severity } from "../lib/types";

const W = 1200;
const H = 630;

const PAPER = "#fcfcfb";
const INK = "#14140f";
const INK_45 = "#78776e";
const RULE = "#dedcd4";

const SEV: Record<Severity, string> = {
  red: "#d03b3b",
  yellow: "#b07d0a",
  green: "#0ca30c",
};

const escapeXml = (text: string) =>
  text.replace(/[<>&"']/g, (ch) =>
    ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[ch]!,
  );

async function fontDataUri(url: string): Promise<string> {
  const buf = await (await fetch(url)).arrayBuffer();
  let binary = "";
  const bytes = new Uint8Array(buf);
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return `data:font/woff;base64,${btoa(binary)}`;
}

/** Greedy wrap at an approximate advance width — good enough for two lines. */
function wrap(text: string, maxChars: number, maxLines: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";

  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (candidate.length > maxChars && line) {
      lines.push(line);
      line = word;
      if (lines.length === maxLines) break;
    } else {
      line = candidate;
    }
  }
  if (lines.length < maxLines && line) lines.push(line);
  if (lines.length === maxLines && line && lines[maxLines - 1] !== line) {
    lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, maxChars - 1)}…`;
  }
  return lines;
}

export async function buildShareCardSvg(report: PolicyReport): Promise<string> {
  const money = (n: number, c: string) => formatMoney({ amount: n, currency: c, raw: null });
  const lead = buildHeadline(report, money);
  if (!lead) throw new Error("Nothing to put on a share card.");

  const [serif, sansRegular, sansBold] = await Promise.all([
    fontDataUri(serif600),
    fontDataUri(sans400),
    fontDataUri(sans600),
  ]);

  const isNumber = lead.value.length <= 14;
  const valueSize = isNumber ? 168 : 78;
  const valueLines = isNumber ? [lead.value] : wrap(lead.value, 34, 2);
  const valueLead = isNumber ? 0 : 88;

  const flags = report.risk_flags.slice(0, 3);
  const detailLines = wrap(lead.detail, 62, 2);

  /* Positions flow from the content rather than being pinned, so a one-line
     detail doesn't leave a hole above the rule and a two-line headline doesn't
     collide with it. */
  const kickerY = 116;
  const valueTop = kickerY + (isNumber ? 130 : 74);
  const detailTop = valueTop + (isNumber ? 62 : valueLines.length * valueLead + 8);
  const ruleY = detailTop + (detailLines.length - 1) * 36 + 54;
  const flagsTop = ruleY + 40;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <style>
      @font-face { font-family: "S"; src: url("${serif}") format("woff"); font-weight: 600; }
      @font-face { font-family: "P"; src: url("${sansRegular}") format("woff"); font-weight: 400; }
      @font-face { font-family: "P"; src: url("${sansBold}") format("woff"); font-weight: 600; }
      .kicker { font-family: "P"; font-size: 26px; fill: ${INK_45}; }
      .value  { font-family: "S"; font-size: ${valueSize}px; font-weight: 600; fill: ${INK}; letter-spacing: -0.03em; }
      .detail { font-family: "P"; font-size: 26px; fill: #4a4a42; }
      .flag   { font-family: "P"; font-size: 21px; fill: ${INK}; }
      .brand  { font-family: "P"; font-size: 20px; font-weight: 600; fill: ${INK}; }
      .foot   { font-family: "P"; font-size: 17px; fill: ${INK_45}; }
    </style>
  </defs>

  <rect width="${W}" height="${H}" fill="${PAPER}"/>
  <rect x="0" y="0" width="${W}" height="10" fill="${SEV[lead.severity]}"/>

  <text class="kicker" x="72" y="${kickerY}">${escapeXml(lead.kicker)}</text>
  ${valueLines
    .map(
      (line, i) =>
        `<text class="value" x="72" y="${valueTop + i * valueLead}">${escapeXml(line)}</text>`,
    )
    .join("\n  ")}
  ${detailLines
    .map(
      (line, i) => `<text class="detail" x="72" y="${detailTop + i * 36}">${escapeXml(line)}</text>`,
    )
    .join("\n  ")}

  <line x1="72" y1="${ruleY}" x2="${W - 72}" y2="${ruleY}" stroke="${RULE}" stroke-width="1"/>
  ${flags
    .map(
      (flag, i) => `
  <circle cx="80" cy="${flagsTop + i * 38 - 7}" r="5" fill="${SEV[flag.severity]}"/>
  <text class="flag" x="98" y="${flagsTop + i * 38}">${escapeXml(truncate(flag.title, 68))}</text>`,
    )
    .join("")}

  <text class="brand" x="72" y="${H - 42}">Explain My Policy</text>
  <text class="foot" x="${W - 72}" y="${H - 42}" text-anchor="end">Informational only · not insurance advice</text>
</svg>`;
}

function truncate(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1)}…`;
}

/** Rasterise the SVG to a PNG blob at 2× for retina-sharp posting. */
export async function renderShareCardPng(report: PolicyReport, scale = 2): Promise<Blob> {
  const svg = await buildShareCardSvg(report);
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));

  try {
    const image = new Image();
    image.decoding = "sync";
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("Could not rasterise the share card."));
      image.src = url;
    });

    const canvas = document.createElement("canvas");
    canvas.width = W * scale;
    canvas.height = H * scale;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas is unavailable in this browser.");
    ctx.scale(scale, scale);
    ctx.drawImage(image, 0, 0, W, H);

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error("Could not encode the image."))),
        "image/png",
      );
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}
