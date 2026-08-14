import { Suspense, lazy } from "react";
import { Link, Route, Routes } from "react-router-dom";
import { CheckoutPage } from "./pages/CheckoutPage";
import { CreditsPage } from "./pages/CreditsPage";
import { LandingPage } from "./pages/LandingPage";
import { LegalPage, PrivacyPage } from "./pages/LegalPages";
import { ProcessingPage } from "./pages/ProcessingPage";
import { UploadPage } from "./pages/UploadPage";
import { Spinner } from "./components/ui";
import { ErrorBoundary } from "./components/ErrorBoundary";

// The charting library is most of the bundle and only the report and admin
// pages need it — keep it off the landing page's critical path.
const ReportPage = lazy(() =>
  import("./pages/ReportPage").then((m) => ({ default: m.ReportPage })),
);
const AdminPage = lazy(() =>
  import("./pages/AdminPage").then((m) => ({ default: m.AdminPage })),
);
const SamplePage = lazy(() =>
  import("./pages/SamplePage").then((m) => ({ default: m.SamplePage })),
);

function Header() {
  return (
    <header className="site-header no-print">
      <div className="container">
        <Link to="/" className="brand">
          <span className="brand-mark">Explain My Policy</span>
          <span className="brand-sub">Dec. page, decoded</span>
        </Link>
        <nav className="row small">
          <Link to="/#pricing">Pricing</Link>
          <Link to="/upload" className="btn btn-secondary">
            Upload a policy
          </Link>
        </nav>
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer className="site-footer no-print">
      <div className="container stack">
        <p style={{ margin: 0 }}>
          <strong>Informational only.</strong> Explain My Policy is an automated summary
          tool. It is not insurance advice, legal advice, or a coverage determination,
          and it doesn't create a relationship with any insurer or broker. AI makes
          mistakes — check anything that matters against your policy documents.
        </p>
        <div className="row">
          <Link to="/legal">Terms &amp; disclaimer</Link>
          <Link to="/privacy">Privacy</Link>
        </div>
      </div>
    </footer>
  );
}

export default function App() {
  return (
    <div className="shell">
      <Header />
      <main>
        <ErrorBoundary>
        <Suspense
          fallback={
            <div className="container-narrow center">
              <Spinner large />
            </div>
          }
        >
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/upload" element={<UploadPage />} />
          <Route path="/checkout/:documentId" element={<CheckoutPage />} />
          <Route path="/processing/:documentId" element={<ProcessingPage />} />
          <Route path="/report/:documentId" element={<ReportPage />} />
          <Route path="/sample" element={<SamplePage />} />
          <Route path="/credits" element={<CreditsPage />} />
          <Route path="/pricing" element={<LandingPage />} />
          <Route path="/legal" element={<LegalPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route
            path="*"
            element={
              <div className="container-narrow center stack">
                <h1>Page not found</h1>
                <p>
                  <Link to="/">Back to the start</Link>
                </p>
              </div>
            }
          />
        </Routes>
        </Suspense>
        </ErrorBoundary>
      </main>
      <Footer />
    </div>
  );
}
