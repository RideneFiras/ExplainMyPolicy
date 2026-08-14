import { Component, type ErrorInfo, type ReactNode } from "react";

/**
 * Without this, one thrown render — or a chunk that fails to fetch after a
 * deploy, which is the common case — blanks the entire page. A user who has
 * just paid for a report should never see a white screen with no way forward.
 */

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("Unhandled render error:", error, info.componentStack);
  }

  render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;

    // A failed dynamic import usually means the deployed bundle moved under a
    // tab that was left open. Reloading fixes it; saying so saves a support email.
    const isStaleChunk = /dynamically imported module|Importing a module script failed/i.test(
      error.message,
    );

    return (
      <div className="container-narrow stack" style={{ paddingBlock: "4rem" }}>
        <h1>Something broke on this page</h1>
        <p className="secondary measure">
          {isStaleChunk
            ? "This page was updated while your tab was open, so part of it failed to load. A reload will fix it."
            : "Sorry — an error stopped this page from rendering. Your report and any credits are unaffected."}
        </p>
        <div className="row">
          <button className="btn" onClick={() => window.location.reload()}>
            Reload the page
          </button>
          <a className="btn btn-ghost" href="/">
            Back to the start
          </a>
        </div>
        <details className="tiny muted" style={{ marginTop: "1rem" }}>
          <summary style={{ cursor: "pointer" }}>Technical detail</summary>
          <pre style={{ whiteSpace: "pre-wrap", marginTop: "0.5rem" }}>{error.message}</pre>
        </details>
      </div>
    );
  }
}
