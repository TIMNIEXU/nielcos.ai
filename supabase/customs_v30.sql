-- ============================================================
-- nielcos.ai customs v30: replace the ch.72/73/76 chapter
-- blankets (v12) with Note 31(b) enumerated-line rules
-- (9903.91.01) — 2026-12-18. Tim approved 2026-12-18.
--
-- Background: v12 seeded three whole-chapter '301-CN' 25%
-- blankets ('72'/'73'/'76', 2024-09-27) for the four-year
-- review steel/aluminum increase. Note 31(b) is NOT whole
-- chapters: it enumerates 352 items — 4 descriptive
-- 10-digit items (6307.90.9842/44/50/75 masks, 8507.60.0010
-- EV batteries; since superseded by subdivisions (h)/(g),
-- handled in v29) plus 348 eight-digit subheadings, of
-- which 324 are in ch.72/73/76 (72: 213, 73: 79, 76: 32)
-- and 24 elsewhere (inserted in v29). Source: 89 FR 76581
-- (2024-09-18), Annex A, Note 31(b) items (5)-(352),
-- FR pp. 76602-76604.
--
-- Audit (customs_v30_audit.md): of the 324 enumerated
-- ch.72/73/76 lines, 317 already hold a classic List 4A
-- 7.5% key (v10 seed) and 7 hold no classic key. The
-- blankets overstate 51 non-enumerated current lines:
-- 39 at classic List 4A 7.5% shown as 25% (+17.5 pts) and
-- 12 with no classic list shown as 25% (+25 pts; a 13th,
-- 7202.70.00, already has the v19 [NOT SUBJECT] carve-out).
-- 201 non-enumerated lines at classic 25% showed the right
-- rate under the wrong provision (9903.91.01 blanket
-- instead of their classic 9903.88 heading).
--
-- Change:
--  1. UPDATE the 317 enumerated keys in place: rate 25,
--     effective_from 2024-09-27, 9903.91.01 source/note.
--     (Correction of an existing key must be UPDATE, not
--     INSERT — NOT EXISTS would silently block the insert.)
--  2. INSERT the 7 enumerated lines with no classic key.
--  3. INSERT [NOT SUBJECT] carve-outs for the 12
--     non-enumerated, no-classic-list lines, so the matcher
--     suppresses the "classic 301 may be understated"
--     warning on lines verified to owe no 301-CN. Rate 0,
--     display-suppressed; forced-labor 301 still applies.
--  4. DELETE the three chapter blankets.
-- Non-enumerated lines with a classic key keep it (7.5% or
-- 25% under their classic heading). 7202.70.00 (v19
-- carve-out) and 7202.80.00 (v21 List 3 correction +
-- 301-FL Note 52(b) carve-out) are untouched: neither is
-- enumerated, neither key is in the UPDATE set.
-- Section 232 rules are untouched; 232 stacking and the
-- 301-FL $0 flip (9903.05.90) behave as before.
--
-- Run in the Supabase SQL editor, after customs_v29.sql.
-- Re-runnable: UPDATEs are idempotent, INSERTs guarded,
-- DELETE is a no-op once the blankets are gone.
-- ============================================================

-- 1) Enumerated lines with an existing classic key: raise
--    in place to the Note 31(b) rate/provision (317 keys).
update additional_duties
set rate = 25,
    effective_from = '2024-09-27',
    source = 'USTR 2024 Section 301 four-year review — steel/aluminum increase to 25% (9903.91.01, Note 31(b))',
    note = '2024 Section 301 review (Note 31(b) enumerated line): raised to 25% under 9903.91.01 from 2024-09-27, replacing the classic List rate; stacks with Section 232. Product exclusions not modeled; verify before filing.'
where duty_type = '301-CN' and origin_country = 'CHINA'
  and hts_prefix in (
  ('72061000'),('72069000'),('72071100'),('72071200'),('72071900'),('72072000'),
  ('72081015'),('72081030'),('72081060'),('72082530'),('72082560'),('72082600'),
  ('72082700'),('72083600'),('72083700'),('72083800'),('72083900'),('72084030'),
  ('72084060'),('72085100'),('72085200'),('72085300'),('72085400'),('72089000'),
  ('72091500'),('72091600'),('72091700'),('72091815'),('72091825'),('72091860'),
  ('72092500'),('72092600'),('72092700'),('72092800'),('72099000'),('72101100'),
  ('72101200'),('72103000'),('72104100'),('72104900'),('72105000'),('72106100'),
  ('72106900'),('72107030'),('72107060'),('72109010'),('72109060'),('72109090'),
  ('72111300'),('72111400'),('72111915'),('72111920'),('72111930'),('72111945'),
  ('72111960'),('72111975'),('72112315'),('72112320'),('72112330'),('72112345'),
  ('72112360'),('72112920'),('72112945'),('72112960'),('72119000'),('72121000'),
  ('72122000'),('72123010'),('72123030'),('72123050'),('72124010'),('72124050'),
  ('72125000'),('72126000'),('72131000'),('72132000'),('72139130'),('72139145'),
  ('72139160'),('72139900'),('72142000'),('72143000'),('72149100'),('72149900'),
  ('72151000'),('72155000'),('72159010'),('72159050'),('72161000'),('72162100'),
  ('72162200'),('72163100'),('72163200'),('72163300'),('72164000'),('72165000'),
  ('72169900'),('72171010'),('72171020'),('72171030'),('72171050'),('72171060'),
  ('72171070'),('72171080'),('72171090'),('72172015'),('72172030'),('72172045'),
  ('72172060'),('72172075'),('72173015'),('72173030'),('72173060'),('72173075'),
  ('72179010'),('72179050'),('72181000'),('72189100'),('72189900'),('72191100'),
  ('72191200'),('72191300'),('72191400'),('72192100'),('72192200'),('72192300'),
  ('72192400'),('72193100'),('72193200'),('72193300'),('72193400'),('72193500'),
  ('72199000'),('72201210'),('72201250'),('72202010'),('72202060'),('72202070'),
  ('72202080'),('72209000'),('72210000'),('72221100'),('72221900'),('72222000'),
  ('72223000'),('72224030'),('72224060'),('72230010'),('72230050'),('72230090'),
  ('72241000'),('72249000'),('72251100'),('72251900'),('72253011'),('72253030'),
  ('72253051'),('72253070'),('72254011'),('72254030'),('72254051'),('72254070'),
  ('72255011'),('72255060'),('72255070'),('72255080'),('72259100'),('72259200'),
  ('72259900'),('72261110'),('72261190'),('72261910'),('72261990'),('72262000'),
  ('72269105'),('72269115'),('72269125'),('72269150'),('72269170'),('72269180'),
  ('72269210'),('72269230'),('72269250'),('72269270'),('72269280'),('72269901'),
  ('72271000'),('72272000'),('72279010'),('72279020'),('72279060'),('72282010'),
  ('72282050'),('72283040'),('72283060'),('72283080'),('72284000'),('72285010'),
  ('72285050'),('72286010'),('72286060'),('72286080'),('72287030'),('72287060'),
  ('72292000'),('72299010'),('72299050'),('72299090'),('73011000'),('73021010'),
  ('73021050'),('73029010'),('73029090'),('73041100'),('73041910'),('73041950'),
  ('73042200'),('73042360'),('73042430'),('73042440'),('73042460'),('73042910'),
  ('73042920'),('73042931'),('73042941'),('73042950'),('73042961'),('73043130'),
  ('73043160'),('73043900'),('73044900'),('73045110'),('73045150'),('73045910'),
  ('73045920'),('73045960'),('73045980'),('73049010'),('73049070'),('73051110'),
  ('73051150'),('73051210'),('73051250'),('73051910'),('73051950'),('73052020'),
  ('73052040'),('73052060'),('73052080'),('73053120'),('73053140'),('73053160'),
  ('73053910'),('73053950'),('73059010'),('73059050'),('73061100'),('73061910'),
  ('73061951'),('73062130'),('73062140'),('73062180'),('73062910'),('73062920'),
  ('73062931'),('73062941'),('73062960'),('73062981'),('73063010'),('73063030'),
  ('73063050'),('73064010'),('73064050'),('73065010'),('73065030'),('73065050'),
  ('73066110'),('73066130'),('73066150'),('73066170'),('73066910'),('73066930'),
  ('73066970'),('73069010'),('73069050'),('76011030'),('76011060'),('76012030'),
  ('76012060'),('76012090'),('76041010'),('76041030'),('76041050'),('76042100'),
  ('76042910'),('76042930'),('76042950'),('76051100'),('76051900'),('76052100'),
  ('76052900'),('76061130'),('76061160'),('76061230'),('76061260'),('76069130'),
  ('76069160'),('76069230'),('76069260'),('76071130'),('76071160'),('76071190'),
  ('76071960'),('76072010'),('76081000'),('76082000'),('76090000')
  );

-- 2) Enumerated lines with no classic key (7 lines:
--    72026000, 72029340, 72029380, 72102000, 72159030, 73024000, 73042330).
insert into additional_duties
  (duty_type, hts_prefix, origin_country, rate, basis, effective_from, source, note)
select '301-CN', v.code, 'CHINA', 25, 'full_value', '2024-09-27',
  'USTR 2024 Section 301 four-year review — steel/aluminum increase to 25% (9903.91.01, Note 31(b))',
  '2024 Section 301 review (Note 31(b) enumerated line): raised to 25% under 9903.91.01 from 2024-09-27, replacing the classic List rate; stacks with Section 232. Product exclusions not modeled; verify before filing.'
from (values
  ('72026000'),('72029340'),('72029380'),('72102000'),('72159030'),('73024000'),
  ('73042330')
) as v(code)
where not exists (
  select 1 from additional_duties d
  where d.duty_type = '301-CN'
    and d.hts_prefix = v.code
    and d.origin_country = 'CHINA'
);

-- 3) Non-enumerated lines with no classic list (12 lines):
--    verified no 301-CN; carve-out suppresses the
--    understated-estimate warning only.
insert into additional_duties
  (duty_type, hts_prefix, origin_country, rate, basis, effective_from, source, note)
select '301-CN', v.code, 'CHINA', 0, 'full_value', '2024-09-27',
  'USTR 2024 Section 301 four-year review — steel/aluminum increase to 25% (9903.91.01, Note 31(b))',
  '[NOT SUBJECT] Not enumerated in Note 31(b) (9903.91.01) and on no classic Section 301 list; no 301-CN applies (forced-labor 301 still applies). Carve-out added in v30 when the ch.72/73/76 blankets were removed; verify before filing.'
from (values
  ('72029980'),('73211900'),('73239150'),('73239300'),('73239950'),('76151020'),
  ('76151071'),('72141000'),('73211200'),('73218110'),('73239930'),('73239970')
) as v(code)
where not exists (
  select 1 from additional_duties d
  where d.duty_type = '301-CN'
    and d.hts_prefix = v.code
    and d.origin_country = 'CHINA'
);

-- 4) Remove the whole-chapter blankets (v12).
delete from additional_duties
where duty_type = '301-CN' and origin_country = 'CHINA'
  and hts_prefix in ('72', '73', '76');

-- Verification:
-- (a) expect 0 rows (blankets gone):
select count(*) from additional_duties
where duty_type = '301-CN' and hts_prefix in ('72','73','76');
-- (b) expect 324 rows at rate 25 / 2024-09-27
--     (324 enumerated ch.72/73/76 lines):
select count(*) from additional_duties
where duty_type = '301-CN' and origin_country = 'CHINA'
  and rate = 25 and effective_from = '2024-09-27'
  and note like '%Note 31(b) enumerated line%';
-- After running, duty-lookup (origin China) must show:
--   7219.11.00 (enumerated): MFN Free + 301-CN 25%
--     (9903.91.01) + 232 50% + 301-FL-EXCL $0 = 75.00%
--   7601.10.30 (enumerated, ch.76): MFN 2.6% + 301-CN 25%
--     + 232 50% (aluminum declared) + 301-FL-EXCL $0
--     = 77.60%
--   7323.93.00 (non-enumerated, no classic list): MFN 2%
--     + no 301-CN line + 301-FL 12.5% = 14.50% before any
--     232 derivative duty (steel declared: +25% 232 and
--     FL flips to $0). Was overstated by the blanket.
--   7202.70.00: MFN 4.5% + 301-FL 12.5% = 17.00% (unchanged)
--   7202.80.00: MFN 5.6% + List 3 25% + 301-FL-EXCL $0
--     = 30.60% (unchanged)
