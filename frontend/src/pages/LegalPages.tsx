import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Notice } from "../components/ui";

/**
 * These are a working draft, not counsel. They are written to be specific and
 * honest about what the product does, so a lawyer reviews and corrects rather
 * than starting from nothing — the banner on each page says exactly that,
 * because publishing "reviewed by a lawyer" boilerplate that no lawyer has read
 * would be the one genuinely dangerous thing on the site.
 *
 * The operator details in OPERATOR must be filled in before launch: an EU
 * trader has to identify itself, and an unnamed data controller is not a
 * controller a regulator recognises.
 */

const OPERATOR = {
  entity: "[Legal entity name]",
  address: "[Registered address]",
  country: "[Country of establishment]",
  registration: "[Company / trade register number]",
  contact: "[support@your-domain]",
  dpo: "[privacy@your-domain]",
};

const UPDATED = "Draft — not yet reviewed by a lawyer";

function Section({ n, title, children }: { n: string; title: string; children: ReactNode }) {
  return (
    <section>
      <p className="mark">
        <span className="mark-no">§ {n}</span>
        <span>{title}</span>
      </p>
      <div className="measure">{children}</div>
    </section>
  );
}

function LegalShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="container-narrow stack-lg">
      <div>
        <p className="code">{UPDATED}</p>
        <h1>{title}</h1>
      </div>

      <Notice tone="warn">
        <strong>Read this first.</strong> This page is a carefully written draft, not
        legal advice, and no lawyer has reviewed it. Before taking payments you need a
        qualified lawyer in your country of establishment to check it — particularly the
        EU consumer-rights and GDPR sections, and the liability wording, which is where
        unreviewed terms usually fail.
      </Notice>

      {children}
    </div>
  );
}

export function LegalPage() {
  return (
    <LegalShell title="Terms of service">
      <Section n="01" title="Who you're contracting with">
        <p>
          Explain My Policy is operated by {OPERATOR.entity}, {OPERATOR.address},{" "}
          {OPERATOR.country}, registered under {OPERATOR.registration}. You can reach us
          at {OPERATOR.contact}. These terms govern your use of the service.
        </p>
      </Section>

      <Section n="02" title="What the service does">
        <p>
          You upload an insurance policy document. We send it to a large language model,
          which reads it and returns a structured summary: the coverages and limits it
          found, the exclusions and conditions, and an assessment of which clauses are
          most likely to matter to you. We present that summary as a report.
        </p>
        <p>
          The report is generated automatically. No human at Explain My Policy reads your
          document or checks the report before you see it.
        </p>
      </Section>

      <Section n="03" title="What the service is not">
        <p>
          <strong>
            This is an information service. It is not insurance advice, financial advice,
            or legal advice.
          </strong>{" "}
          We are not an insurer, an insurance intermediary, a broker, or an agent. We do
          not distribute insurance, we are not remunerated by any insurer, and nothing
          here is a personal recommendation about any insurance product.
        </p>
        <p>
          The report is not a coverage determination and creates no rights against any
          insurer. Only your insurer can decide a claim, and only your actual policy
          documents govern your cover. Where the report and your policy disagree, your
          policy is correct and the report is wrong.
        </p>
        <p>
          We do not tell you whether to buy, keep, cancel, switch or claim on a policy,
          and we cannot tell you whether a particular claim would be paid.
        </p>
      </Section>

      <Section n="04" title="Accuracy, and the limits of it">
        <p>
          Language models make mistakes, including confident and plausible-looking ones.
          A report may misread a limit, miss an exclusion, misattribute a clause, or
          state a number that is not in your document. We run automated consistency
          checks and show you a confidence score, but neither catches everything.
        </p>
        <p>
          You should treat every figure in a report as something to verify against your
          policy before you rely on it. Do not make a decision with financial
          consequences on the basis of this report alone.
        </p>
      </Section>

      <Section n="05" title="Payment, credits and refunds">
        <p>
          Reports are paid for with credits bought in advance. Payment is processed by
          Stripe; we never receive your card details. Prices shown include any applicable
          tax where we are required to display it.
        </p>
        <p>
          One credit produces one report. If we cannot read a document, or our checks
          indicate the extraction is unreliable, the credit is returned to your balance
          automatically and no report is charged for. Credits do not expire.
        </p>
        <p>
          <strong>EU and UK consumers:</strong> you normally have 14 days to withdraw from
          a distance contract. Because a report is digital content supplied immediately,
          by asking us to generate one you request immediate performance and acknowledge
          that you lose the right of withdrawal for that report once it has been
          generated. Unused credits remain refundable within 14 days of purchase — contact{" "}
          {OPERATOR.contact}.
        </p>
      </Section>

      <Section n="06" title="Your document and your responsibilities">
        <p>
          You must have the right to upload the document you upload. Don't upload other
          people's policies without their agreement, and don't upload anything you are not
          permitted to share.
        </p>
        <p>
          Report links are unguessable URLs. Anyone holding a link can read that report and
          email it onward, so treat a link like the document itself.
        </p>
      </Section>

      <Section n="07" title="Liability">
        <p>
          To the fullest extent the law allows, our total liability arising from a report
          is limited to the amount you paid for that report.
        </p>
        <p>
          Nothing in these terms limits liability that cannot lawfully be limited —
          including death or personal injury caused by negligence, fraud, and your
          statutory rights as a consumer under EU or UK law. If you are a consumer, you
          keep every right your national law gives you, and nothing here reduces them.
        </p>
      </Section>

      <Section n="08" title="Complaints and disputes">
        <p>
          Contact {OPERATOR.contact} first — most things are resolved that way. EU
          consumers may also use the European Commission's online dispute resolution
          platform. These terms are governed by the law of {OPERATOR.country}, and as a
          consumer you may also bring proceedings in the courts of your own country of
          residence.
        </p>
      </Section>

      <Section n="09" title="Changes">
        <p>
          We may change these terms. Changes apply to reports generated after they are
          published, never retrospectively to a report you have already bought.
        </p>
        <p className="small muted">
          See also our <Link to="/privacy">privacy notice</Link>.
        </p>
      </Section>
    </LegalShell>
  );
}

export function PrivacyPage() {
  return (
    <LegalShell title="Privacy notice">
      <Section n="01" title="Who is responsible">
        <p>
          {OPERATOR.entity}, {OPERATOR.address}, {OPERATOR.country}, is the data
          controller for the personal data described here. Privacy questions go to{" "}
          {OPERATOR.dpo}.
        </p>
      </Section>

      <Section n="02" title="What we hold, and why">
        <table className="data" style={{ marginTop: "0.5rem" }}>
          <thead>
            <tr>
              <th scope="col">Data</th>
              <th scope="col">Why</th>
              <th scope="col">Lawful basis</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Your policy document</th>
              <td>To generate the report you asked for</td>
              <td>Performance of a contract</td>
            </tr>
            <tr>
              <th scope="row">The extracted report</th>
              <td>So your link keeps working</td>
              <td>Performance of a contract</td>
            </tr>
            <tr>
              <th scope="row">Email address (if you give one)</th>
              <td>To send you your report link</td>
              <td>Performance of a contract</td>
            </tr>
            <tr>
              <th scope="row">Payment record from Stripe</th>
              <td>Accounting and support</td>
              <td>Legal obligation</td>
            </tr>
            <tr>
              <th scope="row">Anonymous usage events</th>
              <td>To see whether the product works</td>
              <td>Legitimate interests</td>
            </tr>
          </tbody>
        </table>
        <p className="small" style={{ marginTop: "1rem" }}>
          There are no accounts. We don't ask for your name, we never see your card
          details, and we don't use advertising or tracking cookies.
        </p>
      </Section>

      <Section n="03" title="Special category data">
        <p>
          A health, life or travel policy can reveal information about your health. That
          is special category data under Article 9 GDPR and needs a stronger basis than a
          contract alone. By uploading such a document you give explicit consent for us to
          process it for the sole purpose of producing your report. You can withdraw that
          consent at any time by asking us to delete the report.
        </p>
      </Section>

      <Section n="04" title="How long we keep it">
        <p>
          <strong>Your uploaded document is deleted as soon as your report exists</strong>,
          unless you explicitly ticked the box asking us to keep it. The extracted report
          is retained so your link keeps working. Ask us and we delete it.
        </p>
      </Section>

      <Section n="05" title="Who else processes it">
        <table className="data" style={{ marginTop: "0.5rem" }}>
          <thead>
            <tr>
              <th scope="col">Processor</th>
              <th scope="col">What they do</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Anthropic</th>
              <td>Reads your document and generates the report</td>
            </tr>
            <tr>
              <th scope="row">Supabase</th>
              <td>Database and file storage</td>
            </tr>
            <tr>
              <th scope="row">Stripe</th>
              <td>Payment processing</td>
            </tr>
            <tr>
              <th scope="row">Resend</th>
              <td>Sends the report email, if you ask for one</td>
            </tr>
            <tr>
              <th scope="row">Render</th>
              <td>Runs the application</td>
            </tr>
          </tbody>
        </table>
        <p className="small" style={{ marginTop: "1rem" }}>
          Some of these process data outside the EEA. Those transfers rely on the European
          Commission's Standard Contractual Clauses or an adequacy decision.{" "}
          <strong>
            Confirm the current transfer mechanism for each processor before launch —
            these change.
          </strong>{" "}
          We do not sell your data and we never use your document to train models.
        </p>
      </Section>

      <Section n="06" title="Automated processing">
        <p>
          Your report is produced entirely by an automated system. It is a summary for you
          to read, not a decision about you: it does not determine eligibility, pricing, or
          any outcome, and it produces no legal effect. You are always free to disregard
          it, and we encourage you to check it against your policy.
        </p>
      </Section>

      <Section n="07" title="Your rights">
        <p>
          You can ask for a copy of your data, correction, deletion, restriction, or
          portability, and object to processing based on legitimate interests. Email{" "}
          {OPERATOR.dpo} with your report link — because there are no accounts, that link
          is how we identify your data. You can also complain to your national data
          protection authority.
        </p>
      </Section>
    </LegalShell>
  );
}
