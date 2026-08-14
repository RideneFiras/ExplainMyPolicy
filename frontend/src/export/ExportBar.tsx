import { useState } from "react";
import type { ReportResult } from "../lib/types";
import { Spinner } from "../components/ui";

/**
 * Both exports are heavy — the PDF renderer alone is most of what it costs to
 * load — so neither is pulled in until someone actually clicks.
 */

type Job = "pdf" | "png" | null;

function download(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Revoking immediately can cancel the download in Safari.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

function slug(result: ReportResult): string {
  const base = `${result.report.policy_type}-policy-report`;
  return base.replace(/[^a-z0-9-]/gi, "-").toLowerCase();
}

export function ExportBar({ result }: { result: ReportResult }) {
  const [busy, setBusy] = useState<Job>(null);
  const [error, setError] = useState<string | null>(null);

  async function exportPdf() {
    setBusy("pdf");
    setError(null);
    try {
      const [{ pdf }, { PolicyPdf }] = await Promise.all([
        import("@react-pdf/renderer"),
        import("./PolicyPdf"),
      ]);
      const blob = await pdf(<PolicyPdf result={result} />).toBlob();
      download(blob, `${slug(result)}.pdf`);
    } catch (err) {
      console.error(err);
      setError("Couldn't build the PDF. Try again, or use your browser's print option.");
    } finally {
      setBusy(null);
    }
  }

  async function exportPng() {
    setBusy("png");
    setError(null);
    try {
      const { renderShareCardPng } = await import("./shareCard");
      const blob = await renderShareCardPng(result.report);
      download(blob, `${slug(result)}-card.png`);
    } catch (err) {
      console.error(err);
      setError("Couldn't build the image.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="no-print">
      <div className="row">
        <button className="btn btn-secondary btn-sm" onClick={exportPdf} disabled={busy !== null}>
          {busy === "pdf" && <Spinner />}
          {busy === "pdf" ? "Building…" : "Download PDF"}
        </button>
        <button className="btn btn-ghost btn-sm" onClick={exportPng} disabled={busy !== null}>
          {busy === "png" && <Spinner />}
          {busy === "png" ? "Building…" : "Share image"}
        </button>
      </div>
      {error && (
        <p className="tiny" style={{ color: "var(--sev-red)", margin: "0.5rem 0 0" }}>
          {error}
        </p>
      )}
    </div>
  );
}
