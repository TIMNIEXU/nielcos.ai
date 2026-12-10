-- ============================================================
-- nielcos.ai customs v26: Section 232 auto parts — tire lines
-- (9903.94.05, U.S. Note 33(g) to Chapter 99) — 2026-12-10.
--
-- What was wrong: 4011.10.10.10 / Vietnam showed 16.50%
--   (4% MFN + 12.5% 301-FL blanket)
-- while Flexport's tariff simulator shows 29.00%
--   (4% MFN + 25% 9903.94.05, FL $0 via 9903.05.90).
-- Flexport is right: Note 33(g) enumerates the tire lines below
-- as automobile parts, +25% since 2025-05-03. Our 232 auto-parts
-- coverage was added per verified case (v15/v16/v18) and never
-- included Chapter 40 tires.
--
-- Change: '232' headline rules for the Note 33(g) tire lines.
-- Once a 232 rule matches, lib/additionalDuties.ts already flips
-- the blanket 301-FL into the $0 9903.05.90 exclusion line.
-- No code change.
--
-- Caveats (same as v15/v16/v18): origin tiers for UK / Japan /
-- EU / South Korea (9903.94.32/.33/.42-.45/.52-.55/.62/.63) and
-- USMCA content offsets are NOT modeled; the flat 25% is the
-- general 9903.94.05 rate. Articles that are listed but are not
-- parts of passenger vehicles / light trucks enter under
-- 9903.94.06 instead — verify before filing.
--
-- Run in the Supabase SQL editor, after customs_v25.sql.
-- Re-runnable: inserts are guarded by NOT EXISTS.
-- ============================================================

insert into additional_duties
  (duty_type, hts_prefix, origin_country, rate, basis, effective_from, source, note)
select v.duty_type, v.hts_prefix, v.origin_country, v.rate, v.basis,
       v.effective_from::date, v.source, v.note
from (values
  ('232','40111010','',25,'full_value','2025-05-03','Section 232 automobiles and auto parts proclamation','Section 232 auto parts: radial tires for motor cars (4011.10.10) 25% since 2025-05-03 (9903.94.05, Note 33(g)). Origin tiers/USMCA offsets not modeled; verify before filing.'),
  ('232','40111050','',25,'full_value','2025-05-03','Section 232 automobiles and auto parts proclamation','Section 232 auto parts: other tires for motor cars (4011.10.50) 25% since 2025-05-03 (9903.94.05, Note 33(g)). Origin tiers/USMCA offsets not modeled; verify before filing.'),
  ('232','40112010','',25,'full_value','2025-05-03','Section 232 automobiles and auto parts proclamation','Section 232 auto parts: radial bus/truck tires (4011.20.10) 25% since 2025-05-03 (9903.94.05, Note 33(g)). Origin tiers/USMCA offsets not modeled; verify before filing.'),
  ('232','40121940','',25,'full_value','2025-05-03','Section 232 automobiles and auto parts proclamation','Section 232 auto parts: retreaded radial tires (4012.19.40) 25% since 2025-05-03 (9903.94.05, Note 33(g)). Origin tiers/USMCA offsets not modeled; verify before filing.'),
  ('232','40121980','',25,'full_value','2025-05-03','Section 232 automobiles and auto parts proclamation','Section 232 auto parts: other retreaded tires (4012.19.80) 25% since 2025-05-03 (9903.94.05, Note 33(g)). Origin tiers/USMCA offsets not modeled; verify before filing.'),
  ('232','40122060','',25,'full_value','2025-05-03','Section 232 automobiles and auto parts proclamation','Section 232 auto parts: used tires (4012.20.60) 25% since 2025-05-03 (9903.94.05, Note 33(g)). Origin tiers/USMCA offsets not modeled; verify before filing.'),
  ('232','401310','',25,'full_value','2025-05-03','Section 232 automobiles and auto parts proclamation','Section 232 auto parts: inner tubes for motor cars/buses/trucks (4013.10) 25% since 2025-05-03 (9903.94.05, Note 33(g)). Origin tiers/USMCA offsets not modeled; verify before filing.'),
  ('232','4016996010','',25,'full_value','2025-05-03','Section 232 automobiles and auto parts proclamation','Section 232 auto parts: rubber parts for motor vehicles (4016.99.60.10) 25% since 2025-05-03 (9903.94.05, Note 33(g)). Origin tiers/USMCA offsets not modeled; verify before filing.')
) as v(duty_type, hts_prefix, origin_country, rate, basis, effective_from, source, note)
where not exists (
  select 1 from additional_duties d
  where d.duty_type = v.duty_type
    and d.hts_prefix = v.hts_prefix
    and d.origin_country = v.origin_country
);

-- Verification (expected: 8 rows, all rate 25, effective 2025-05-03):
select count(*) from additional_duties
where duty_type = '232' and note like '%Note 33(g)%'
  and hts_prefix like '401%';
-- After running, duty-lookup for 4011.10.10.10, origin Vietnam
-- must show: MFN 4% + 232 25% + 301-FL-EXCL 0% (9903.05.90)
-- = 29.00% total, matching Flexport.
