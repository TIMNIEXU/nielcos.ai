# customs_v33 audit — HTS Rev 19 → Rev 24 sync + Section 232 polysilicon

Prepared 2026-12-21. SQL: `supabase/customs_v33.sql` (not yet run; run after
`customs_v32.sql` in the Supabase SQL editor).

## Source and parsing

- Downloaded 2026-12-21 from USITC:
  `https://hts.usitc.gov/reststop/exportList?from=0101&to=9999&format=JSON&styles=false`
  (12,654,408 bytes, 35,819 records). This is the live HTS, i.e. 2026
  Revision 24 (published 2026-12-07) — confirmed by the presence of the
  9903.45.40–.53 polysilicon headings that Rev 24 added.
- Rev 19 baseline = the 16 seed files `customs_hts_full_p1..p16.sql`,
  parsed into a dict: **14,970 rows**, no duplicates. `hts_no` is the
  primary key of `hts_schedule` (`customs_v1.sql`), so
  `on conflict (hts_no) do update` is valid — and is what the seed files
  themselves use. The upsert deliberately does **not** overwrite
  `keywords` or `reference_only` on conflict (seed convention), so any
  curated/CN keywords in the DB survive.
- Rev 24 built with the seed's own conventions, reverse-engineered and
  verified against the seed:
  - JSON records with an 8-digit `htsno` (`xxxx.xx.xx`, 6,872 records) →
    leaf description only, keywords capped at 12.
  - JSON records with a 10-digit `htsno` ending `.00` (8,080 records) →
    truncated to the 8-digit line, description = full ancestor path
    joined with ` / `, keywords capped at 20.
  - `general_rate`: `Free` → 0, bare `x%` → x, everything else
    (specific `1¢/kg`, compound `$1.865/kg + 8.5%`,
    `The duty provided … + 15%`, `No change`, empty) → null, with the
    verbatim text in `rate_text`. This matches the seed exactly
    (6,250 pct / 5,795 Free / 1,092 specific / 664 compound / 1,169 empty
    in Rev 19, numeric present only for Free and bare %).
  - Rate text is trimmed (Rev 24 JSON carries a trailing space on 269
    chemical-line rates, e.g. `'3.7% '`; untrimmed, that alone fakes 269
    "rate changes").
  - **Statistical-suffix renumbering:** 33 Rev 19 lines appear in Rev 24
    as 10-digit records ending `.01` (one `.10`) instead of `.00`, with
    the general rate on that record (e.g. `9007.91.80.01`, 3.9%). These
    are the same 8-digit rate lines, unchanged. They are included as
    8-digit lines; a naive `.00`-only parse would report 33 deletions
    and v33 would have deleted live rate lines (0305.59.00, 3808.91.25,
    7013.99.40 at 38%, 8540.11.28/.48 at 15%, 9007.91.80, …). This is the
    one parsing extension beyond the literal seed rule, and it is why
    deletions = 0.

## Diff Rev 19 → Rev 24

| | count |
|---|---|
| Rev 19 seed rows | 14,970 |
| Rev 24 rows (same conventions) | 14,985 |
| New lines | **15** |
| Deleted lines | **0** |
| MFN (column 1 general) rate_text / numeric changes | **0** |
| Description-only changes | **9** |

New lines — all Chapter 99:

- `9903.04.70` — pharmaceutical articles/ingredients for clinical
  trials / R&D / non-commercial use, Note 40(c), `+ 0%`.
- `9903.45.40`–`9903.45.53` — Section 232 polysilicon, Note 42
  (14 headings; see below).

Description-only changes (rate unchanged in every case):

- `9903.01.63` — compiler's note "[provision suspended…]" removed.
- `9903.05.90` — Note 52(f) forced-labor exclusion list gains
  "polysilicon, doped wafers and chemical compounds, photovoltaic cells
  and photovoltaic modules" (see FL interaction below).
- `9903.88.69`, `9903.88.70` — China Section 301 exclusion end date
  November 9, 2026 → January 9, 2027.
- `9903.91.12`–`9903.91.16` — intermodal chassis / ship-to-shore crane
  +100% start November 10, 2026 → January 10, 2027 (consistent with the
  suspension the v29/v30 work already modeled; no rule change here).

There are no MFN rate-change examples to report — column 1 general did
not move on any of the 14,970 common lines between Rev 19 and Rev 24.
All the action is Chapter 99.

v33 therefore upserts only the 24 new/changed `hts_schedule` rows and
bumps the `revision` label from Rev 19 to
`USITC HTS 2026 Rev 24 (downloaded 2026-12-21)` on every row still
carrying the Rev 19 label (rows without that label, if any exist in the
DB beyond the seed, are left untouched rather than falsely relabeled).
No deletes.

## Section 232 polysilicon — scope (verified from Rev 24 data)

Legal basis: Proclamation 11052 (2026-08-06, 91 FR 51975), implemented
by BIS clarification notice 91 FR 79933 (published 2026-12-07), new
U.S. Note 42 to subchapter III of Chapter 99, headings
9903.45.40–.53, entries on/after **2026-12-04**. CBP guidance
CSMS #70580692.

Covered HTS lines (headings .40–.42 article descriptions):

| prefix | goods | MFN (Rev 24) |
|---|---|---|
| `28046100` | polysilicon **ingots** (2804.61.00) | Free |
| `3818000020` | doped wafers/compounds (3818.00.0020) | Free (3818.00.00) |
| `3818000040` | doped wafers/compounds (3818.00.0040) | Free |
| `3818000045` | doped wafers/compounds (3818.00.0045) | Free |
| `3818000050` | doped wafers/compounds (3818.00.0050) | Free |
| `3818000091` | doped wafers/compounds (3818.00.0091) | Free |
| `85414200` | photovoltaic cells (8541.42.00) | Free |
| `85414300` | photovoltaic modules (8541.43.00) | Free |

The 3818 lines are 10-digit statistical lines on purpose: other
3818.00 lines (3818.00.0010 GaAs wafers, .0030 SiC wafers) are **not**
covered, and an 8-digit `3818.00.00` query correctly does not match.

Ad valorem tiers:

- **9903.45.40** — general: applicable duty **+ 15%**, all origins
  except the two tiers below.
- **9903.45.41** — Liechtenstein, Japan, South Korea, Switzerland,
  Taiwan, EU member states: **15% all-in** (heading rate is a flat
  `15%`, not "duty + 15%").
- **9903.45.42** — United Kingdom: applicable duty **+ 10%**.

## Modeling decisions

Matcher (`lib/additionalDuties.ts`): one best rule per `duty_type`;
later `effective_from` wins, tie → longest prefix; **no**
origin-specific-over-blank-origin precedence, and no entry-date
filtering. So:

- General tier: 8 rules, `duty_type='232'`, `origin_country=''`,
  rate 15, `basis='full_value'`, `effective_from='2026-12-04'`, note
  contains `(9903.45.40)` so the UI extracts the heading.
- UK tier: 8 rules, `origin_country='UNITED KINGDOM'`, rate 10,
  `effective_from='2026-12-05'` — bumped one day past the legal date
  purely as the supersede-ordering key so the origin rule beats the
  blank-origin general rule (same documented device as v21). Note text
  states the legal date.
- All-in tier: 32 origins × 8 prefixes = 256 rules, rate 15,
  `effective_from='2026-12-05'`, note contains `(9903.45.41)`. EU
  member states are enumerated (27) because the matcher compares
  `origin_country` literally — an `EUROPEAN UNION` rule would not fire
  for origin=Germany. Modeling the all-in cap as flat +15% additional
  is exact **today** because MFN is Free on every covered line
  (verified in Rev 24, table above); the rule notes and SQL header say
  the rules must be revisited if MFN on a covered line ever stops being
  Free. The payoff vs. letting the general rule cover these origins is
  the correct heading (9903.45.41, not .40) in the UI.
- All inserts guarded by `NOT EXISTS` on
  `(duty_type, hts_prefix, origin_country)` (v25 pattern). These are
  new keys — no existing `'232'` rule sits on any covered prefix in the
  repo SQL — but the SQL verification block includes a pre-check query:
  if it returns rows in the live DB, stop and write an UPDATE instead
  (a guarded insert would silently keep the old rule; v20/v21 lesson).

### Gaps deliberately not modeled

- **Minimum-import-price (MIP) specific duties stack on top of the ad
  valorem tier** (Note 42(a)(i): covered articles are subject to both):
  9903.45.43/.47 $21/kg polysilicon not in ingot form; .44/.48 $100/kg
  ingots + doped wafers/compounds; .45/.49 $0.22/watt PV cells;
  .46/.50 $0.38/watt PV modules. .43–.46 are for price-certified
  entries (Note 42(a)(ii): first U.S. sale at/above the MIP, downstream
  equivalent, or pre-2026-08-06 fixed contract), .47–.50 for other
  entries ((a)(iii)). Specific duties cannot be expressed in the
  ad valorem rule table, so **the estimator understates every covered
  shipment by the MIP amount**; every inserted rule note says so with
  the amounts.
- **Non-ingot polysilicon** (also 2804.61.00) is not under the +15%
  heading at all — only the $21/kg specific duty. Ingot vs non-ingot
  cannot be distinguished by HTS, so the `28046100` rules will show
  +15% for non-ingot goods too; the rule note warns explicitly.
- **Exemptions** 9903.45.51 (companies under a Commerce-approved
  onshoring plan), .52/.53 (cells/modules/compounds not made from
  polysilicon; silicon articles without polysilicon) — fact-dependent,
  not modeled; noted in every rule.
- AD/CVD on solar products remains a separate layer (Checker); nothing
  here changes it.

### Forced-labor 301 interaction — confirmed excepted

Rev 24 heading **9903.05.90** (Note 52(f)) now reads, in part:
"…wood products; patented pharmaceutical articles; semiconductor
articles; **and polysilicon, doped wafers and chemical compounds,
photovoltaic cells and photovoltaic modules**, as provided in
subdivision (f) of U.S. note 52…". So 232-polysilicon goods remain
excepted from the forced-labor 301. No data change needed: once a
`'232'` rate line resolves, matcher step 2 flips the FL blanket into
the $0 `301-FL-EXCL` (9903.05.90) line automatically — the same
mechanism v25 relied on for lumber. (The .52/.53-exempt goods above
would in reality still owe FL since no 232 duty reaches them; the
estimator will show FL-EXCL for them — a consequence of the unmodeled
exemptions, same direction as the MIP gap is opposite; flagged here so
it isn't mistaken for verified behavior.)

## Run instructions

1. (Optional but recommended) run the pre-check query in the SQL
   verification block — expect 0 rows.
2. Run `supabase/customs_v33.sql` once in the Supabase SQL editor
   (after `customs_v32.sql`). Idempotent: safe to re-run; second run
   changes nothing.
3. Run the verification queries in the SQL footer.

## Post-run verification (expected)

SQL:

- `hts_schedule` rows with the Rev 24 revision label: **14,985** if the
  table held exactly the Rev 19 seed (14,970 + 15 new); rows still
  labeled Rev 19: **0**.
- `hts_no like '9903.45.%'`: **14 rows** (.40–.53).
- `additional_duties` with `source like 'Proclamation 11052%'`:
  **272 rules** = 34 origin groups × 8 prefixes (general `''` 15%,
  `UNITED KINGDOM` 10%, 32 all-in-tier origins 15%).

API (`/api/public/duty-lookup`, origin = full country name; totals are
additional duty over MFN, excluding the unmodeled MIP specific duty and
AD/CVD):

- `?hts=85414300&origin=China` — MFN Free + 301-CN 50% (9903.91.02,
  v29) + 232 15% (9903.45.40) + 301-FL-EXCL 0% (9903.05.90)
  = **65.00%**. (Before v33: 62.50% = 50 + FL 12.5, no 232.) Plus MIP
  $0.38/watt in reality.
- `?hts=85414300&origin=United+Kingdom` — MFN Free + 232 10%
  (9903.45.42) + FL-EXCL 0% = **10.00%** (+ MIP).
- `?hts=85414300&origin=Japan` — MFN Free + 232 15% (9903.45.41) +
  FL-EXCL 0% = **15.00%** (+ MIP). Spot-check an EU member too, e.g.
  `origin=Germany` → same 15.00% under 9903.45.41.
- `?hts=28046100&origin=China` — MFN Free + 301-CN 50% (9903.91.05) +
  232 15% (9903.45.40) + FL-EXCL 0% = **65.00%** (+ MIP $100/kg for
  ingots; non-ingot polysilicon is really $21/kg with no +15%).
- `?hts=3818000020&origin=China` — MFN Free + 301-CN 50% (9903.91.05
  via prefix 38180000) + 232 15% (9903.45.40) + FL-EXCL 0% =
  **65.00%** (+ MIP $100/kg).
- Control, unchanged: `4407.11.00.02` / China = **35.00%** (v25 lumber).
