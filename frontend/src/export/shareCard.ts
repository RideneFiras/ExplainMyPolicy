/**
 * The share card: one 1200×630 image carrying the headline finding.
 *
 * Built as an SVG string and painted to a canvas — no extra dependency, and no
 * headless browser. Fonts are inlined as data URIs before rasterising, because
 * an SVG drawn into a canvas cannot reach out for a webfont: without that step
 * the card silently falls back to a system serif.
 */

import display800 from "@fontsource/archivo/files/archivo-latin-800-normal.woff?url";
import body400 from "@fontsource/public-sans/files/public-sans-latin-400-normal.woff?url";
import mono500 from "@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff?url";

import { headline as buildHeadline } from "../lib/insights";
import { formatMoney } from "../lib/storage";
import type { PolicyReport, Severity } from "../lib/types";

const W = 1200;
const H = 630;

const PAPER = "#fbfcfd";
const INK = "#0d1a21";
const INK_45 = "#6f7f88";
const RULE = "#d3d9df";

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

  const [display, body, mono] = await Promise.all([
    fontDataUri(display800),
    fontDataUri(body400),
    fontDataUri(mono500),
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
  /* Archivo at 168px has a tall cap height — the figure needs clearance
     under the kicker or the dollar sign's ascender touches it. */
  const valueTop = kickerY + (isNumber ? 172 : 84);
  const detailTop = valueTop + (isNumber ? 66 : valueLines.length * valueLead + 8);
  const ruleY = detailTop + (detailLines.length - 1) * 36 + 54;
  const flagsTop = ruleY + 40;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <style>
      @font-face { font-family: "D"; src: url("${display}") format("woff"); font-weight: 800; }
      @font-face { font-family: "B"; src: url("${body}") format("woff"); font-weight: 400; }
      @font-face { font-family: "M"; src: url("${mono}") format("woff"); font-weight: 500; }
      .kicker { font-family: "M"; font-size: 24px; fill: ${INK_45}; letter-spacing: 0.02em; }
      .value  { font-family: "D"; font-size: ${valueSize}px; font-weight: 800; fill: ${SEV[lead.severity]}; letter-spacing: -0.045em; }
      .detail { font-family: "B"; font-size: 26px; fill: #41525b; }
      .flag   { font-family: "B"; font-size: 21px; fill: ${INK}; }
      .brand  { font-family: "D"; font-size: 21px; font-weight: 800; fill: ${INK}; letter-spacing: -0.03em; }
      .foot   { font-family: "M"; font-size: 15px; fill: ${INK_45}; }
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
