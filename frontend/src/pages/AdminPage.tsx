import { useCallback, useEffect, useState } from "react";
import { Card, Badge, Notice, Spinner } from "../components/ui";

/**
 * Admin dashboard. The token is kept in sessionStorage only — it is a
 * full-access credential, so it should not survive the tab.
 */

const BASE = import.meta.env.VITE_API_URL ?? "http://localhost:8000";
const TOKEN_KEY = "emp.admin_token";

interface Metrics {
  window_days: number;
  reports_generated: number;
  purchases: number;
  credits_sold: number;
  revenue_gross_cents: number;
  stripe_fees_cents: number;
  revenue_net_cents: number;
  api_cost_usd: number;
  avg_cost_per_report_usd: number;
  gross_margin_cents: number;
  extraction_success_rate: number | null;
  flagged_for_review: number;
  landing_to_purchase_rate: number | null;
  reports_per_day: Record<string, number>;
  funnel: Record<string, number>;
}

interface DocRow {
  id: string;
  filename: string;
  status: string;
  page_count: number | null;
  attempts: number;
  error_code: string | null;
  credit_charged: boolean;
  created_at: string;
}

const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;

export function AdminPage() {
  const [token, setToken] = useState(() => sessionStorage.getItem(TOKEN_KEY) ?? "");
  const [authed, setAuthed] = useState(false);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [docs, setDocs] = useState<DocRow[]>([]);
  const [filter, setFilter] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const call = useCallback(
    async <T,>(path: string, init?: RequestInit): Promise<T> => {
      const res = await fetch(`${BASE}/api/admin${path}`, {
        ...init,
        headers: { "X-Admin-Token": token, ...(init?.headers ?? {}) },
      });
      if (!res.ok) throw new Error(res.status === 401 ? "Invalid admin token." : `Failed (${res.status})`);
      return (await res.json()) as T;
    },
    [token],
  );

  const load = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const [m, d] = await Promise.all([
        call<Metrics>("/metrics?days=30"),
        call<{ documents: DocRow[] }>(
          `/documents?limit=50${filter ? `&status_filter=${filter}` : ""}`,
        ),
      ]);
      setMetrics(m);
      setDocs(d.documents);
      setAuthed(true);
      sessionStorage.setItem(TOKEN_KEY, token);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load.");
      setAuthed(false);
    } finally {
      setBusy(false);
    }
  }, [call, filter, token]);

  useEffect(() => {
    if (token && !authed) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (authed) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  async function action(path: string) {
    try {
      await call(path, { method: "POST" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    }
  }

  if (!authed) {
    return (
      <div className="container-narrow stack">
        <h1>Admin</h1>
        {error && <Notice tone="error">{error}</Notice>}
        <Card className="stack">
          <label htmlFor="token">Admin token</label>
          <input
            id="token"
            type="text"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && load()}
            autoComplete="off"
          />
          <button className="btn" onClick={load} disabled={!token || busy}>
            {busy && <Spinner />} Sign in
          </button>
        </Card>
      </div>
    );
  }

  return (
    <div className="container stack-lg">
      <div className="spread">
        <h1 style={{ margin: 0 }}>Admin</h1>
        <button className="btn btn-secondary" onClick={load} disabled={busy}>
          {busy && <Spinner />} Refresh
        </button>
      </div>

      {error && <Notice tone="error">{error}</Notice>}

      {metrics && (
        <>
          <section>
            <h2 style={{ fontSize: "1.1rem" }}>Last {metrics.window_days} days</h2>
            <div className="grid-3">
              <Card className="stat">
                <span className="stat-value num">{metrics.reports_generated}</span>
                <span className="stat-label">Reports</span>
              </Card>
              <Card className="stat">
                <span className="stat-value num">{money(metrics.revenue_net_cents)}</span>
                <span className="stat-label">Revenue after Stripe fees</span>
              </Card>
              <Card className="stat">
                <span className="stat-value num">${metrics.api_cost_usd.toFixed(2)}</span>
                <span className="stat-label">Claude API cost</span>
              </Card>
              <Card className="stat">
                <span className="stat-value num">
                  ${metrics.avg_cost_per_report_usd.toFixed(3)}
                </span>
                <span className="stat-label">Avg cost per report</span>
              </Card>
              <Card className="stat">
                <span className="stat-value num">{money(metrics.gross_margin_cents)}</span>
                <span className="stat-label">Gross margin</span>
              </Card>
              <Card className="stat">
                <span className="stat-value num">
                  {metrics.landing_to_purchase_rate == null
                    ? "—"
                    : `${(metrics.landing_to_purchase_rate * 100).toFixed(1)}%`}
                </span>
                <span className="stat-label">Landing → purchase</span>
              </Card>
              <Card className="stat">
                <span className="stat-value num">
                  {metrics.extraction_success_rate == null
                    ? "—"
                    : `${(metrics.extraction_success_rate * 100).toFixed(0)}%`}
                </span>
                <span className="stat-label">Extraction success rate</span>
              </Card>
              <Card className="stat">
                <span className="stat-value num">{metrics.flagged_for_review}</span>
                <span className="stat-label">Flagged for review</span>
              </Card>
              <Card className="stat">
                <span className="stat-value num">{metrics.credits_sold}</span>
                <span className="stat-label">Credits sold</span>
              </Card>
            </div>
          </section>

          <section>
            <Card>
              <h3 style={{ marginTop: 0, fontSize: "0.95rem" }}>Funnel</h3>
              <div className="table-scroll">
                <table className="data admin-table">
                  <tbody>
                    {Object.entries(metrics.funnel).map(([name, count]) => (
                      <tr key={name}>
                        <th scope="row">{name.replace(/_/g, " ")}</th>
                        <td className="num">{count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </section>
        </>
      )}

      <section className="stack">
        <div className="spread">
          <h2 style={{ margin: 0, fontSize: "1.1rem" }}>Documents</h2>
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            style={{ width: "auto" }}
          >
            <option value="">All statuses</option>
            <option value="needs_review">Needs review</option>
            <option value="failed">Failed</option>
            <option value="complete">Complete</option>
            <option value="processing">Processing</option>
            <option value="awaiting_payment">Awaiting payment</option>
          </select>
        </div>

        <Card className="panel panel-flush">
          <div className="table-scroll">
            <table className="data admin-table">
              <thead>
                <tr>
                  <th>File</th>
                  <th>Status</th>
                  <th>Pages</th>
                  <th>Attempts</th>
                  <th>Error</th>
                  <th>Credit</th>
                  <th>Created</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {docs.map((doc) => (
                  <tr key={doc.id}>
                    <td title={doc.id}>{doc.filename}</td>
                    <td>
                      <Badge
                        tone={
                          doc.status === "failed" || doc.status === "needs_review"
                            ? "red"
                            : doc.status === "complete"
                              ? "green"
                              : undefined
                        }
                      >
                        {doc.status.replace(/_/g, " ")}
                      </Badge>
                    </td>
                    <td className="num">{doc.page_count ?? "—"}</td>
                    <td className="num">{doc.attempts}</td>
                    <td className="muted">{doc.error_code ?? "—"}</td>
                    <td>{doc.credit_charged ? "charged" : "—"}</td>
                    <td className="muted">{new Date(doc.created_at).toLocaleDateString()}</td>
                    <td>
                      <div className="row" style={{ gap: "0.35rem" }}>
                        <button
                          className="btn btn-ghost small"
                          onClick={() => action(`/documents/${doc.id}/reprocess`)}
                        >
                          Re-run
                        </button>
                        {doc.credit_charged && (
                          <button
                            className="btn btn-ghost small"
                            onClick={() => action(`/documents/${doc.id}/refund`)}
                          >
                            Refund
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {docs.length === 0 && (
                  <tr>
                    <td colSpan={8} className="muted">
                      Nothing here.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </section>
    </div>
  );
}
