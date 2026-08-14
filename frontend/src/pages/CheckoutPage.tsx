import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { api, ApiError } from "../lib/api";
import { formatPrice, reportStore, walletStore } from "../lib/storage";
import type { Pack } from "../lib/types";
import { Card, Notice, Spinner } from "../components/ui";

export function CheckoutPage() {
  const { documentId = "" } = useParams();
  const [params] = useSearchParams();
  const [packs, setPacks] = useState<Pack[]>([]);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cancelled = params.get("cancelled") === "1";
  const filename = reportStore.all().find((r) => r.documentId === documentId)?.filename;

  useEffect(() => {
    api.packs().then((res) => setPacks(res.packs)).catch(() =>
      setError("Couldn't load pricing. Refresh and try again."),
    );
  }, []);

  async function buy(pack: Pack) {
    setBusyKey(pack.key);
    setError(null);
    try {
      const res = await api.checkout({
        pack_key: pack.key,
        document_id: documentId,
        wallet_token: walletStore.get(),
      });
      walletStore.set(res.wallet_token);
      window.location.href = res.checkout_url;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't start checkout. Try again.");
      setBusyKey(null);
    }
  }

  return (
    <div className="container-narrow stack-lg">
      <div>
        <h1>Choose how many reports</h1>
        <p className="secondary measure">
          {filename ? (
            <>
              <strong>{filename}</strong> is uploaded and ready.{" "}
            </>
          ) : (
            "Your policy is uploaded and ready. "
          )}
          One credit generates one full report. Credits don't expire and there's no
          subscription.
        </p>
      </div>

      {cancelled && (
        <Notice>
          Checkout was cancelled — nothing was charged. Your upload is still here.
        </Notice>
      )}
      {error && <Notice tone="error">{error}</Notice>}

      <div className="pack-grid">
        {packs.map((pack) => (
          <Card key={pack.key} className={`pack${pack.key === "pack3" ? " is-best" : ""}`}>
            {pack.key === "pack3" && <span className="pack-tag">Most popular</span>}
            <strong>{pack.label}</strong>
            <span className="price num">{formatPrice(pack.amount_cents, pack.currency)}</span>
            <span className="small muted">
              {pack.credits > 1
                ? `${formatPrice(pack.per_report_cents, pack.currency)} per report`
                : "One-time payment"}
            </span>
            <button
              className={`btn btn-block${pack.key === "pack3" ? "" : " btn-secondary"}`}
              style={{ marginTop: "1rem" }}
              onClick={() => buy(pack)}
              disabled={busyKey !== null}
            >
              {busyKey === pack.key && <Spinner />}
              {busyKey === pack.key ? "Redirecting…" : "Continue to payment"}
            </button>
          </Card>
        ))}
        {packs.length === 0 && !error && (
          <Card className="row muted small">
            <Spinner /> Loading pricing…
          </Card>
        )}
      </div>

      <Card className="stack">
        <h3 style={{ margin: 0, fontSize: "0.95rem" }}>Before you pay</h3>
        <ul className="small secondary" style={{ margin: 0, paddingLeft: "1.2rem" }}>
          <li>Payment is handled by Stripe. We never see your card details.</li>
          <li>
            There are no accounts — your credits and report links live in this browser.
            Bookmark your report when it's ready, or you'll lose the link if you clear
            site data.
          </li>
          <li>
            If we can't read your document reliably, your credit is automatically
            refunded.
          </li>
        </ul>
      </Card>
    </div>
  );
}
