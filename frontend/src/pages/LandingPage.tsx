import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { formatPrice, walletStore } from "../lib/storage";
import type { Pack } from "../lib/types";
import { Card } from "../components/ui";

const STEPS = [
  {
    title: "Upload your policy PDF",
    body: "Home, auto, renters or health. No account, no email, no forms to fill in.",
  },
  {
    title: "Pay once",
    body: "One credit per report. No subscription, nothing to cancel later.",
  },
  {
    title: "Read what you actually bought",
    body: "Limits and deductibles as plain cards, exclusions ranked by how much they could cost you, and a summary in English.",
  },
];

export function LandingPage() {
  const [packs, setPacks] = useState<Pack[]>([]);

  useEffect(() => {
    api.track("landing_view", {}, { walletToken: walletStore.get() });
    api.packs().then((res) => setPacks(res.packs)).catch(() => undefined);
  }, []);

  return (
    <div className="stack-lg">
      <section className="container hero stack">
        <h1>Find out what your insurance policy actually says</h1>
        <p className="lede">
          Upload the PDF. Get back what's covered, what's excluded, and the clauses most
          likely to cost you money — in plain English, in about a minute.
        </p>
        <div className="row" style={{ justifyContent: "center", marginTop: "0.5rem" }}>
          <Link to="/upload" className="btn btn-lg">
            Upload your policy
          </Link>
          <Link to="/sample" className="btn btn-ghost btn-lg">
            See a sample report
          </Link>
        </div>
        <p className="small muted" style={{ marginTop: "0.25rem" }}>
          No account. Your PDF is deleted as soon as your report is generated.
        </p>
      </section>

      <section className="container">
        <div className="grid-3 steps">
          {STEPS.map((step, i) => (
            <Card key={step.title} className="stack">
              <div className="row">
                <span className="step-num">{i + 1}</span>
                <strong>{step.title}</strong>
              </div>
              <p className="small secondary" style={{ margin: 0 }}>
                {step.body}
              </p>
            </Card>
          ))}
        </div>
      </section>

      <section className="container">
        <h2>What's in a report</h2>
        <div className="grid-2">
          <Card className="stack">
            <h3>Covered vs excluded, at a glance</h3>
            <p className="small secondary" style={{ margin: 0 }}>
              A breakdown of every coverage the policy lists against the exclusions that
              limit them, so you can see the shape of the thing before reading a word.
            </p>
          </Card>
          <Card className="stack">
            <h3>Risk flags, ranked</h3>
            <p className="small secondary" style={{ margin: 0 }}>
              Every clause that could hurt you, sorted by how badly. High-impact ones are
              the exclusions people find out about at claim time.
            </p>
          </Card>
          <Card className="stack">
            <h3>Limits and deductibles as numbers</h3>
            <p className="small secondary" style={{ margin: 0 }}>
              What you're covered for and what you pay first, pulled off the declarations
              page into cards instead of a wall of tables.
            </p>
          </Card>
          <Card className="stack">
            <h3>Questions for your agent</h3>
            <p className="small secondary" style={{ margin: 0 }}>
              Specific questions tied to your actual document, so a five-minute call is
              worth making.
            </p>
          </Card>
        </div>
      </section>

      <section className="container" id="pricing">
        <h2>Pricing</h2>
        <p className="secondary measure">
          One credit, one report. Credits don't expire, and there's nothing recurring —
          buy a pack if you have more than one policy to check.
        </p>
        <div className="pack-grid" style={{ marginTop: "1.25rem" }}>
          {packs.map((pack) => (
            <Card key={pack.key} className={`pack${pack.key === "pack3" ? " is-best" : ""}`}>
              {pack.key === "pack3" && <span className="pack-tag">Most popular</span>}
              <strong>{pack.label}</strong>
              <span className="price num">{formatPrice(pack.amount_cents, pack.currency)}</span>
              <span className="small muted">
                {pack.credits > 1
                  ? `${formatPrice(pack.per_report_cents, pack.currency)} per report`
                  : "Single report"}
              </span>
              <Link to="/upload" className="btn btn-secondary btn-block" style={{ marginTop: "1rem" }}>
                Get started
              </Link>
            </Card>
          ))}
          {packs.length === 0 && <Card className="muted small">Loading pricing…</Card>}
        </div>
      </section>

      <section className="container">
        <Card className="stack">
          <h3>What this is not</h3>
          <p className="small secondary measure" style={{ margin: 0 }}>
            This is an automated reading of the document you upload. It's informational
            only — not insurance advice, not legal advice, and not a coverage
            determination. It can't tell you whether a specific claim would be paid, and
            it won't tell you what to buy. AI makes mistakes: anything that matters should
            be checked against your policy and confirmed with your insurer or a licensed
            adviser.
          </p>
        </Card>
      </section>
    </div>
  );
}
