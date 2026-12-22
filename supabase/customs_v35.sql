-- customs_v35.sql — 10-digit statistical suffixes for HTS autocomplete (DDL).
-- Source: USITC HTS 2026 Rev 24 full JSON (hts.usitc.gov exportList,
-- downloaded 2026-12-22). 19949 ten-digit rows (chapters 01-98; chapter 99
-- additional-duty headings have no 10-digit statistical lines).
-- description = full hierarchical path (heading > subheading > 8-digit
-- line > statistical suffix), Flexport-style.
--
-- RUN ORDER (Supabase SQL editor, after customs_v34):
--   1. this file (customs_v35.sql) — table + RLS + index
--   2. customs_v35_p1.sql ... customs_v35_p16.sql — seed rows, any order,
--      idempotent upserts, safe to re-run
-- Until the seed parts run, /api/public/hts-autocomplete falls back to
-- 8-digit lines from hts_schedule (dropdown still works, 8-digit codes).

create table if not exists hts_statistical (
  hts_no text primary key,          -- dotted 10-digit, e.g. 3919.10.10.10
  description text not null,        -- full hierarchical description path
  unit text not null default '',
  revision text not null default ''
);
alter table hts_statistical enable row level security;
drop policy if exists "hts statistical read" on hts_statistical;
create policy "hts statistical read" on hts_statistical
  for select to anon, authenticated using (true);
create index if not exists hts_statistical_prefix_idx
  on hts_statistical (hts_no text_pattern_ops);

-- Verify after all parts:
--   select count(*) from hts_statistical;            -- expect 19949
--   select hts_no, description from hts_statistical
--     where hts_no like '3919.10%' order by hts_no;
