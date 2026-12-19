-- ============================================================
-- customs_v32.sql — AD/CVD census cleanup: two phantom case numbers
-- Prepared 2026-12-19. Run in Supabase SQL Editor as project owner.
-- Idempotent: guarded deletes + targeted updates; safe to re-run.
--
-- Why: cross-checking the 852 census cases against 16,569 Federal
-- Register notice metadata records (docket_ids) found 15 cases with
-- no FR docket match. Two are proven duplicates caused by a typo in
-- Commerce's own anniversary table (opp notice 2026-10938 lists the
-- Cambodia solar AD case as "C-555-003" in the AD section):
--
--   1. C-555-003 (Cambodia solar, CVD) does not exist. Real cases:
--      A-555-003 (AD, order 2025-06-24, FR 2025-11588) and
--      C-555-004 (CVD, order 2025-06-24, FR 2025-11589) — both
--      already in the table. Live list currently shows 3 Cambodia
--      solar cases; after this delete it shows the correct 2.
--   2. A-533-849 (India Commodity Matchbooks, AD) does not exist.
--      Real cases: A-533-848 (AD) and C-533-849 (CVD) — both
--      already in the table. Live list currently shows 3 matchbook
--      cases; after this delete it shows the correct 2.
--
-- Net effect: list total 853 -> 851 (852 census incl. 2 phantoms,
-- plus seed case A-555-003 which the census missed because of the
-- same typo). True in-effect count from this census = 851.
--
-- Also fixes stale seed scope text for van-type trailers: the
-- third-country Canada cases are A-122-875 (AD, preliminary
-- affirmative 2026-08-04, FR 2026-15763) and C-122-876 (CVD,
-- terminated 2026-06-05, FR 2026-11349) — not A-122-219/C-122-218
-- as the seed wrote. China orders A-570-219/C-570-218 were issued
-- 2026-10-28 (FR 2026-21929); seed text still said "no order yet".
--
-- NOT deleted: 13 other census cases with no FR docket match in
-- the metadata pull (A-821-828, A-588-882, A-421-817, A-821-829,
-- A-357-825, C-357-826, C-583-840, C-821-824, A-557-827,
-- C-583-877, C-570-161, C-570-153, C-570-179). Several are likely
-- legitimate (recent CVD companions / old orders); verify against
-- ACCESS before any removal. See customs_v32_audit.md.
-- ============================================================

-- 1. Phantom duplicates (only delete the unverified census rows)
delete from public.ad_cvd_cases
where case_number in ('C-555-003', 'A-533-849')
  and verification_status = 'unverified';

-- 2. Van-type trailers scope text: correct Canada case numbers + order status
update public.ad_cvd_cases
set scope_summary = 'Van-type trailers (GVWR >26,000 lbs) and enumerated subassemblies thereof, including those imported through Canada (Canada AD case A-122-875, preliminary affirmative 2026-08-04; only the Chinese subassembly portion + components on the same bill of lading are subject). AD/CVD orders issued 2026-10-28 (FR 2026-21929).',
    last_verified_at = '2026-12-19',
    updated_at = now()
where case_number = 'A-570-219';

update public.ad_cvd_cases
set scope_summary = 'Same scope as the companion AD order A-570-219. Canada CVD investigation C-122-876 was terminated 2026-06-05 (FR 2026-11349). AD/CVD orders issued 2026-10-28 (FR 2026-21929).',
    last_verified_at = '2026-12-19',
    updated_at = now()
where case_number = 'C-570-218';

-- 3. Verify: expect 851 order_in_place rows; Cambodia solar = 2 rows
--    (A-555-003, C-555-004); India matchbooks = 2 rows
--    (A-533-848, C-533-849).
select count(*) as order_in_place_total
from public.ad_cvd_cases
where status = 'order_in_place';

select case_number, case_type, country, product_name
from public.ad_cvd_cases
where case_number in ('A-555-003','C-555-003','C-555-004',
                      'A-533-848','A-533-849','C-533-849')
order by case_number;
