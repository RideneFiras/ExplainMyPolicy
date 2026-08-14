import { useState } from "react";
import { api, ApiError } from "../../lib/api";
import type { QaMessage } from "../../lib/types";
import { Card, Notice, Spinner } from "../ui";

interface Props {
  documentId: string;
  accessToken: string;
  initialHistory: QaMessage[];
  used: number;
  allowed: number;
}

export function AskPanel({ documentId, accessToken, initialHistory, used, allowed }: Props) {
  const [history, setHistory] = useState<QaMessage[]>(initialHistory);
  const [asked, setAsked] = useState(used);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const remaining = Math.max(0, allowed - asked);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = question.trim();
    if (trimmed.length < 3 || busy || remaining === 0) return;

    setBusy(true);
    setError(null);
    try {
      const answer = await api.ask(documentId, accessToken, trimmed);
      setHistory(answer.history);
      setAsked(answer.messages_used);
      setQuestion("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't get an answer. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="no-print">
      <div className="spread">
        <h3 style={{ margin: 0 }}>Ask about this policy</h3>
        <span className="tiny muted num">
          {remaining} of {allowed} questions left
        </span>
      </div>
      <p className="small secondary">
        Answered from the report above, not from your original PDF.
      </p>

      {history.length > 0 && (
        <div className="qa-thread" style={{ marginBottom: "1rem" }}>
          {history.map((message, i) => (
            <div className={`qa-msg ${message.role}`} key={`${message.created_at}-${i}`}>
              <div className="who">{message.role === "user" ? "You" : "Explain My Policy"}</div>
              {message.content}
            </div>
          ))}
        </div>
      )}

      {error && (
        <div style={{ marginBottom: "0.75rem" }}>
          <Notice tone="error">{error}</Notice>
        </div>
      )}

      {remaining === 0 ? (
        <p className="small muted" style={{ margin: 0 }}>
          You've used all the follow-up questions included with this report.
        </p>
      ) : (
        <form onSubmit={submit} className="stack">
          <textarea
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="e.g. Am I covered if a tree falls on my garage?"
            maxLength={600}
            disabled={busy}
          />
          <button className="btn" type="submit" disabled={busy || question.trim().length < 3}>
            {busy && <Spinner />} {busy ? "Thinking…" : "Ask"}
          </button>
        </form>
      )}
    </Card>
  );
}
