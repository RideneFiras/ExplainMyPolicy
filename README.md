# Explain My Policy


![The report headline](docs/screenshots/03-headline.jpg)

Upload an insurance policy PDF, pay once, get back a plain-English report: what's
covered, what's excluded, and which clauses could cost you money.

No accounts. No subscription. The uploaded PDF is deleted as soon as the report
exists unless the user opts in to keeping it.

**Stack** — React + TypeScript + Tailwind v4 + shadcn-style components + visx
(Vite) · FastAPI · Supabase · Stripe · Resend · Claude Sonnet 5 with native PDF
input and structured output.

---

## Screenshots

### Landing

![Landing page](docs/screenshots/01-landing.jpg)

### The report

The charts come from what decides a claim, not from what's easy to count. Each
one only renders if the policy actually has it.

![Report header](docs/screenshots/02-report-head.jpg)

**The deductible shock** — what you think you pay against what you actually pay —
and **coverage limits at true proportion**:

![Deductible shock and limits to scale](docs/screenshots/04-charts.jpg)

**Sub-limit cliffs** — where a $192,500 contents limit collapses to $1,500 for
jewellery and $200 for cash:

![Sub-limit cliffs](docs/screenshots/05-coverage-letters.jpg)

**Risk flags**, ranked by what they could cost you rather than by where they
appear in the document:

![Risk flags](docs/screenshots/06-risk-flags.jpg)

### Export

A real vector PDF — selectable text, embedded fonts, proper pagination, charts
redrawn as PDF primitives. Not a screenshot of a web page:

![PDF export](docs/screenshots/08-pdf.jpg)

And a 1200×630 share card of the headline finding:

![Share card](docs/screenshots/07-share-card.jpg)

> Every screenshot above is the `/sample` route, built from a **fictional**
> policy. "Northgate Mutual" is not a real insurer and the numbers are invented.

---

## Structure

```
explain-my-policy/
├── supabase/migrations/0001_init.sql   schema, RLS, storage bucket, credit RPCs
├── docs/policy_report.schema.json      generated extraction schema (build artifact)
├── backend/                            FastAPI — Render free tier
│   ├── app/
│   │   ├── main.py                     app, CORS, routers
│   │   ├── config.py                   env-driven settings + credit packs
│   │   ├── security.py                 capability tokens, admin auth
│   │   ├── schemas/
│   │   │   ├── policy.py               ★ the domain schema (Pydantic → JSON Schema)
│   │   │   └── api.py                  request/response DTOs
│   │   ├── services/
│   │   │   ├── prompts.py              ★ extraction + Q&A prompts
│   │   │   ├── extraction.py           the Claude call (native PDF input)
│   │   │   ├── jobs.py                 pipeline: retry / refund / flag / cleanup
│   │   │   ├── stripe_service.py       Checkout sessions, fee lookup
│   │   │   ├── wallets.py              anonymous credit balances
│   │   │   ├── documents.py            document + report rows
│   │   │   ├── storage.py              private PDF storage, PDF validation
│   │   │   ├── qa.py                   follow-up Q&A from the extracted JSON
│   │   │   ├── pricing.py              token → USD, Stripe fee estimates
│   │   │   └── analytics.py            funnel events
│   │   └── routers/                    documents, checkout, webhooks, reports, qa, admin
│   └── tests/                          schema contract + margin maths
└── frontend/                           React + TS + Vite + visx
    └── src/
        ├── pages/                      Landing, Upload, Checkout, Processing,
        │                               Report, Sample, Credits, Legal, Admin
        ├── components/charts/          ★ the four charts (visx + hand-drawn SVG)
        ├── components/report/           report layout, flags, sections, tables
        ├── export/                     ★ PDF document + share-card PNG
        └── lib/
            ├── insights.ts             ★ report JSON → the numbers worth drawing
            ├── api.ts                   API client
            ├── storage.ts               browser tokens, formatting
            └── types.ts                 mirrors the backend schema
```

---

## How it works

```
upload PDF ──► document row (awaiting_payment) + access token
                     │
        credits > 0? ├── yes ─► spend credit ──┐
                     │                          │
                     └── no ──► Stripe Checkout ─► webhook grants credits
                                                   and spends one
                                                        │
                                            background task: run_extraction
                                                        │
                     PDF ──► Claude Sonnet 5 (native PDF, structured output)
                                                        │
                            validate → store report → delete the PDF
                                                        │
                                             /report/:id?token=…
```

### The two tokens

There are no accounts, so two capability tokens carry all authority. Both are
256-bit random values stored only as SHA-256 hashes.

| Token | Lives in | Grants |
|---|---|---|
| wallet token | `localStorage` | the credit balance |
| access token | report URL + `localStorage` | read access to one report |

Losing browser storage loses access to past reports. That's the cost of the
no-login model, and the checkout page says so before anyone pays.

### Credit policy

One credit = one report. A failed or low-confidence extraction **retries once
free**, and if it still fails the credit is refunded automatically and the
document lands in the admin review queue. `spend_credit`, `refund_credit` and
`grant_purchase` are Postgres functions so those transitions are atomic;
`grant_purchase` is idempotent on the Stripe session id, so Stripe's
at-least-once webhook delivery can't double-credit anyone.

### What the report shows

The charts are chosen from what decides a claim, not from what's easy to count.
`lib/insights.ts` derives four things from the extracted JSON, and each one only
renders when the policy actually has it:

| Figure | What it answers | Shown when |
|---|---|---|
| **Deductible shock** | What you think you pay vs. what you actually pay, as one dumbbell | Two priced deductibles differing by ≥1.5× |
| **Limits to scale** | Coverage limits at true proportion | Two or more priced coverages |
| **Sub-limit cliffs** | Where a headline limit collapses for specific items | A cap ≥3× below its parent limit |
| **Policy spine** | Where the risk sits across the six sections | Always |

The headline figure at the top of the report — and the share card — pick the
most surprising of these automatically.

An earlier version charted "5 coverages vs 7 exclusions". That compares unlike
things and tells the reader nothing; it was replaced.

### Export

- **PDF** — `@react-pdf/renderer`, client-side. Vector, selectable text, real
  pagination, the same two typefaces embedded and subsetted, charts redrawn as
  PDF vector primitives. Not a screenshot, and no headless browser to host.
- **Share card** — a 1200×630 PNG of the headline finding, built as SVG and
  rasterised through a canvas. Fonts are inlined as data URIs first, because an
  SVG painted into a canvas can't fetch a webfont.

Both are lazy-loaded: the PDF renderer is 1.3MB and is never fetched until
someone clicks.

### Markets

Policies share one anatomy across markets under different names, so there is one
prompt and one schema — not a fork per country. The system prompt carries a
compact market section (US / UK / FR / DE) and the model records which it
concluded in `market`.

What actually differs is severity, and getting it wrong is embarrassing: "flood
isn't covered" is the headline finding on a US policy and close to meaningless
in France, where Cat-Nat cover is compulsory and an insurer may not refuse it.
French `Conditions Particulières` override `Conditions Générales` exactly as a
US endorsement overrides a base form — the schema already models that.

German cover is normally split across three separate contracts (Gebäude,
Hausrat, Haftpflicht), so a single upload is usually one third of someone's
cover. The report says so rather than pretending otherwise.

### Verification

`services/verify.py` re-checks the extraction in Python before anything is
charged for — no second model call, so it costs nothing and can't hallucinate.
It catches percentage-deductible arithmetic that doesn't match any coverage
limit, sub-limits larger than the coverage containing them, backwards policy
periods, premiums above every limit, and empty extractions. Findings lower the
confidence score and are shown to the reader; if that drops below the threshold
the existing retry-then-refund path takes over.

### Why the extraction is reliable

`backend/app/schemas/policy.py` hardcodes the standard policy anatomy —
declarations → definitions → insuring agreement → exclusions → conditions →
endorsements — instead of asking the model to infer document structure each
time. The same Pydantic models generate the JSON Schema sent as
`output_config.format` and validate the response, so the contract can't drift.
`tests/test_policy_schema.py` enforces the strict-mode requirements the API
imposes on that schema.

---

## Setup

### 1. Database

Create a Supabase project, then run `supabase/migrations/0001_init.sql` in the
SQL editor (or `supabase db push`). It creates the tables, the credit RPCs, the
private `policies` storage bucket, and enables RLS with **no policies** — only
the service role can read anything, and the browser never talks to Supabase.

### 2. Backend

```bash
cd backend
python -m venv .venv && . .venv/Scripts/activate   # or .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env        # fill in the keys
uvicorn app.main:app --reload
```

Interactive API docs at http://localhost:8000/docs.

### 3. Stripe webhook (local)

```bash
stripe listen --forward-to localhost:8000/api/webhooks/stripe
```

Copy the `whsec_…` it prints into `STRIPE_WEBHOOK_SECRET`.

### 4. Frontend

```bash
cd frontend
npm install
cp .env.example .env        # VITE_API_URL=http://localhost:8000
npm run dev
```

http://localhost:5173 — and http://localhost:5173/sample for the demo report,
which renders the full report UI from a fixture with no backend needed.

---

## Deploy

| Piece | Host | Notes |
|---|---|---|
| Backend | Render free tier | `render.yaml` included. Sleeps after 15 min idle; ~30–60s cold start. The processing page handles this explicitly. |
| Frontend | Netlify or Cloudflare Pages | `_redirects` and `vercel.json` are both included for SPA routing. Vercel's Hobby tier is officially non-commercial — Netlify/Cloudflare avoid that asterisk. |
| DB + storage | Supabase free tier | Postgres + private file storage. |

After deploying: point `APP_BASE_URL` and `CORS_ORIGINS` at the frontend URL,
add the production webhook endpoint in the Stripe dashboard, and set
`ADMIN_TOKEN` to a long random string.

---

## Economics

Cost per report, Claude Sonnet 5 at standard rates ($3 / $15 per MTok — the
introductory $2/$10 rate expires 2026-08-31, so budget the standard rate):

| Policy | Input | Output | Cost |
|---|---|---|---|
| Short (~10pp renters) | ~20K | ~1.5K | ~$0.08 |
| Typical (~20pp home/auto) | ~40K | ~2.5K | ~$0.16 |
| Long (~40pp commercial) | ~80K | ~4K | ~$0.30 |

Budget **~$0.20–0.25 average**. The system prompt is cached (`cache_control`),
so its share of input tokens bills at ~0.1× on repeat requests.

Stripe fees, verified against the published rate card (Aug 2026): US domestic
cards 2.9% + $0.30, EEA cards 1.5% + €0.25, +1.5% international, +1% on currency
conversion.

| Pack | Price | Stripe fee (US) | API cost | Margin |
|---|---|---|---|---|
| 1 credit | $7.99 | $0.53 | ~$0.20 | ~91% |
| 3 credits | $19.99 | $0.88 | ~$0.60 | ~93% |
| 6 credits | $34.99 | $1.31 | ~$1.20 | ~93% |

The single-credit tier is the one Stripe's fixed fee bites hardest — that's the
number to re-check if fees move. `tests/test_pricing.py` asserts it stays above
85% margin, so a rate change breaks the build rather than the business.

Follow-up Q&A runs on Haiku 4.5 against the already-extracted JSON (never the
PDF again), which is well under a cent per question.

---

## Admin

`/admin` with the `ADMIN_TOKEN`. Covers what the build spec asked for:

- **Cost tracking** — every Claude call logs its own token counts and computed
  cost to `extraction_runs`, so real margin stays visible as API pricing moves
  rather than resting on the estimate above.
- **Flagged extractions** — low-confidence and failed documents queue for review
  with one-click re-run (free) and refund.
- **Users and transactions** — wallet balances, purchase history, credit ledger.
- **Metrics** — reports/day, revenue/day, average cost per report,
  landing-page-to-purchase conversion.

Stripe fees are read back from the balance transaction per purchase, so margin
uses real fees rather than the rate card.

---

## Legal

Every surface carries the same line: informational only, not insurance or legal
advice, AI makes mistakes, check against your actual policy. It's in the footer,
on the landing page, in the report itself, and in the extraction prompt (the
model is instructed not to give advice or predict claim outcomes).

`frontend/src/pages/LegalPages.tsx` has placeholder terms and privacy copy that
**needs a lawyer's review before launch** — particularly the GDPR side for EU
users (lawful basis, and Anthropic/Supabase/Stripe as named sub-processors).

---

## Design

Two surfaces, deliberately. The **marketing pages** are modern SaaS: a dark
aurora gradient over a hairline grid, glass bento tiles, lucide icons, and real
product screenshots rather than illustrations — because the trust research is
blunt that a screenshot beats an illustration every time. The **report** stays
document-like: white paper, a declarations grid, the policy's own Coverage
A/B/C alphabet, mono figures. Software sells it; paper delivers it.

The landing page is organised around being believed rather than being
impressive — what happens to your PDF, who is behind the site, a refund promise
next to the price, and an FAQ that answers the suspicious questions out loud.
`OPERATOR` in `LandingPage.tsx` and `LegalPages.tsx` must be filled in before
launch: an anonymous site taking card payments is the strongest scam signal
there is.

## Design system

Set as an editorial document rather than a dashboard: Source Serif 4 for
display, IBM Plex Sans for text, hairline rules instead of card borders,
tabular figures on every number, one ink accent. Both faces are self-hosted via
Fontsource — no external font request, and the PDF uses the same files.

Chart colours come from a validated palette; the pairings actually used (ink
blue for magnitude, status red for exposure) clear every CVD, contrast and
separation gate against both the light and dark surfaces. Severity never rests
on colour alone — every use carries an icon and a word.

## Not built (deliberately)

Per the v1 non-goals: no accounts, no subscriptions, no multi-document
comparison, no document types beyond insurance PDFs, no country localisation.

Follow-up Q&A **is** built but sits behind `QA_ENABLED` — the build spec lists it
as a v1 non-goal in one place and budgets 5 free messages per report in another.
Set `QA_ENABLED=false` to ship the strict v1 scope.
