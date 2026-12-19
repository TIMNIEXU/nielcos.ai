# customs_v31 audit — Full AD/CVD census (2026-12-18)

## Result

- **852 cases** upserted into `ad_cvd_cases`: 605 AD / 247 CVD, 75 origin countries
  (China 274, India 89, South Korea 49, Vietnam 40, Taiwan 39, Türkiye 37).
  Matches the public "≈850 orders in force" figure.
- **HTS coverage 695/852 (81.6%)** after the 2026-12-19 offline backfill (was 578/852); 157 cases `hts_references` NULL (hts_missing, see below).
- SQL is re-runnable; human-curated fields (scope_summary, exclusions,
  included_products, scope_text_original, verification_status) are never overwritten,
  and country/product_name of `verified` rows are preserved.

## Method (deviation from original plan, and why)

Original plan was reconstructing status from order/continuation/revocation notices.
Title classification showed that path is unreliable: pre-2008 order notices use
different title formats, multi-country continuation/revocation notices mix actions
per country, and the FR term search caps at 10,000 docs. Reconstructing 850 active
orders that way would silently drop or resurrect cases.

Instead the census uses Commerce's own monthly **"Opportunity To Request
Administrative Review"** notices (2025-12 → 2026-12, 13 notices). Each lists, by
anniversary month, every AD/CVD order, finding, and suspended investigation in
effect, with country, product, and case number. Twelve anniversary months = the
full in-effect universe: **804 cases** (one regex false positive `A-000-000` from
an example in the notice text was removed). Orders issued 2025-10..2026-12 have
not reached their first anniversary month, so **48 recent orders** were added from
order notices in the FR metadata pull. Total 852.

Supporting metadata pull: 16,569 unique ITA documents (1994–2026) via FR API term
queries (order/continuation/revocation/termination phrases, yearly windows for the
two order phrases to stay under the 10,000 cap), used for per-case notice history,
effective dates, and HTS source selection.

## HTS extraction

Per case, full text of the latest continuation/order notice (fallback: sunset
final, final determination, scope notices) was fetched from FR `raw_text_url`
(1,205 documents cached in `~/workspace/adcvd-full/rawtext/`). HTS codes were
regex-extracted only from windows following "HTSUS / Harmonized Tariff Schedule"
mentions in the scope text, cut at the "provided for convenience" sentence;
windows preceded by exclusion language were skipped. Formats handled include
`7604.21.00.10` and `8607.30.1000`.

**Gap + 2026-12-19 backfill:** FR returned HTTP 429 partway through full-text
retrieval; per rate-limit policy fetching stopped, leaving 274 cases without an
HTS list. Diagnosis next morning (no new FR requests): every docket-matched
candidate notice was already cached — 126 of the 274 had no docket-matched
notice in the metadata pull at all, and most of the rest listed codes *before*
the HTSUS mention ("classifiable under subheadings X, Y of the Harmonized
Tariff Schedule..."), which the forward-only extractor missed.
`extract_hts3.py` adds a backward window anchored on classifiable/classified
phrasing plus title+country-matched cached notices for no-docket cases:
**+117 cases, 578 -> 695/852 (81.6%)**, spot-checked (ferrosilicon 7202.21/29,
sodium nitrite 2834.10.1000, paper clips 8305.90.3010, wire rod 35 codes,
C-555-003 Cambodia solar 8541.42/43). Remaining 157 NULL is a retrieval/
incorporation-by-reference gap, not evidence the orders lack HTS lists; filling
them needs fresh FR full-text fetches for the no-docket cases once rate limits
allow. SQL is idempotent either way.

Known extraction noise: a code cited for an excluded product can occasionally be
captured if the exclusion sentence also mentions subject merchandise (e.g.
A-570-967 includes 7605.19 from the rectangular-wire exclusion). HTS lists are a
screening signal only — scope text is dispositive — and the SQL header says so.

## Cross-checks

- Existing seeds: `customs_v14_seed.sql` mentions 45 case numbers, 40 in census.
  Not in census: A-122-219/C-122-218 (no FR docs found — likely legacy/seed error,
  verify), A-570-194/C-570-195 (Active Anode Material, final determination
  2026-02, order may not have issued yet at census date).
  `customs_v13_seed.sql` mentions 68, 64 in census. Not in census: A-552-828
  (correctly absent — AD investigation terminated, seed itself notes this),
  A-570-977/C-570-978 High Pressure Steel Cylinders (last continuation 2017,
  sunset final 2023-01 — appears revoked; seed mention is only an exclusion note),
  A-555-003 (Cambodia solar; census has C-555-003 from the June 2026 notice —
  seed's A-555-003/C-555-004 numbering should be re-verified against the
  2025-06-24 order notice).
- Spot checks (status + HTS): A-570-967/C-570-968 Aluminum Extrusions, China,
  125 codes incl. 7604.21/7610.10; A-570-040 Truck and Bus Tires, 14 codes
  4011.20/4011.69…; C-552-829 Vietnam PVLT tires, 23 codes 4011.10.10.xx;
  A-570-051 Hardwood Plywood, 141 codes 4412.xx; A-570-979/C-570-980 CSPV cells,
  16 codes incl. 8541.42/8541.43. All present as order_in_place.
- USITC historical_orders_data.xls (2023-01) was not used: superseded by the
  monthly-notice census, which is Commerce's own current in-effect list.

## Risks / known limitations

1. **Suspended investigations & findings** are included in the monthly tables and
   therefore in the 852 (status written as `order_in_place` for all). They are a
   small minority; distinguishing them needs per-case notice review. Flagged, not
   silently separated.
2. **Revocations after listing**: a case listed in an early-2026 notice and revoked
   later in 2026 could remain. The 13-notice window ends 2026-12-03; orders issued
   or revoked 2026-12-04..18 are only partially captured (recent-order supplement
   covers issuance; late revocations are not checked).
3. **Product/country parsing** from the monthly tables: country normalized
   (e.g. "The People's Republic Of China" → China, "Rkiye" → Türkiye from the
   [uuml] encoding); 38 recent-order cases had country inferred from the case-number
   country prefix majority, 4 set manually from order titles (Laos, Algeria).
   Product names are Commerce short titles, not full scope descriptions.
4. **effective_date** is filled only where an order notice was identified in the
   metadata pull; older orders often NULL. It is informational only.
5. **Cash-deposit rates are not included** — by design (Rate Engine stays
   NOT VERIFIED; rates are exporter/producer-specific and change on review).
6. Duplicate listings: 139 cases appear in more than one monthly notice
   (anniversary/POR quirks); deduplicated by case number.

## Intermediate data

`~/workspace/adcvd-full/` (not in git): meta_all.json (16,569 docs), opp/ (13
monthly notices), opp_entries.json, recent_orders.json, cases.json (final 852 with
HTS + sources), rawtext/ (1,205 cached notice full texts), scripts
fetch_meta.py / fetch_yearly.py / parse_opp.py / build_cases.py / fetch_raw.py /
extract_hts2.py / gen_sql.py.
