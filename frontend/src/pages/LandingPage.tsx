import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BadgeCheck,
  FileSearch,
  Layers,
  Lock,
  Mail,
  Receipt,
  ShieldCheck,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { api } from "../lib/api";
import { formatPrice, walletStore } from "../lib/storage";
import type { Pack } from "../lib/types";
import { Button } from "../components/ui/button";
import { Shot, Tile } from "../components/ui/surface";
import { Card } from "../components/ui";

/**
 * The job of this page is to be believed, not to sell.
 *
 * A stranger is being asked to upload an insurance policy and pay by card. What
 * earns that is showing the real product, saying who is behind it, being
 * concrete about what happens to their document, and answering the suspicious
 * questions out loud rather than hoping they don't come up.
 */

/** Fill these in before launch — an anonymous site taking card payments is the
 *  single strongest scam signal there is. See § 05. */
const OPERATOR = {
  name: "[Your name]",
  role: "[Your role, e.g. software engineer]",
  location: "[City, country]",
  contact: "[you@your-domain]",
};

const PROMISES = [
  { icon: Trash2, text: "Your PDF is deleted once the report is ready" },
  { icon: Lock, text: "No account, no subscription, no marketing email" },
  { icon: ShieldCheck, text: "Card payments handled by Stripe — we never see them" },
  { icon: Receipt, text: "Can't read your document? Your credit comes straight back" },
];

const STEPS = [
  {
    icon: FileSearch,
    title: "Upload the PDF",
    body: "The whole policy, not just the declarations page — the exclusions are where the surprises live.",
  },
  {
    icon: Receipt,
    title: "Pay once",
    body: "One credit, one report. No subscription and nothing to cancel later.",
  },
  {
    icon: Layers,
    title: "Read what you bought",
    body: "Limits to scale, the deductible you didn't know applied, and every clause ranked by cost.",
  },
];

const FAQ = [
  {
    q: "What happens to my policy document?",
    a: "It's sent to Anthropic's API to generate your report, then deleted from our storage as soon as the report exists — unless you tick the box asking us to keep it. The report itself stays so your link keeps working. Your document is never used to train any model.",
  },
  {
    q: "Do I have to create an account?",
    a: "No. There's nothing to sign up for and no password. Your report lives at a private link, and because there's no account that link is the only way back to it — so we offer to email it to you, which is the sensible thing to do.",
  },
  {
    q: "What if the report gets something wrong?",
    a: "It might. This is a language model reading your document, and they make mistakes — confident ones. We run automated arithmetic and consistency checks on every extraction and show you a confidence score, but neither catches everything. Treat the report as a guide to what to check, never as a replacement for reading your policy.",
  },
  {
    q: "Is this insurance advice?",
    a: "No, and it legally can't be. We're not an insurer, a broker or an intermediary, we take no money from any insurer, and we won't tell you what to buy or whether a claim would be paid. This explains a document you already own.",
  },
  {
    q: "How do I know you'll actually deliver?",
    a: "You can read a complete sample report before spending anything. Payment goes through Stripe, so we never see your card details. And if the report fails or our checks say it's unreliable, your credit returns automatically without you having to ask.",
  },
];

export function LandingPage() {
  const [packs, setPacks] = useState<Pack[]>([]);
  const [pricingFailed, setPricingFailed] = useState(false);

  useEffect(() => {
    api.track("landing_view", {}, { walletToken: walletStore.get() });
    api
      .packs()
      .then((res) => setPacks(res.packs))
      .catch(() => setPricingFailed(true));
  }, []);

  const single = packs.find((p) => p.key === "single");

  return (
    <div className="stack-lg">
      {/* Hero — the claim, and the evidence for it, together. */}
      <section className="band">
        <div className="container grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-3 py-1 font-mono text-[0.68rem] uppercase tracking-[0.12em] text-[var(--on-seal-dim)]">
              <BadgeCheck className="size-3.5 text-brand-400" />
              Home · Auto · Renters · Health
            </span>

            <h1 className="mt-5 max-w-[13ch] text-[clamp(2.1rem,4.2vw,3.1rem)] lg:max-w-none">
              Your insurance policy, in plain English
            </h1>

            <p className="lede mt-4 max-w-[44ch]">
              Upload the PDF. Get back what's covered, what isn't, and the clauses most
              likely to cost you money — with the numbers worked out, not just quoted.
            </p>

            <div className="row mt-6">
              <Link to="/sample">
                <Button size="lg">
                  Read a full sample report <ArrowRight />
                </Button>
              </Link>
              <Link to="/upload">
                <Button variant="onDark" size="lg">
                  Upload my policy
                  {single ? ` · ${formatPrice(single.amount_cents, single.currency)}` : ""}
                </Button>
              </Link>
            </div>

            <ul className="mt-7 grid gap-2.5 text-[0.9rem] text-[var(--on-seal-dim)]">
              {PROMISES.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-start gap-2.5">
                  <Icon className="mt-0.5 size-4 shrink-0 text-brand-400" />
                  {text}
                </li>
              ))}
            </ul>
          </div>

          <Shot
            src="/img/report-charts.jpg"
            alt="A page from the sample report: a $1,000 standard deductible against a $7,700 wind deductible, and coverage limits drawn to scale."
            caption="An actual page from the sample report — not a mock-up"
            eager
          />
        </div>
      </section>

      <section className="container">
        <p className="mark">
          <span className="mark-no">§ 01</span>
          <span>How it works</span>
        </p>
        <div className="grid gap-6 md:grid-cols-3">
          {STEPS.map(({ icon: Icon, title, body }, i) => (
            <div key={title}>
              <div className="mb-3 flex items-center gap-3">
                <span className="grid size-9 place-items-center rounded-lg bg-[var(--seal-wash)] text-[var(--seal)]">
                  <Icon className="size-[1.05rem]" />
                </span>
                <span className="font-mono text-[0.7rem] tracking-[0.12em] text-[var(--ink-45)]">
                  0{i + 1}
                </span>
              </div>
              <h3>{title}</h3>
              <p className="small secondary m-0">{body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Bento — one flagship claim with its screenshot, supporting ones around it. */}
      <section className="band">
        <div className="container">
          <p className="mark">
            <span className="mark-no">§ 02</span>
            <span>What you get</span>
          </p>

          <div className="grid gap-4 md:grid-cols-3">
            <Tile wide>
              <div className="mb-4 flex items-center gap-2 text-brand-400">
                <TriangleAlert className="size-4" />
                <span className="font-mono text-[0.68rem] uppercase tracking-[0.12em]">
                  The number people get wrong
                </span>
              </div>
              <h3 className="text-[1.35rem]">The deductible you didn't know applied</h3>
              <p className="secondary m-0 max-w-[52ch] text-[0.95rem]">
                Most home policies carry a second deductible for wind and hail, written as
                a percentage rather than a figure. We do the arithmetic: on the sample
                policy that's <strong className="text-[var(--on-seal)]">$7,700</strong>, not
                the $1,000 printed on the front page.
              </p>
              <div className="mt-6">
                <Shot
                  src="/img/report-headline.jpg"
                  alt="The report leading with a $7,700 wind deductible against the $1,000 on the declarations page."
                />
              </div>
            </Tile>

            <div className="grid gap-4">
              <Tile>
                <Layers className="mb-3 size-5 text-brand-400" />
                <h3 className="text-[1.05rem]">Where your limit collapses</h3>
                <p className="secondary m-0 text-[0.9rem]">
                  A $192,500 contents limit can cap jewellery at $1,500 and cash at $200.
                  We pull every sub-limit out of the schedule and show the drop.
                </p>
              </Tile>
              <Tile>
                <Mail className="mb-3 size-5 text-brand-400" />
                <h3 className="text-[1.05rem]">Yours to keep</h3>
                <p className="secondary m-0 text-[0.9rem]">
                  Download a proper PDF, get a share image, or have the link emailed to
                  you so you can find it again.
                </p>
              </Tile>
            </div>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <Tile wide className="p-0">
              <Shot
                src="/img/report-flags.jpg"
                alt="Risk flags from the sample report, each marked high impact, with the policy section and page number."
              />
            </Tile>
            <Tile>
              <TriangleAlert className="mb-3 size-5 text-brand-400" />
              <h3 className="text-[1.05rem]">Ranked by what it costs you</h3>
              <p className="secondary m-0 text-[0.9rem]">
                Not the order the document happens to list them in. High-impact clauses are
                what people discover at claim time.
              </p>
            </Tile>
          </div>
        </div>
      </section>

      <section className="container" id="pricing">
        <p className="mark">
          <span className="mark-no">§ 03</span>
          <span>Pricing</span>
        </p>
        <p className="lede max-w-[48ch]">
          One credit, one report. Credits don't expire and nothing recurs — there's no
          subscription to find and cancel later.
        </p>

        <div className="pack-grid mt-8">
          {packs.map((pack) => (
            <Card key={pack.key} className={`pack${pack.key === "pack3" ? " is-best" : ""}`}>
              {pack.key === "pack3" && <span className="pack-tag">Best value</span>}
              <strong>{pack.label}</strong>
              <span className="price num">{formatPrice(pack.amount_cents, pack.currency)}</span>
              <span className="small muted">
                {pack.credits > 1
                  ? `${formatPrice(pack.per_report_cents, pack.currency)} per report`
                  : "One-time payment"}
              </span>
              <Link to="/upload" className="mt-5 block">
                <Button size="block" variant={pack.key === "pack3" ? "primary" : "outline"}>
                  Get started
                </Button>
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

        <p className="small mt-7 flex max-w-[58ch] items-start gap-2.5">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[var(--seal)]" />
          <span>
            <strong>If we can't read it, you don't pay.</strong> A failed or low-confidence
            extraction returns your credit automatically — you don't have to ask, and you
            don't have to notice.
          </span>
        </p>
      </section>

      <section className="container">
        <p className="mark">
          <span className="mark-no">§ 04</span>
          <span>Questions people actually ask</span>
        </p>
        <div className="max-w-[74ch]">
          {FAQ.map((item) => (
            <details className="section" key={item.q}>
              <summary>{item.q}</summary>
              <div className="section-body">
                <p className="secondary measure m-0">{item.a}</p>
              </div>
            </details>
          ))}
        </div>
      </section>

      <section className="container">
        <p className="mark">
          <span className="mark-no">§ 05</span>
          <span>Who's behind this</span>
        </p>
        <div className="grid-2">
          <div>
            <p className="secondary measure">
              Explain My Policy is built and run by {OPERATOR.name}, {OPERATOR.role} in{" "}
              {OPERATOR.location}. It's a small independent tool — not a company with a
              call centre, and not connected to any insurer.
            </p>
            <p className="secondary measure">
              If something looks wrong in a report, or you want your data deleted, email{" "}
              <a href={`mailto:${OPERATOR.contact}`}>{OPERATOR.contact}</a> and you'll get a
              reply from the person who wrote it.
            </p>
          </div>
          <Card className="stack">
            <h3 className="m-0 text-[1rem]">What this is not</h3>
            <p className="small secondary m-0">
              An automated reading of a document you already own. Not insurance advice, not
              legal advice, not a coverage determination. It can't tell you whether a claim
              would be paid and it won't tell you what to buy. AI makes mistakes — check
              anything that matters against your policy and confirm with your insurer or a
              licensed adviser.
            </p>
            <p className="small m-0">
              <Link to="/legal">Terms</Link> · <Link to="/privacy">Privacy</Link>
            </p>
          </Card>
        </div>
      </section>
    </div>
  );
}
