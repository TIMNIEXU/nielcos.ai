-- ============================================================
-- nielcos.ai customs v29: Section 301 four-year review
-- (9903.91 / 9903.92.10, Chapter 99 U.S. Note 31) full-table
-- audit — 2026-12-17. Approved by Tim 2026-12-17 evening.
--
-- What was wrong (live, China origin, 2026-12-17): only part
-- of Note 31 was modeled (v11 semiconductors blanket, v12
-- steel/aluminum chapter blanket, v15 EV batteries). Gloves
-- 4015.12.10, syringes 9018.31.00, needles 9018.32.00 showed
-- only forced-labor 12.5% (actual +100%); EV 8703.80.00
-- showed 25% (actual 100%); masks showed 7.5% (actual 50%
-- on five 10-digit lines); solar cells, polysilicon, wafers,
-- graphite, magnets, tungsten, critical minerals, cranes
-- were missing or mislabeled.
--
-- Audit basis (each subdivision verified against primary
-- text): 89 FR 76581 (2024-09-18) Annex A/C = Note 31 legal
-- text; 89 FR 101682 (2024-12-16) tungsten/polysilicon/
-- wafers + glove technical correction; CBP CSMS #62411889
-- and #63577329; HTS 2026 Rev.24 Note 31 transcription
-- cross-checks (tarifftrust/htshero). 9903.91 rates REPLACE
-- the classic List rate (Annex C deletes those lines from
-- Note 20); forced-labor 12.5% stacks on top (232 lines
-- excepted, matcher flips FL to $0). Full table:
-- customs_v29_audit.md.
--
-- Modeling notes / matcher constraints
-- (lib/additionalDuties.ts): no entry-date filter —
-- effective_from is only the supersede ordering key (later
-- date wins; tie = longest prefix). Corrections to an
-- existing (301-CN, prefix, CHINA) key are UPDATEs, not
-- INSERTs (NOT EXISTS would silently block the insert and
-- the old wrong rate would keep winning — v20/v21 lesson).
--
-- NOT modeled here, deliberately:
-- * 9903.91.12 chassis +100% and 9903.91.14 crane +100%
--   (Note 31(k)/(l), maritime/shipbuilding 301 action) are
--   SUSPENDED until 2027-01-09 23:59 ET (FR Doc. 2026-22867);
--   headings now read effective 2027-01-10. Inserting them
--   now would display immediately (no entry-date filter) and
--   overstate. Ready-to-run inserts are at the end of this
--   file, COMMENTED OUT — uncomment on/after 2027-01-10 if
--   the suspension lapses. Until then chassis stay at
--   classic List 3 25% and STS cranes at 9903.92.10 25%
--   (added below; previously missing).
-- * 9903.91.13/.15/.16 attestation/contract exceptions and
--   the (l) non-China-origin crane scope cannot be expressed
--   by origin+prefix rules; see audit report.
-- * (b) steel/aluminum: v12 chapter blanket 72/73/76 at 25%
--   is RETAINED. Note 31(b) enumerates 348 lines (324 in
--   72/73/76); the blanket overstates lines outside the
--   enumeration whose classic rate is below 25%. Replacing
--   it with the 348 enumerated lines is recommended as v30
--   (needs the full enumerated list transcribed + checked);
--   the 24 non-72/73/76 (b) lines are added below.
-- * (e) 9903.91.04 (disposable masks 25%, 2025 only) expired
--   2026-01-01; superseded by (h) 50% below. Not inserted.
-- * (f)(ii) semiconductor increase scheduled 2027-06-23,
--   rate not yet announced. Not preset.
--
-- Run in the Supabase SQL editor, after customs_v28.sql.
-- Re-runnable: inserts guarded by NOT EXISTS; updates are
-- idempotent value sets.
-- ============================================================


-- (b) 9903.91.01 +25% 2024-09-27: 23 non-72/73/76 lines with no existing rule (critical minerals, Zn/Sn/W/Ta/Cr/In)
insert into additional_duties
  (duty_type, hts_prefix, origin_country, rate, basis, effective_from, source, note)
select '301-CN', v.code, 'CHINA', 25, 'full_value', '2024-09-27',
  'USTR Section 301 four-year review, 89 FR 76581; Note 31 audit v29',
  'Section 301 2024 review: critical minerals / base metals 25% since 2024-09-27 (9903.91.01, Note 31(b)). Replaces classic List rate — not additive. Verify before filing.'
from (values
  ('26020000'),
  ('26050000'),
  ('26060000'),
  ('26080000'),
  ('26100000'),
  ('26110060'),
  ('28259030'),
  ('28418000'),
  ('28444100'),
  ('28444200'),
  ('28444300'),
  ('28444400'),
  ('28499030'),
  ('79011100'),
  ('79011210'),
  ('79011250'),
  ('79012000'),
  ('80011000'),
  ('80012000'),
  ('81011000'),
  ('81032000'),
  ('81122100'),
  ('81129230')
) as v(code)
where not exists (
  select 1 from additional_duties d
  where d.duty_type = '301-CN'
    and d.hts_prefix = v.code
    and d.origin_country = 'CHINA'
);


-- (b) correction: 8507.90.40 lead-acid battery parts, List 4A 7.5% seed -> 25% (existing key, UPDATE)
update additional_duties
set rate = 25, effective_from = '2024-09-27',
    source = 'USTR Section 301 four-year review, 89 FR 76581; Note 31 audit v29',
    note = 'Section 301 2024 review: lead-acid battery parts 25% since 2024-09-27 (9903.91.01, Note 31(b)). Correction of List 4A 7.5% seed — 9903.91 rate replaces classic rate. Verify before filing.'
where duty_type = '301-CN' and origin_country = 'CHINA'
  and hts_prefix in ('85079040');


-- (c) 9903.91.02 +50% 2024-09-27: solar cells 8541.42.00 / modules 8541.43.00 (previously only covered by v11 8541 blanket, removed below)
insert into additional_duties
  (duty_type, hts_prefix, origin_country, rate, basis, effective_from, source, note)
select '301-CN', v.code, 'CHINA', 50, 'full_value', '2024-09-27',
  'USTR Section 301 four-year review, 89 FR 76581; Note 31 audit v29',
  'Section 301 2024 review: solar cells/modules 50% since 2024-09-27 (9903.91.02, Note 31(c)). Replaces classic List rate — not additive. Verify before filing.'
from (values
  ('85414200'),
  ('85414300')
) as v(code)
where not exists (
  select 1 from additional_duties d
  where d.duty_type = '301-CN'
    and d.hts_prefix = v.code
    and d.origin_country = 'CHINA'
);


-- (d) 9903.91.03 +100% 2024-09-27: 8 EV lines, List 1 25% seed -> 100% (existing keys, UPDATE)
update additional_duties
set rate = 100, effective_from = '2024-09-27',
    source = 'USTR Section 301 four-year review, 89 FR 76581; Note 31 audit v29',
    note = 'Section 301 2024 review: electric vehicles 100% since 2024-09-27 (9903.91.03, Note 31(d)). Correction of List 1 25% seed — 9903.91 rate replaces classic rate. Verify before filing.'
where duty_type = '301-CN' and origin_country = 'CHINA'
  and hts_prefix in ('87024031','87024061','87029031','87029061','87036000','87037000','87038000','87039001');


-- (d) 9903.91.03 +100%: syringes 9018.31.00 / needles 9018.32.00 (no existing rule)
insert into additional_duties
  (duty_type, hts_prefix, origin_country, rate, basis, effective_from, source, note)
select '301-CN', v.code, 'CHINA', 100, 'full_value', '2024-09-27',
  'USTR Section 301 four-year review, 89 FR 76581; Note 31 audit v29',
  'Section 301 2024 review: syringes/needles 100% since 2024-09-27 (9903.91.03, Note 31(d); enteral-syringe exclusion 9903.91.10 expired 2026-01-01). Verify before filing.'
from (values
  ('90183100'),
  ('90183200')
) as v(code)
where not exists (
  select 1 from additional_duties d
  where d.duty_type = '301-CN'
    and d.hts_prefix = v.code
    and d.origin_country = 'CHINA'
);


-- (f) 9903.91.05 +50% 2025-01-01: remove v11 heading blanket
-- '8541' (overbroad: LED 8541.41.00 and piezo crystals
-- 8541.60.00 are in no Note 31 subdivision; solar 8541.42/.43
-- belong to (c) above). Replaced by the 11 enumerated lines.
delete from additional_duties
where duty_type = '301-CN' and origin_country = 'CHINA'
  and hts_prefix = '8541';


-- (f) enumerated 8541 lines with no existing rule (6)
insert into additional_duties
  (duty_type, hts_prefix, origin_country, rate, basis, effective_from, source, note)
select '301-CN', v.code, 'CHINA', 50, 'full_value', '2025-01-01',
  'USTR Section 301 four-year review, 89 FR 76581; Note 31 audit v29',
  'Section 301 2024 review: semiconductors 50% since 2025-01-01 (9903.91.05, Note 31(f)). Replaces classic List rate — not additive. Verify before filing.'
from (values
  ('85414910'),
  ('85414970'),
  ('85414980'),
  ('85414995'),
  ('85415100'),
  ('85415900')
) as v(code)
where not exists (
  select 1 from additional_duties d
  where d.duty_type = '301-CN'
    and d.hts_prefix = v.code
    and d.origin_country = 'CHINA'
);


-- (f) corrections: 5 seeded 8541 lines + polysilicon 2804.61.00 + wafers 3818.00.00, 25% seed -> 50% (existing keys, UPDATE)
update additional_duties
set rate = 50, effective_from = '2025-01-01',
    source = 'USTR Section 301 four-year review, 89 FR 76581; Note 31 audit v29',
    note = 'Section 301 2024 review: semiconductors/polysilicon/wafers 50% since 2025-01-01 (9903.91.05, Note 31(f); polysilicon/wafers added 89 FR 101682). Correction of classic List seed — 9903.91 rate replaces classic rate. Verify before filing.'
where duty_type = '301-CN' and origin_country = 'CHINA'
  and hts_prefix in ('85411000','85412100','85412900','85413000','85419000','28046100','38180000');


-- (f) 8542 blanket retained (equals the 5 enumerated lines); note corrected 9903.91.02 -> 9903.91.05
update additional_duties
set rate = 50, effective_from = '2025-01-01',
    source = 'USTR Section 301 four-year review, 89 FR 76581; Note 31 audit v29',
    note = 'Section 301 2024 review: semiconductors (heading 8542, all 5 enumerated lines) 50% since 2025-01-01 (9903.91.05, Note 31(f)). Replaces classic List rate — not additive. Verify before filing.'
where duty_type = '301-CN' and origin_country = 'CHINA'
  and hts_prefix in ('8542');


-- (g) 9903.91.06 +25% 2026-01-01: graphite (3) + metal permanent magnets 8505.11.00 (8505.19 NOT included)
insert into additional_duties
  (duty_type, hts_prefix, origin_country, rate, basis, effective_from, source, note)
select '301-CN', v.code, 'CHINA', 25, 'full_value', '2026-01-01',
  'USTR Section 301 four-year review, 89 FR 76581; Note 31 audit v29',
  'Section 301 2024 review: natural graphite / metal permanent magnets 25% since 2026-01-01 (9903.91.06, Note 31(g)). Verify before filing.'
from (values
  ('25041010'),
  ('25041050'),
  ('25049000'),
  ('85051100')
) as v(code)
where not exists (
  select 1 from additional_duties d
  where d.duty_type = '301-CN'
    and d.hts_prefix = v.code
    and d.origin_country = 'CHINA'
);


-- (g) correction: 8507.60.00 whole line, List 4A 7.5% seed -> 25% (existing key, UPDATE; v15 10-digit EV rule same rate)
update additional_duties
set rate = 25, effective_from = '2026-01-01',
    source = 'USTR Section 301 four-year review, 89 FR 76581; Note 31 audit v29',
    note = 'Section 301 2024 review: lithium-ion batteries (whole 8507.60.00) 25% since 2026-01-01 (9903.91.06, Note 31(g); EV line .0010 was 25% under 9903.91.01 from 2024-09-27, see v15). Correction of List 4A 7.5% seed. Verify before filing.'
where duty_type = '301-CN' and origin_country = 'CHINA'
  and hts_prefix in ('85076000');


-- (h) 9903.91.07 +50% 2026-01-01: five 10-digit mask/respirator lines only (6307.90.98 other suffixes stay List 4A 7.5%)
insert into additional_duties
  (duty_type, hts_prefix, origin_country, rate, basis, effective_from, source, note)
select '301-CN', v.code, 'CHINA', 50, 'full_value', '2026-01-01',
  'USTR Section 301 four-year review, 89 FR 76581; Note 31 audit v29',
  'Section 301 2024 review: textile respirators/facemasks (this statistical line only) 50% since 2026-01-01 (9903.91.07, Note 31(h)). Other 6307.90.98 suffixes are NOT covered. Verify before filing.'
from (values
  ('6307909842'),
  ('6307909844'),
  ('6307909850'),
  ('6307909870'),
  ('6307909875')
) as v(code)
where not exists (
  select 1 from additional_duties d
  where d.duty_type = '301-CN'
    and d.hts_prefix = v.code
    and d.origin_country = 'CHINA'
);


-- (i) 9903.91.08 +100% 2026-01-01: gloves 4015.12.10 only
insert into additional_duties
  (duty_type, hts_prefix, origin_country, rate, basis, effective_from, source, note)
select '301-CN', v.code, 'CHINA', 100, 'full_value', '2026-01-01',
  'USTR Section 301 four-year review, 89 FR 76581; Note 31 audit v29',
  'Section 301 2024 review: medical/surgical rubber gloves 100% since 2026-01-01 (9903.91.08, Note 31(i); was 50% in 2025 under 9903.91.05). 4015.12.90 / 4015.19 NOT covered. Verify before filing.'
from (values
  ('40151210')
) as v(code)
where not exists (
  select 1 from additional_duties d
  where d.duty_type = '301-CN'
    and d.hts_prefix = v.code
    and d.origin_country = 'CHINA'
);


-- (j) 9903.91.11 +25% 2025-01-01: tungsten 8101.94.00/.99.10/.99.80 (do not blanket 8101)
insert into additional_duties
  (duty_type, hts_prefix, origin_country, rate, basis, effective_from, source, note)
select '301-CN', v.code, 'CHINA', 25, 'full_value', '2025-01-01',
  'USTR Section 301 four-year review modification, 89 FR 101682; Note 31 audit v29',
  'Section 301 2024 review: tungsten products 25% since 2025-01-01 (9903.91.11, Note 31(j)). Tungsten powder 8101.10.00 is under 9903.91.01 instead. Verify before filing.'
from (values
  ('81019400'),
  ('81019910'),
  ('81019980')
) as v(code)
where not exists (
  select 1 from additional_duties d
  where d.duty_type = '301-CN'
    and d.hts_prefix = v.code
    and d.origin_country = 'CHINA'
);


-- Cranes: current 9903.92.10 +25% for STS gantry cranes in 8426.19.00 (previously missing; descriptive scope — see note)
insert into additional_duties
  (duty_type, hts_prefix, origin_country, rate, basis, effective_from, source, note)
select '301-CN', v.code, 'CHINA', 25, 'full_value', '2024-09-27',
  'USTR Section 301 four-year review, 89 FR 76581; Note 31 audit v29',
  'Section 301 2024 review: ship-to-shore gantry cranes 25% since 2024-09-27 (9903.92.10; other cranes in 8426.19.00 enter under 9903.92.80 with no additional duty — verify crane type). +100% under 9903.91.14 is suspended until 2027-01-09 (FR Doc. 2026-22867) and would STACK on this 25%. Verify before filing.'
from (values
  ('84261900')
) as v(code)
where not exists (
  select 1 from additional_duties d
  where d.duty_type = '301-CN'
    and d.hts_prefix = v.code
    and d.origin_country = 'CHINA'
);


-- ============================================================
-- COMMENTED OUT — do not run before 2027-01-10, and only if
-- the suspension (FR Doc. 2026-22867, through 2027-01-09
-- 23:59 ET) lapses without extension.
-- Chassis 9903.91.12 +100%: whether it stacks on or replaces
-- classic List 3 25% was NOT verified in this audit — confirm
-- Note 31(a)/(k) text or CBP CSMS before uncommenting. If it
-- stacks, '301-CN' single-line matcher cannot show both;
-- use a merged 125% UPDATE or a new duty_type.
-- Crane 9903.91.14 +100% STACKS on 9903.92.10 25% (Note
-- 31(l)(i) explicit) — same matcher constraint; merged
-- 125% UPDATE on 84261900 or new duty_type required.
-- ============================================================
-- update additional_duties set rate = 100,
--   effective_from = '2027-01-10', note = '...'
-- where duty_type='301-CN' and origin_country='CHINA'
--   and hts_prefix in ('8716390090','87169030','87169050');
-- (8716.39.0090 is a 10-digit statistical line; other
--  8716.39.00 suffixes / non-chassis articles = 9903.91.13,
--  base rate only, cannot be auto-separated by prefix.)

-- Verification (expected counts after run):
select count(*) as v29_note31_rules from additional_duties
where duty_type = '301-CN' and origin_country = 'CHINA'
  and note like '%Note 31%';
-- Expected duty-lookup (origin China, after run):
--   4015.12.10  gloves:    Free + 100 (9903.91.08) + 12.5 FL = 112.50%
--   9018.31.00  syringes:  Free + 100 (9903.91.03) + 12.5 FL = 112.50%
--   8703.80.00  EV:        2.5  + 100 (9903.91.03) + 12.5 FL = 115.00%
--   6307.90.9842 mask:     7    + 50  (9903.91.07) + 12.5 FL = 69.50%
--   8716.39.00  chassis:   Free + 25 List 3 + 12.5 FL = 37.50%
--     (9903.91.12 +100% suspended to 2027-01-09 — NOT included)
--   8426.19.00  STS crane: Free + 25 (9903.92.10) + 12.5 FL = 37.50%
--     (9903.91.14 +100% suspended likewise)
--   8541.41.00  LED:       no 301-CN line (blanket removed)
