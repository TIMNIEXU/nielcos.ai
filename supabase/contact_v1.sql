-- Unified inquiry entry on /contact (quote / demo / support / API).
-- Run in the Supabase SQL editor after demo_requests_v1.sql.
-- Idempotent: safe to re-run.
--
-- Before this file, /contact stored only name/company/email/message and
-- every lead looked like a demo request. The API already sends the new
-- fields and falls back to a structured message summary until this runs,
-- so running it only unlocks structured storage + Inquiry ID lookup.

alter table demo_requests
  add column if not exists inquiry_id text,
  add column if not exists inquiry_type text
    check (inquiry_type is null or inquiry_type in ('quote', 'demo', 'support', 'api')),
  add column if not exists services text[],
  add column if not exists assigned_entity text,
  add column if not exists source text,
  add column if not exists details jsonb;

create unique index if not exists demo_requests_inquiry_id_idx
  on demo_requests (inquiry_id) where inquiry_id is not null;

create index if not exists demo_requests_inquiry_type_idx
  on demo_requests (inquiry_type, created_at desc);

-- Public form insert: same guards as demo_requests_v1.sql, extended to
-- the inquiry fields (enums + length caps; form still cannot claim or
-- pre-triage a lead).
drop policy if exists "demo_requests public insert" on demo_requests;
create policy "demo_requests public insert" on demo_requests
  for insert to anon, authenticated
  with check (
    company_id is null
    and status = 'new'
    and char_length(name) between 1 and 120
    and char_length(coalesce(company, '')) <= 160
    and char_length(email) between 3 and 200
    and char_length(coalesce(message, '')) <= 4000
    and char_length(coalesce(locale, '')) <= 10
    and char_length(coalesce(inquiry_id, '')) <= 40
    and (inquiry_type is null or inquiry_type in ('quote', 'demo', 'support', 'api'))
    and (services is null or cardinality(services) <= 8)
    and char_length(coalesce(assigned_entity, '')) <= 200
    and char_length(coalesce(source, '')) <= 80
    and (details is null or pg_column_size(details) <= 8192)
  );
