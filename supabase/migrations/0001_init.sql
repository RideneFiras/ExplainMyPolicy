-- Explain My Policy — initial schema
-- Postgres / Supabase. All access is via the service role from the FastAPI
-- backend; RLS is enabled with no policies so anon/authenticated keys see nothing.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- enums
-- ---------------------------------------------------------------------------

create type document_status as enum (
  'awaiting_payment',  -- uploaded, no credit spent yet
  'queued',            -- credit spent, waiting for a worker
  'processing',        -- Claude call in flight
  'complete',          -- report available
  'needs_review',      -- low confidence / failed twice; credit refunded
  'failed'             -- unrecoverable (bad file, etc.); credit refunded
);

create type ledger_reason as enum (
  'purchase', 'spend', 'refund', 'admin_grant', 'admin_revoke'
);

create type purchase_status as enum ('pending', 'paid', 'refunded', 'failed');

-- ---------------------------------------------------------------------------
-- wallets — anonymous credit balances. No accounts: the browser holds a raw
-- token in localStorage, we only ever store its sha256.
-- ---------------------------------------------------------------------------

create table wallets (
  id            uuid primary key default gen_random_uuid(),
  token_hash    text not null unique,
  email         text,                      -- captured from Stripe Checkout, for receipts/support
  credits       integer not null default 0 check (credits >= 0),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index wallets_email_idx on wallets (email);

-- ---------------------------------------------------------------------------
-- purchases — one row per Stripe Checkout session
-- ---------------------------------------------------------------------------

create table purchases (
  id                       uuid primary key default gen_random_uuid(),
  wallet_id                uuid not null references wallets(id) on delete cascade,
  stripe_session_id        text not null unique,
  stripe_payment_intent_id text,
  pack_key                 text not null,          -- 'single' | 'pack3' | 'pack6'
  credits_granted          integer not null,
  amount_cents             integer not null,
  currency                 text not null default 'usd',
  stripe_fee_cents         integer,                -- filled in from the balance transaction
  status                   purchase_status not null default 'pending',
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now()
);

create index purchases_wallet_idx on purchases (wallet_id, created_at desc);
create index purchases_created_idx on purchases (created_at desc);

-- ---------------------------------------------------------------------------
-- documents — one uploaded policy PDF
-- ---------------------------------------------------------------------------

create table documents (
  id                 uuid primary key default gen_random_uuid(),
  wallet_id          uuid references wallets(id) on delete set null,
  access_token_hash  text not null unique,   -- sha256 of the token in the report URL
  filename           text not null,
  storage_path       text,                   -- null once the file is deleted
  size_bytes         integer not null,
  page_count         integer,
  policy_type_hint   text,                   -- optional user hint: home/auto/renters/health
  status             document_status not null default 'awaiting_payment',
  retain_file        boolean not null default false,  -- explicit opt-in, see legal notes
  credit_charged     boolean not null default false,
  attempts           integer not null default 0,
  error_code         text,
  error_detail       text,
  file_deleted_at    timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create index documents_status_idx on documents (status, created_at desc);
create index documents_wallet_idx on documents (wallet_id, created_at desc);

-- ---------------------------------------------------------------------------
-- reports — the extracted JSON, one per successful document
-- ---------------------------------------------------------------------------

create table reports (
  id           uuid primary key default gen_random_uuid(),
  document_id  uuid not null unique references documents(id) on delete cascade,
  data         jsonb not null,          -- validated against PolicyReport
  confidence   numeric(3,2) not null,   -- 0.00 - 1.00, model self-reported
  model        text not null,
  created_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- extraction_runs — cost/latency telemetry. One row per Claude call attempt,
-- so real margin stays visible as API pricing moves.
-- ---------------------------------------------------------------------------

create table extraction_runs (
  id                          uuid primary key default gen_random_uuid(),
  document_id                 uuid not null references documents(id) on delete cascade,
  attempt                     integer not null,
  model                       text not null,
  input_tokens                integer not null default 0,
  output_tokens               integer not null default 0,
  cache_read_input_tokens     integer not null default 0,
  cache_creation_input_tokens integer not null default 0,
  cost_usd                    numeric(10,6) not null default 0,
  duration_ms                 integer,
  success                     boolean not null,
  error_code                  text,
  created_at                  timestamptz not null default now()
);

create index extraction_runs_doc_idx on extraction_runs (document_id);
create index extraction_runs_created_idx on extraction_runs (created_at desc);

-- ---------------------------------------------------------------------------
-- qa_messages — follow-up Q&A, answered from the extracted JSON (never the PDF)
-- ---------------------------------------------------------------------------

create table qa_messages (
  id            uuid primary key default gen_random_uuid(),
  document_id   uuid not null references documents(id) on delete cascade,
  role          text not null check (role in ('user', 'assistant')),
  content       text not null,
  model         text,
  input_tokens  integer not null default 0,
  output_tokens integer not null default 0,
  cost_usd      numeric(10,6) not null default 0,
  created_at    timestamptz not null default now()
);

create index qa_messages_doc_idx on qa_messages (document_id, created_at);

-- ---------------------------------------------------------------------------
-- credit_ledger — append-only audit trail for every balance change
-- ---------------------------------------------------------------------------

create table credit_ledger (
  id           uuid primary key default gen_random_uuid(),
  wallet_id    uuid not null references wallets(id) on delete cascade,
  delta        integer not null,
  reason       ledger_reason not null,
  document_id  uuid references documents(id) on delete set null,
  purchase_id  uuid references purchases(id) on delete set null,
  note         text,
  created_at   timestamptz not null default now()
);

create index credit_ledger_wallet_idx on credit_ledger (wallet_id, created_at desc);

-- ---------------------------------------------------------------------------
-- events — minimal funnel analytics for the admin dashboard
-- ---------------------------------------------------------------------------

create table events (
  id          bigserial primary key,
  name        text not null,   -- landing_view | upload_started | upload_completed |
                               -- checkout_started | purchase_completed | report_viewed
  wallet_id   uuid references wallets(id) on delete set null,
  document_id uuid references documents(id) on delete set null,
  props       jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

create index events_name_created_idx on events (name, created_at desc);

-- ---------------------------------------------------------------------------
-- atomic credit operations
-- ---------------------------------------------------------------------------

-- Spend exactly one credit and mark the document as queued. Returns true if a
-- credit was consumed. Safe against double-submit: the credit_charged guard
-- means a document can only ever consume one credit.
create or replace function spend_credit(p_wallet_id uuid, p_document_id uuid)
returns boolean
language plpgsql
as $$
declare
  v_ok boolean := false;
begin
  perform 1 from documents
   where id = p_document_id and credit_charged = false
   for update;

  if not found then
    return false;
  end if;

  update wallets
     set credits = credits - 1, updated_at = now()
   where id = p_wallet_id and credits > 0;

  if not found then
    return false;
  end if;

  update documents
     set credit_charged = true,
         wallet_id = p_wallet_id,
         status = 'queued',
         updated_at = now()
   where id = p_document_id;

  insert into credit_ledger (wallet_id, delta, reason, document_id)
  values (p_wallet_id, -1, 'spend', p_document_id);

  v_ok := true;
  return v_ok;
end;
$$;

-- Give a credit back (failed or low-confidence extraction). Idempotent per document.
create or replace function refund_credit(p_document_id uuid, p_note text default null)
returns boolean
language plpgsql
as $$
declare
  v_wallet uuid;
begin
  select wallet_id into v_wallet
    from documents
   where id = p_document_id and credit_charged = true
   for update;

  if v_wallet is null then
    return false;
  end if;

  update wallets set credits = credits + 1, updated_at = now() where id = v_wallet;
  update documents set credit_charged = false, updated_at = now() where id = p_document_id;

  insert into credit_ledger (wallet_id, delta, reason, document_id, note)
  values (v_wallet, 1, 'refund', p_document_id, p_note);

  return true;
end;
$$;

-- Grant purchased credits. Idempotent on stripe_session_id so Stripe's
-- at-least-once webhook delivery can't double-credit a wallet.
create or replace function grant_purchase(
  p_wallet_id uuid,
  p_stripe_session_id text,
  p_payment_intent_id text,
  p_pack_key text,
  p_credits integer,
  p_amount_cents integer,
  p_currency text,
  p_email text
) returns uuid
language plpgsql
as $$
declare
  v_purchase_id uuid;
begin
  select id into v_purchase_id
    from purchases
   where stripe_session_id = p_stripe_session_id and status = 'paid';

  if v_purchase_id is not null then
    return v_purchase_id;   -- already processed
  end if;

  insert into purchases (
    wallet_id, stripe_session_id, stripe_payment_intent_id, pack_key,
    credits_granted, amount_cents, currency, status
  ) values (
    p_wallet_id, p_stripe_session_id, p_payment_intent_id, p_pack_key,
    p_credits, p_amount_cents, p_currency, 'paid'
  )
  on conflict (stripe_session_id) do update
    set status = 'paid',
        stripe_payment_intent_id = excluded.stripe_payment_intent_id,
        updated_at = now()
  returning id into v_purchase_id;

  update wallets
     set credits = credits + p_credits,
         email = coalesce(p_email, email),
         updated_at = now()
   where id = p_wallet_id;

  insert into credit_ledger (wallet_id, delta, reason, purchase_id)
  values (p_wallet_id, p_credits, 'purchase', v_purchase_id);

  return v_purchase_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- lock everything down for anon/authenticated keys
-- ---------------------------------------------------------------------------

alter table wallets          enable row level security;
alter table purchases        enable row level security;
alter table documents        enable row level security;
alter table reports          enable row level security;
alter table extraction_runs  enable row level security;
alter table qa_messages      enable row level security;
alter table credit_ledger    enable row level security;
alter table events           enable row level security;
-- No policies are defined on purpose: only the service role (which bypasses
-- RLS) can read or write. The browser never talks to Supabase directly.

-- ---------------------------------------------------------------------------
-- private storage bucket for uploaded PDFs
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('policies', 'policies', false, 33554432, array['application/pdf'])
on conflict (id) do nothing;
