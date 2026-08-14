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
    body: "Limits drawn to scale, the deductibles you didn't know applied, and every exclusion ranked by what it could cost you.",
  },
];

export function LandingPage() {
  const [packs, setPacks] = useState<Pack[]>([]);
  const [pricingFailed, setPricingFailed] = useState(false);

  useEffect(() => {
    api.track("landing_view", {}, { walletToken: walletStore.get() });
    api.packs()
      .then((res) => setPacks(res.packs))
      .catch(() => setPricingFailed(true));
  }, []);

  return (
    <div className="stack-lg">
      <section className="band">
        <div className="container stack">
        <p className="code">Form HO-3 · Form HO-5 · Auto · Renters · Health</p>
        <h1 style={{ maxWidth: "16ch" }}>Your policy says more than you were told</h1>
        <p className="lede measure">
          Upload the PDF. Get back the deductible that isn't the one on your
          declarations page, the limit that collapses for the thing you care about, and
          every clause ranked by what it could cost you.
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
        </div>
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
        <p className="mark"><span className="mark-no">§ 01</span><span>What's in a report</span></p>
        <div className="grid-2">
          <Card className="stack">
            <h3>The deductible you didn't know about</h3>
            <p className="small secondary" style={{ margin: 0 }}>
              Most home policies carry a second deductible for wind and hail, written as
              a percentage. We work out the cash figure — it's often seven times the one
              on the front page.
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
            <h3>Where your limit collapses</h3>
            <p className="small secondary" style={{ margin: 0 }}>
              A $192,500 contents limit can cap jewellery at $1,500 and cash at $200. We
              pull every sub-limit out of the schedule and show the drop.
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

      <section className="band" id="pricing">
        <div className="container">
        <p className="mark"><span className="mark-no">§ 02</span><span>Pricing</span></p>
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
          {packs.length === 0 && (
            <Card className="muted small">
              {pricingFailed
                ? "We couldn't load prices just now. Refresh, or head to the upload page — you'll see the price before you pay."
                : "Loading pricing…"}
            </Card>
          )}
        </div>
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
