-- ============================================================
-- nielcos.ai customs v27: Section 301 List 3 — heading 9405
-- renumbered subheadings (9903.88.03, U.S. Note 20(f))
-- — 2026-12-17.
--
-- What was wrong: 9405.29.40.10 / China showed 16.20%
--   (3.7% MFN + 12.5% 301-FL)
-- while Flexport shows 41.20% (3.7 + 12.5 + 25% List 3).
-- Flexport is right: 9405.29.40 is in Note 20(f) / List 3.
--
-- Root cause: customs_v10 seeded List 3 from the pre-2022
-- HTS numbering (9405.10 / 9405.20 / 9405.30 / 9405.40 /
-- 9405.60). The current HTS split those lines by LED vs
-- other (9405.11/19, 9405.21/29, 9405.31/39, 9405.41/42/49,
-- 9405.61/69), so no 301-CN rule matched the new codes and
-- only the classic-301 warning fired.
--
-- Change: '301-CN' 25% rules for the current 9405 lines that
-- descend from the List 3 lines in v10. 9405.50 and parts
-- (9405.91/92/99) kept their numbers and are already seeded.
-- No code change.
--
-- Caveat: product exclusions (9903.88.13 etc.) not modeled,
-- same as v10; verify before filing.
--
-- Run in the Supabase SQL editor, after customs_v26.sql.
-- Re-runnable: inserts are guarded by NOT EXISTS.
-- ============================================================

insert into additional_duties
  (duty_type, hts_prefix, origin_country, rate, basis, effective_from, source, note)
select '301-CN', v.code, 'CHINA', 25, 'full_value', '2019-05-10',
  'USTR Section 301 List 3 (Tranche 3), 83 FR 47974; HTS renumbering fix v27',
  'Classic Section 301 List 3 25% (9903.88.03, Note 20(f)). Current-HTS 9405 line descending from a v10 List 3 line — product exclusions not modeled; verify before filing.'
from (values
  ('94051140'),('94051160'),('94051180'),
  ('94051940'),('94051960'),('94051980'),
  ('94052140'),('94052160'),('94052180'),
  ('94052940'),('94052960'),('94052980'),
  ('94053100'),('94053900'),
  ('94054140'),('94054160'),('94054182'),('94054184'),
  ('94054240'),('94054260'),('94054282'),('94054284'),
  ('94054900'),
  ('94056120'),('94056140'),('94056160'),
  ('94056920'),('94056940'),('94056960')
) as v(code)
where not exists (
  select 1 from additional_duties d
  where d.duty_type = '301-CN'
    and d.hts_prefix = v.code
    and d.origin_country = 'CHINA'
);

-- Verification (expected: 29 rows, all rate 25):
select count(*) from additional_duties
where duty_type = '301-CN' and origin_country = 'CHINA'
  and hts_prefix like '9405%'
  and note like '%renumbering fix v27%';
-- After running, duty-lookup for 9405.29.40.10, origin China
-- must show: MFN 3.7% + 301-CN 25% (9903.88.03) + 301-FL
-- 12.5% = 41.20% total, matching Flexport.
