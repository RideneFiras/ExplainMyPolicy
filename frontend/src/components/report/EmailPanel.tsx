import { useState } from "react";
import { api, ApiError } from "../../lib/api";
import { Notice, Spinner } from "../ui";

/**
 * The only way back into a report after a cleared browser.
 *
 * Framed as recovery rather than marketing, because that's what it is — there
 * is no list, no second email, nothing to unsubscribe from.
 */
export function EmailPanel({
  documentId,
  accessToken,
}: {
  documentId: string;
  accessToken: string;
}) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const address = email.trim();
    if (!address || busy) return;

    setBusy(true);
    setError(null);
    try {
      const res = await api.emailReport(documentId, accessToken, address);
      setSent(res.message);
      setEmail("");
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Couldn't send that. Try again in a moment.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="no-print">
      <p className="mark">
        <span className="mark-no">§ 09</span>
        <span>Keep this report</span>
      </p>

      <div className="grid-2">
        <div>
          <p className="secondary" style={{ marginTop: 0 }}>
            This report lives at a private link stored in this browser. Clear your
            data or switch device and it's gone — there are no accounts, so we
            can't look it up for you. Email it to yourself and the link is safe.
          </p>

          {sent ? (
            <Notice>{sent} Check your spam folder if it doesn't arrive in a minute.</Notice>
          ) : (
            <form onSubmit={submit} className="stack" style={{ maxWidth: "26rem" }}>
              {error && <Notice tone="error">{error}</Notice>}
              <label htmlFor="deliver-email">Email address</label>
              <input
                id="deliver-email"
                type="text"
                inputMode="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                disabled={busy}
              />
              <button className="btn" type="submit" disabled={busy || email.trim().length < 5}>
                {busy && <Spinner />}
                {busy ? "Sending…" : "Email me this report"}
              </button>
              <p className="tiny muted" style={{ margin: 0 }}>
                One email, containing the link. We don't send anything else and there's
                no list to join.
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
