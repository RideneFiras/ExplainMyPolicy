# Database

Run `migrations/0001_init.sql` against your Supabase project — SQL editor, or
`supabase db push` if you have the CLI linked.

It creates:

- **Tables** — wallets, purchases, documents, reports, extraction_runs,
  qa_messages, credit_ledger, events
- **Functions** — `spend_credit`, `refund_credit`, `grant_purchase`. These are in
  SQL rather than Python so the balance changes are atomic, and `grant_purchase`
  is idempotent on `stripe_session_id` so a redelivered webhook can't
  double-credit a wallet.
- **RLS** — enabled on every table with *no policies*. Only the service role
  (which bypasses RLS) can read or write. A leaked anon key is inert because the
  browser never talks to Supabase at all.
- **Storage** — a private `policies` bucket, 32MB limit, `application/pdf` only.

## Retention

`documents.storage_path` is nulled and the object deleted once a report exists,
unless the user ticked `retain_file`. The extracted report in `reports.data` is
what persists.

To purge old reports, e.g. anything over a year:

```sql
delete from documents where created_at < now() - interval '1 year';
```

Cascades handle reports, runs, Q&A and ledger rows.
