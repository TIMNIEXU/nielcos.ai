# customs_v29 audit — Section 301 four-year review (9903.91 / Note 31), 2026-12-17

Tim approved 2026-12-17 evening ("备 v29"). Files only; not committed, not run.

## Sources

- 89 FR 76581 (2024-09-18) Annex A/C — Note 31 legal text: https://www.govinfo.gov/content/pkg/FR-2024-09-18/html/2024-21217.htm
- 89 FR 101682 (2024-12-16) — tungsten/polysilicon/wafers, glove technical correction
- CBP CSMS #62411889, #63577329
- Maritime/shipbuilding 301 action (Note 31(k)/(l)): USTR 2025-10-16 Annex V.A; suspension extension FR Doc. 2026-22867 (91 FR 72608) — **.12–.16 suspended through 2027-01-09 23:59 ET, effective 2027-01-10**. This corrects the working assumption that chassis/crane +100% took effect 2026-11-10; live calculator showing chassis 25% / crane 12.5% FL-only was wrong on the crane 25% (9903.92.10 missing) but NOT missing a currently-collected 100%.
- HTS 2026 Rev.24 Note 31 transcriptions (tarifftrust/htshero) as cross-checks. Consolidated Note 31 text on hts.usitc.gov was not directly read (fetch timeout in research) — recommend a manual spot-check before running.

## Note 31 full table vs. modeling

| Subdiv. | Heading | Rate / from | Coverage | Before v29 | v29 action |
|---|---|---|---|---|---|
| (b) | 9903.91.01 | 25% / 2024-09-27 | 348 lines (324 in ch.72/73/76 + 24 other) | ch.72/73/76 blanket (v12); other 24 missing except 8507.90.40 at 7.5% | Insert 23, UPDATE 85079040 7.5→25. Blanket retained (see below) |
| (c) | 9903.91.02 | 50% / 2024-09-27 | 8541.42.00, 8541.43.00 | Only via v11 8541 blanket (wrong heading/date) | Insert 2 |
| (d) | 9903.91.03 | 100% / 2024-09-27 | 8 EV lines + 9018.31.00 + 9018.32.00 | EV at List 1 25%; syringes/needles none | UPDATE 8 EV 25→100, insert 2 |
| (e) | 9903.91.04 | 25% / 2025 only | 6307.90.9870 | — | Expired; superseded by (h). Not inserted |
| (f) | 9903.91.05 | 50% / 2025-01-01 | 18 lines: 11×8541, 5×8542, 2804.61.00, 3818.00.00 | 8541/8542 blankets (8541 overbroad: LED 8541.41, piezo 8541.60 wrongly +50%); poly/wafer at List 3 25% | DELETE 8541 blanket; insert 6, UPDATE 7 (5 semi + poly + wafer); 8542 blanket kept (= enumerated 5), note fixed .02→.05 |
| (g) | 9903.91.06 | 25% / 2026-01-01 | 2504.10.10/.50, 2504.90.00, 8505.11.00, 8507.60.00 | Graphite/magnets none; 8507.60.00 at 7.5% (EV 10-digit at 25% via v15) | Insert 4, UPDATE 85076000 7.5→25 |
| (h) | 9903.91.07 | 50% / 2026-01-01 | 5 ten-digit lines 6307.90.9842/44/50/70/75 | Whole 6307.90.98 at List 4A 7.5% | Insert 5 ten-digit rules (later date + longer prefix wins); other suffixes stay 7.5% |
| (i) | 9903.91.08 | 100% / 2026-01-01 | 4015.12.10 only | None | Insert 1 |
| (j) | 9903.91.11 | 25% / 2025-01-01 | 8101.94.00, 8101.99.10, 8101.99.80 | None | Insert 3 |
| (k) | 9903.91.12/.13 | 100% / **2027-01-10** (suspended) | Chassis 8716.39.0090, 8716.90.30/.50; .13 = non-chassis same lines, base only | Classic List 3 25% (correct until suspension lapses) | **Not inserted** (matcher has no entry-date filter; would display now). Commented block at end of SQL |
| (l) | 9903.91.14/.15/.16 | 100% / **2027-01-10** (suspended), stacks on 9903.92.10 25% | STS cranes 8426.19.00 incl. non-China-origin w/ Chinese parts or Chinese-controlled maker | Nothing (missing even current 25%) | Insert current 9903.92.10 25% on 84261900 with descriptive-scope caveat; +100% commented out |
| — | 9903.91.09/.10 | Exclusions | Crane pre-2024-05-14 contracts (window closed 2026-05-14); enteral syringes (expired 2026-01-01) | — | Nothing to model currently |

Totals: **47 guarded INSERTs** (23+2+2+6+4+5+1+3+1 crane), **18 UPDATE corrections** across 5 statements (1+8+7+1+1 keys), **1 DELETE** (8541 blanket).

## Expected duty-lookup after run (China)

- 4015.12.10 gloves: Free + 100 + 12.5 FL = **112.50%**
- 9018.31.00 syringes: Free + 100 + 12.5 FL = **112.50%**
- 8703.80.00 EV: 2.5 + 100 + 12.5 FL = **115.00%**
- 6307.90.9842 mask: 7 + 50 + 12.5 FL = **69.50%** (MFN 7% from customs_hts_full)
- 8716.39.00 chassis: Free + 25 List 3 + 12.5 FL = **37.50%** (100% suspended — deliberately not shown)
- 8426.19.00 STS crane: Free + 25 (9903.92.10) + 12.5 FL = **37.50%**
- 8541.41.00 LED: no 301-CN line (blanket removed)

## Cannot express / pending verification

1. **Chassis +100% stacking**: whether 9903.91.12 stacks on or replaces classic List 3 25% not verified (crane stacking is explicit in Note 31(l)(i); chassis silent in sources found). Confirm before 2027-01-10 uncommenting. Matcher shows one 301-CN line, so stacking needs merged rate or new duty_type.
2. **Attestation exceptions** .13 (non-chassis), .15 (non-China crane), .16 (pre-2025-04-17 crane contracts): product-description/attestation based; prefix rules cannot auto-separate. Default display side chosen: chassis lines show List 3 25% now; crane line shows 25% with note that non-STS cranes owe no additional duty (9903.92.80).
3. **(l) non-China-origin scope**: cranes with Chinese parts / Chinese-controlled maker owe +100% from 2027-01-10 even if origin ≠ China — origin-keyed model will miss; note in SQL.
4. **(b) blanket overbreadth**: v12 72/73/76 chapter blanket retained. Note 31(b) enumerates 324 lines in those chapters; blanket overstates non-enumerated lines whose classic rate <25% (e.g. parts of 7307–7326, 7610–7616 where classic is 7.5%/none), and understates nothing in (b). Full replacement = transcribe 348 enumerated lines (tarifftrust Rev.24 table / FR 76602–76604), insert, delete 3 blankets — recommend as v30 with count checksum 348.
5. **(f)(ii)** semiconductor increase 2027-06-23, rate unannounced — not preset.
6. Solar manufacturing equipment exclusions (9903.88.70) expired 2025-06-01; product exclusions generally not modeled (same as v10).
