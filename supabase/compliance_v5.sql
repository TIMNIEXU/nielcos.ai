-- compliance_v5.sql — Regulatory Radar P0: separated date fields, status,
-- structured fields, sync-run log. Run AFTER compliance_v4.sql.
-- Idempotent. The site already displays correct values by enriching from
-- the Federal Register API; this migration persists them in the DB and
-- enables the exact "Last successful sync" timestamp.

alter table compliance_updates
  add column if not exists fr_document_number text,
  add column if not exists published_date date,
  add column if not exists applicability_start date,
  add column if not exists applicability_end date,
  add column if not exists expiration_date date,
  add column if not exists comment_deadline date,
  add column if not exists status text,
  add column if not exists kind text,
  add column if not exists agency text,
  add column if not exists pdf_url text,
  add column if not exists raw_text_url text,
  add column if not exists affected_hts text[] not null default '{}',
  add column if not exists chapter99 text[] not null default '{}',
  add column if not exists origins text[] not null default '{}',
  add column if not exists duty_change text,
  add column if not exists required_action text;

create table if not exists compliance_sync_runs (
  id uuid primary key default gen_random_uuid(),
  ok boolean not null,
  scanned int,
  relevant int,
  inserted int,
  source text,
  finished_at timestamptz not null default now()
);
alter table compliance_sync_runs enable row level security;
grant select, insert on compliance_sync_runs to anon, authenticated;
drop policy if exists "sync runs read" on compliance_sync_runs;
create policy "sync runs read" on compliance_sync_runs for select to anon, authenticated using (true);
drop policy if exists "sync runs insert" on compliance_sync_runs;
create policy "sync runs insert" on compliance_sync_runs for insert to anon, authenticated with check (true);

-- Backfill the 6 known notices from their FR texts (verified 2026-12-21).
-- Legacy effective_date held publication_date; correct it per notice.
update compliance_updates set
  fr_document_number='2026-25815', published_date='2026-12-18', effective_date=null,
  applicability_start='2027-01-01', applicability_end='2027-03-31',
  status='Final', kind='advisory', agency='Homeland Security Department',
  pdf_url='https://www.govinfo.gov/content/pkg/FR-2026-12-18/pdf/2026-25815.pdf',
  raw_text_url='https://www.federalregister.gov/documents/full_text/text/2026/12/18/2026-25815.txt',
  required_action='Prepare for applicability from 2027-01-01; entries before that date use prior rules.'
where url like '%/2026-25815/%';

update compliance_updates set
  fr_document_number='2026-25558', published_date='2026-12-16', effective_date=null,
  status='Investigation', kind='legal_change',
  agency='Trade Representative, Office of United States', origins='{Mexico}',
  pdf_url='https://www.govinfo.gov/content/pkg/FR-2026-12-16/pdf/2026-25558.pdf',
  raw_text_url='https://www.federalregister.gov/documents/full_text/text/2026/12/16/2026-25558.txt',
  required_action='No duty change from this notice. Monitor for a subsequent action notice before repricing.'
where url like '%/2026-25558/%';

update compliance_updates set
  fr_document_number='2026-25497', published_date='2026-12-15', effective_date=null,
  applicability_start='2027-01-01', status='Final', kind='legal_change',
  agency='Trade Representative, Office of United States',
  origins='{Chile,Morocco,"Costa Rica","Dominican Republic","El Salvador",Guatemala,Honduras,Nicaragua,Peru,Colombia,Panama}',
  pdf_url='https://www.govinfo.gov/content/pkg/FR-2026-12-15/pdf/2026-25497.pdf',
  raw_text_url='https://www.federalregister.gov/documents/full_text/text/2026/12/15/2026-25497.txt'
where url like '%/2026-25497/%';

update compliance_updates set
  fr_document_number='2026-25197', published_date='2026-12-11', effective_date=null,
  status='Final', kind='advisory', agency='Homeland Security Department',
  pdf_url='https://www.govinfo.gov/content/pkg/FR-2026-12-11/pdf/2026-25197.pdf',
  raw_text_url='https://www.federalregister.gov/documents/full_text/text/2026/12/11/2026-25197.txt'
where url like '%/2026-25197/%';

update compliance_updates set
  fr_document_number='2026-24821', published_date='2026-12-08', effective_date=null,
  comment_deadline='2027-01-27', status='Proposed', kind='advisory',
  agency='Trade Representative, Office of United States',
  pdf_url='https://www.govinfo.gov/content/pkg/FR-2026-12-08/pdf/2026-24821.pdf',
  raw_text_url='https://www.federalregister.gov/documents/full_text/text/2026/12/08/2026-24821.txt',
  required_action='Submit comments by 2027-01-27 if affected; no rate change yet.'
where url like '%/2026-24821/%';

update compliance_updates set
  fr_document_number='2026-24600', published_date='2026-12-04', effective_date='2026-12-04',
  status='Effective', kind='legal_change',
  agency='Trade Representative, Office of United States',
  pdf_url='https://www.govinfo.gov/content/pkg/FR-2026-12-04/pdf/2026-24600.pdf',
  raw_text_url='https://www.federalregister.gov/documents/full_text/text/2026/12/04/2026-24600.txt',
  required_action='Apply from the effective date; verify against the official notice before filing.'
where url like '%/2026-24600/%';
