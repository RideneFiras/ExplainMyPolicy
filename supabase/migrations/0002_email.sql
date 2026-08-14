-- Email delivery of finished reports.
--
-- Report links live in localStorage, so a cleared browser loses them for good.
-- An emailed link is the only recovery path, which makes this a durability
-- feature as much as a convenience one.

alter table documents
  add column if not exists deliver_to      text,        -- address to send this report to
  add column if not exists deliver_consent boolean not null default false,
  add column if not exists delivered_at    timestamptz,
  -- Access tokens are otherwise stored only as SHA-256, but an emailed report
  -- needs a link the server can rebuild after extraction finishes. This holds
  -- the raw token for opted-in documents only. The trade-off is deliberate: a
  -- database dump would expose report links for those users, which is the same
  -- exposure the email itself already carries. Null for everyone else.
  add column if not exists deliver_token   text;

create table if not exists email_deliveries (
  id           uuid primary key default gen_random_uuid(),
  document_id  uuid references documents(id) on delete cascade,
  to_email     text not null,
  kind         text not null,          -- 'report_ready' | 'report_resend' | 'extraction_failed'
  provider_id  text,                   -- Resend message id, for support lookups
  status       text not null,          -- 'sent' | 'failed'
  error        text,
  created_at   timestamptz not null default now()
);

create index if not exists email_deliveries_doc_idx on email_deliveries (document_id, created_at desc);
create index if not exists email_deliveries_created_idx on email_deliveries (created_at desc);

alter table email_deliveries enable row level security;
-- No policies: service role only, same as every other table.
