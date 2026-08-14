import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../lib/api";
import { formatDate, reportStore, walletStore } from "../lib/storage";
import { Card, Notice, Spinner } from "../components/ui";

export function CreditsPage() {
  const [params] = useSearchParams();
  const [credits, setCredits] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const sessionId = params.get("session_id");
  const saved = reportStore.all();

  useEffect(() => {
    async function load() {
      try {
        if (sessionId) {
          const res = await api.confirmCheckout(sessionId, walletStore.get());
          if (res.wallet_token) walletStore.set(res.wallet_token);
          setCredits(res.credits);
          if (!res.paid) {
            setError("This payment hasn't completed yet. Refresh in a moment.");
          }
          return;
        }
        const wallet = await api.wallet(walletStore.get());
        walletStore.set(wallet.wallet_token);
        setCredits(wallet.credits);
      } catch {
        setError("Couldn't read your credit balance. Refresh and try again.");
      }
    }
    load();
  }, [sessionId]);

  return (
    <div className="container-narrow stack-lg">
      <div>
        <h1>Your credits</h1>
        <p className="secondary measure">
          Credits live in this browser. They don't expire, but clearing site data loses
          them — there's no account to sign back into.
        </p>
      </div>

      {error && <Notice tone="warn">{error}</Notice>}

      <Card className="center stack">
        {credits === null ? (
          <Spinner large />
        ) : (
          <>
            <div className="stat" style={{ alignItems: "center" }}>
              <span className="stat-value num">{credits}</span>
              <span className="stat-label">{credits === 1 ? "credit" : "credits"} available</span>
            </div>
            <Link to="/upload" className="btn" style={{ marginTop: "0.5rem" }}>
              {credits > 0 ? "Analyse a policy" : "Upload a policy"}
            </Link>
          </>
        )}
      </Card>

      {saved.length > 0 && (
        <Card className="stack">
          <h3 style={{ margin: 0, fontSize: "1rem" }}>Reports in this browser</h3>
          <div className="table-scroll">
            <table className="data">
              <tbody>
                {saved.map((entry) => (
                  <tr key={entry.documentId}>
                    <td>{entry.filename}</td>
                    <td className="muted small">
                      {formatDate(entry.savedAt)}
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <Link to={`/report/${entry.documentId}`}>Open</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
