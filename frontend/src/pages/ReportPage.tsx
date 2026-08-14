import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { api, ApiError } from "../lib/api";
import { formatDateTime, resolveAccessToken, walletStore } from "../lib/storage";
import type { QaMessage, ReportResult } from "../lib/types";
import { AskPanel } from "../components/report/AskPanel";
import { EmailPanel } from "../components/report/EmailPanel";
import { ReportView } from "../components/report/ReportView";
import { ExportBar } from "../export/ExportBar";
import { Notice, Spinner } from "../components/ui";

export function ReportPage() {
  const { documentId = "" } = useParams();
  const [params] = useSearchParams();
  const [result, setResult] = useState<ReportResult | null>(null);
  const [history, setHistory] = useState<QaMessage[]>([]);
  const [error, setError] = useState<string | null>(null);

  const accessToken = resolveAccessToken(documentId, params.get("token"));

  useEffect(() => {
    if (!accessToken) {
      setError(
        "This report link isn't available in this browser. Report links are stored " +
          "locally — open the original link, or contact support with your receipt.",
      );
      return;
    }

    let cancelled = false;

    api
      .report(documentId, accessToken)
      .then(async (res) => {
        if (cancelled) return;
        setResult(res);
        api.track("report_viewed", {}, { documentId, walletToken: walletStore.get() });
        const messages = await api.questions(documentId, accessToken).catch(() => []);
        if (!cancelled) setHistory(messages);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof ApiError ? err.message : "Couldn't load this report. Try refreshing.",
        );
      });

    return () => {
      cancelled = true;
    };
  }, [documentId, accessToken]);

  if (error) {
    return (
      <div className="container-narrow stack">
        <Notice tone="error">{error}</Notice>
        <p>
          <Link to="/upload">Upload another policy</Link>
        </p>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="container-narrow center stack">
        <Spinner large />
        <p className="muted">Loading your report…</p>
      </div>
    );
  }

  return (
    <>
      <ReportView
        result={result}
        toolbarSlot={<ExportBar result={result} />}
        footerSlot={
          accessToken ? (
            <>
              {result.qa_messages_allowed > 0 && (
                <section>
                  <AskPanel
                    documentId={documentId}
                    accessToken={accessToken}
                    initialHistory={history}
                    used={result.qa_messages_used}
                    allowed={result.qa_messages_allowed}
                  />
                </section>
              )}
              <section>
                <EmailPanel documentId={documentId} accessToken={accessToken} />
              </section>
            </>
          ) : null
        }
      />
      <div className="container">
        <p className="tiny muted">
          Generated {formatDateTime(result.generated_at)} · model {result.model} ·
          extraction confidence {(result.confidence * 100).toFixed(0)}%
        </p>
      </div>
    </>
  );
}
