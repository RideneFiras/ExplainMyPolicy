import { useCallback, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, ApiError } from "../lib/api";
import { reportStore, walletStore } from "../lib/storage";
import { Card, Notice, Spinner } from "../components/ui";

const POLICY_TYPES = ["home", "auto", "renters", "health", "travel", "umbrella", "other"];
const MAX_MB = 32;

export function UploadPage() {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [hint, setHint] = useState("");
  const [retain, setRetain] = useState(false);
  const [deliverTo, setDeliverTo] = useState("");
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pick = useCallback((chosen: File | null | undefined) => {
    if (!chosen) return;
    if (!chosen.name.toLowerCase().endsWith(".pdf") && chosen.type !== "application/pdf") {
      setError("That's not a PDF. Export or download your policy as a PDF and try again.");
      return;
    }
    if (chosen.size > MAX_MB * 1024 * 1024) {
      setError(`That file is ${(chosen.size / 1024 / 1024).toFixed(1)}MB — the limit is ${MAX_MB}MB.`);
      return;
    }
    setError(null);
    setFile(chosen);
  }, []);

  async function submit() {
    if (!file || busy) return;
    setBusy(true);
    setError(null);

    const walletToken = walletStore.get();
    api.track("upload_started", { size: file.size }, { walletToken });

    try {
      const result = await api.upload({
        file,
        walletToken,
        policyTypeHint: hint || undefined,
        retainFile: retain,
        deliverTo: deliverTo.trim() || undefined,
      });

      walletStore.set(result.wallet_token);
      reportStore.save({
        documentId: result.document_id,
        accessToken: result.access_token,
        filename: result.filename,
      });

      if (result.credits > 0) {
        // Already has credits — spend one and go straight to processing.
        await api.startReport(result.document_id, result.access_token, result.wallet_token);
        navigate(`/processing/${result.document_id}`);
      } else {
        navigate(`/checkout/${result.document_id}`);
      }
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Upload failed. Check your connection and try again.",
      );
      setBusy(false);
    }
  }

  return (
    <div className="container-narrow stack-lg">
      <div>
        <h1>Upload your policy</h1>
        <p className="secondary measure">
          A PDF of the full policy document works best — the declarations page alone
          won't include the exclusions, which is usually where the surprises are.
        </p>
      </div>

      {error && <Notice tone="error">{error}</Notice>}

      <div
        className={`dropzone${dragging ? " is-active" : ""}`}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          pick(e.dataTransfer.files?.[0]);
        }}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
        }}
      >
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          onChange={(e) => pick(e.target.files?.[0])}
        />
        {file ? (
          <>
            <strong>{file.name}</strong>
            <p className="small muted" style={{ margin: "0.35rem 0 0" }}>
              {(file.size / 1024 / 1024).toFixed(1)}MB · click to choose a different file
            </p>
          </>
        ) : (
          <>
            <strong>Drop your policy PDF here</strong>
            <p className="small muted" style={{ margin: "0.35rem 0 0" }}>
              or click to browse · PDF only, up to {MAX_MB}MB
            </p>
          </>
        )}
      </div>

      <Card className="stack">
        <div>
          <label htmlFor="hint">What kind of policy is this? (optional)</label>
          <select
            id="hint"
            value={hint}
            onChange={(e) => setHint(e.target.value)}
            style={{ marginTop: "0.35rem" }}
          >
            <option value="">Let the tool work it out</option>
            {POLICY_TYPES.map((type) => (
              <option key={type} value={type}>
                {type[0].toUpperCase() + type.slice(1)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="deliver">Email me the report when it's ready (optional)</label>
          <input
            id="deliver"
            type="text"
            inputMode="email"
            autoComplete="email"
            value={deliverTo}
            onChange={(e) => setDeliverTo(e.target.value)}
            placeholder="you@example.com"
            style={{ marginTop: "0.35rem" }}
          />
          <p className="tiny muted" style={{ margin: "0.4rem 0 0" }}>
            Your report link is stored in this browser only. An email is the only way
            back to it if you clear your data or switch device. One email, no list.
          </p>
        </div>

        <label className="checkbox">
          <input type="checkbox" checked={retain} onChange={(e) => setRetain(e.target.checked)} />
          <span>
            Keep my PDF on file after the report is generated.
            <span className="muted">
              {" "}
              Off by default — we delete it as soon as your report exists. Turning this on
              lets support re-run the report if something looks wrong.
            </span>
          </span>
        </label>
      </Card>

      <button className="btn btn-lg btn-block" onClick={submit} disabled={!file || busy}>
        {busy && <Spinner />} {busy ? "Uploading…" : "Continue"}
      </button>

      <p className="tiny muted center">
        You'll see the price before you pay. Nothing is charged until you check out.
      </p>
    </div>
  );
}
