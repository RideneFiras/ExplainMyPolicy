import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { api } from "../lib/api";
import { resolveAccessToken, walletStore } from "../lib/storage";
import type { DocumentStatus } from "../lib/types";
import { Card, Notice, Spinner } from "../components/ui";

const STAGE_COPY: Record<DocumentStatus, string> = {
  awaiting_payment: "Waiting for payment to clear…",
  queued: "Queued — starting shortly…",
  processing: "Reading your policy…",
  complete: "Done.",
  needs_review: "Flagged for review.",
  failed: "Couldn't generate this report.",
};

const POLL_MS = 2500;
const MAX_POLLS = 160; // ~7 minutes, generous for a cold-started free-tier backend

export function ProcessingPage() {
  const { documentId = "" } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();

  const [status, setStatus] = useState<DocumentStatus>("queued");
  const [message, setMessage] = useState<string | null>(null);
  const [fatal, setFatal] = useState<string | null>(null);
  const [slow, setSlow] = useState(false);
  const polls = useRef(0);

  const sessionId = params.get("session_id");
  const accessToken = resolveAccessToken(documentId, params.get("token"));

  useEffect(() => {
    if (!accessToken) {
      setFatal(
        "We can't find the link to this report in this browser. If you opened it in a " +
          "different browser or cleared site data, the link is gone — contact support " +
          "with your payment receipt.",
      );
      return;
    }

    let cancelled = false;

    // If we came back from Stripe, confirm the session directly. The webhook is
    // authoritative, but on a cold-started free-tier backend it can land after
    // the user is already looking at this page. Both paths are idempotent.
    async function confirmIfNeeded() {
      if (!sessionId) return;
      try {
        const res = await api.confirmCheckout(sessionId, walletStore.get());
        if (res.wallet_token) walletStore.set(res.wallet_token);
      } catch {
        /* the webhook will handle it; polling will pick up the result */
      }
    }

    async function poll() {
      if (cancelled) return;
      polls.current += 1;

      try {
        const res = await api.documentStatus(documentId, accessToken!);
        if (cancelled) return;

        setStatus(res.status);
        setMessage(res.error_message);

        if (res.report_ready) {
          navigate(`/report/${documentId}`, { replace: true });
          return;
        }
        if (res.status === "failed") return;
        if (res.status === "awaiting_payment" && polls.current > 12) {
          // Payment hasn't landed after ~30s — retry the confirm once.
          await confirmIfNeeded();
        }
      } catch {
        /* transient — keep polling */
      }

      if (polls.current === 24) setSlow(true);
      if (polls.current < MAX_POLLS && !cancelled) {
        setTimeout(poll, POLL_MS);
      } else if (!cancelled) {
        setFatal(
          "This is taking much longer than usual. Your credit hasn't been used if the " +
            "report never appears — come back to this link in a few minutes.",
        );
      }
    }

    confirmIfNeeded().then(poll);
    return () => {
      cancelled = true;
    };
  }, [documentId, accessToken, sessionId, navigate]);

  if (fatal) {
    return (
      <div className="container-narrow stack">
        <Notice tone="error">{fatal}</Notice>
        <p>
          <Link to="/upload">Start over</Link>
        </p>
      </div>
    );
  }

  const failed = status === "failed";

  return (
    <div className="container-narrow stack-lg">
      <Card className="center stack">
        {!failed && <Spinner large />}
        <h1 style={{ fontSize: "1.5rem", marginTop: "0.75rem" }}>
          {failed ? "We couldn't read this one" : "Building your report"}
        </h1>
        <p className="secondary" style={{ margin: 0 }}>
          {message ?? STAGE_COPY[status]}
        </p>

        {!failed && (
          <p className="small muted" style={{ margin: 0 }}>
            Most policies take 30–90 seconds. Longer documents take longer — you can leave
            this page open.
          </p>
        )}

        {slow && !failed && (
          <p className="small muted" style={{ margin: 0 }}>
            Still going. The server sleeps when it's idle, so the first request after a
            quiet spell takes an extra minute to wake up.
          </p>
        )}

        {failed && (
          <div className="row" style={{ justifyContent: "center", marginTop: "0.5rem" }}>
            <Link to="/upload" className="btn">
              Try a different file
            </Link>
          </div>
        )}
      </Card>

      {!failed && (
        <p className="tiny muted center">
          Keep this tab's link — it's how you get back to your report.
        </p>
      )}
    </div>
  );
}
