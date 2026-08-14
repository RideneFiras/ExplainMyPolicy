/** Mirrors backend/app/schemas/policy.py. Keep the two in step. */

export type Severity = "red" | "yellow" | "green";

export interface Money {
  amount: number | null;
  currency: string | null;
  raw: string | null;
}

export interface SubLimit {
  label: string;
  amount: Money;
  basis: string | null;
}

export interface Coverage {
  name: string;
  plain_english: string;
  limit: Money;
  sub_limits: SubLimit[];
  deductible: Money;
  page: number | null;
}

export interface Deductible {
  applies_to: string;
  amount: Money;
  is_percentage: boolean;
  plain_english: string;
  page: number | null;
}

export interface Declarations {
  policyholder: string | null;
  insurer: string | null;
  policy_number: string | null;
  form_number: string | null;
  policy_period_start: string | null;
  policy_period_end: string | null;
  premium: Money;
  premium_frequency: string | null;
  insured_property_or_persons: string | null;
  coverages: Coverage[];
  deductibles: Deductible[];
}

export interface Definition {
  term: string;
  plain_english: string;
  narrower_than_expected: boolean;
  page: number | null;
}

export interface InsuringAgreement {
  coverage_basis: "named_perils" | "all_risk" | "mixed" | "unclear";
  plain_english: string;
  covered_perils: string[];
  page: number | null;
}

export interface Exclusion {
  title: string;
  plain_english: string;
  why_it_matters: string;
  severity: Severity;
  quote: string | null;
  page: number | null;
}

export interface Condition {
  title: string;
  plain_english: string;
  obligation_on: "policyholder" | "insurer" | "both";
  deadline: string | null;
  severity: Severity;
  page: number | null;
}

export interface Endorsement {
  title: string;
  form_number: string | null;
  plain_english: string;
  effect: "expands" | "restricts" | "clarifies" | "unclear";
  overrides_base_form: boolean;
  page: number | null;
}

export interface RiskFlag {
  title: string;
  plain_english: string;
  severity: Severity;
  category: "exclusion" | "limit" | "deductible" | "condition" | "endorsement" | "definition";
  source_section: string;
  page: number | null;
}

export interface PolicyReport {
  is_insurance_policy: boolean;
  policy_type: string;
  document_language: string;
  declarations: Declarations;
  key_definitions: Definition[];
  insuring_agreement: InsuringAgreement;
  exclusions: Exclusion[];
  conditions: Condition[];
  endorsements: Endorsement[];
  risk_flags: RiskFlag[];
  questions_for_your_agent: string[];
  plain_english_summary: string;
  confidence: { score: number; reasons: string[] };
}

// --- API envelopes ---------------------------------------------------------

export interface UploadResult {
  document_id: string;
  access_token: string;
  wallet_token: string;
  credits: number;
  page_count: number;
  filename: string;
  status: string;
}

export type DocumentStatus =
  | "awaiting_payment"
  | "queued"
  | "processing"
  | "complete"
  | "needs_review"
  | "failed";

export interface DocumentStatusResult {
  document_id: string;
  status: DocumentStatus;
  filename: string;
  page_count: number | null;
  attempts: number;
  error_code: string | null;
  error_message: string | null;
  report_ready: boolean;
}

export interface ReportResult {
  document_id: string;
  status: DocumentStatus;
  confidence: number;
  model: string;
  generated_at: string;
  filename: string;
  report: PolicyReport;
  qa_messages_used: number;
  qa_messages_allowed: number;
  disclaimer: string;
}

export interface Pack {
  key: "single" | "pack3" | "pack6";
  credits: number;
  amount_cents: number;
  currency: string;
  label: string;
  per_report_cents: number;
}

export interface QaMessage {
  role: "user" | "assistant";
  content: string;
  created_at: string;
}

export interface QaAnswer {
  answer: string;
  messages_used: number;
  messages_allowed: number;
  history: QaMessage[];
}
