# customs_v30 audit — Note 31(b) enumerated lines replace ch.72/73/76 blankets, 2026-12-18

Tim approved 2026-12-18 ("做v30"). Files only; not committed, not run.

## Source

- 89 FR 76581 (2024-09-18), Annex A: new U.S. Note 31 to HTSUS Chapter 99.
  Subdivision (b) (heading 9903.91.01, 25% from 2024-09-27) enumerates
  352 items (FR pp. 76602–76604):
  - Items (1)–(4): descriptive 10-digit items — N95/other textile
    respirators and non-disposable textile face masks
    (6307.90.9842/44/50/75) and EV lithium-ion batteries
    (8507.60.0010). These were later superseded by subdivisions
    (h) (masks 50% from 2026-01-01) and (g) (8507.60.00 25% from
    2026-01-01); handled in v29, not part of v30.
  - Items (5)–(352): 348 eight-digit subheadings — 324 in
    ch.72/73/76 (72: items (18)–(230) = 213 lines; 73: (231)–(309)
    = 79; 76: (310)–(341) = 32) and 24 elsewhere (critical
    minerals etc., inserted in v29).
- Transcription checksum: 213 + 79 + 32 = 324; all 324 exist in the
  current HTS universe (customs_hts_full, USITC 2026 Rev 19,
  14,970 eight-digit lines); no duplicates.

## Diff vs existing rules

Existing state: v10 classic seed (data_301 list1/2/3 at 25%, list4a
at 7.5%) + v12 whole-chapter blankets ('72'/'73'/'76', 25%,
2024-09-27) + v19/v20/v21/v22 ferroalloy patches. No v27/v28
renumbering successors fall in ch.72/73/76.

| Group | Lines | Classic key before | Blanket effect | v30 action |
|---|---|---|---|---|
| Enumerated, classic List 4A | 317 | 7.5% | Correct 25% via blanket | UPDATE key in place → 25%, 2024-09-27, 9903.91.01 note |
| Enumerated, no classic key | 7 | none | Correct 25% via blanket | INSERT 25% (7202.60.00, 7202.93.40, 7202.93.80, 7210.20.00, 7215.90.30, 7302.40.00, 7304.23.30) |
| Non-enumerated, classic 25% | 201 | 25% (List 2/3) | Right rate, wrong provision shown | None — classic key stands once blanket deleted |
| Non-enumerated, classic List 4A | 39 | 7.5% | **Overstated +17.5 pts** | None — returns to 7.5% |
| Non-enumerated, no classic list | 13 | none | **Overstated +25 pts** (12 lines; 7202.70.00 already carved out in v19) | INSERT [NOT SUBJECT] carve-out ×12 |

Current ch.72/73/76 universe: 577 lines (262 + 250 + 65);
324 enumerated + 253 non-enumerated. Blanket overstatement:
**51 lines** (39 × +17.5 pts: ch.72 8, ch.73 23, ch.76 8;
12 × +25 pts: ch.72 2, ch.73 8, ch.76 2).

Overstated List 4A lines (return to 7.5%):
7217.10.40, 7217.30.45, 7220.11.00, 7220.20.90, 7228.10.00,
7228.30.20, 7228.80.00, 7229.90.05, 7304.41.30, 7304.41.60,
7304.90.30, 7304.90.50, 7306.69.50, 7317.00.10, 7318.16.00,
7319.40.20, 7319.40.30, 7319.40.50, 7319.90.10, 7319.90.90,
7320.20.10, 7320.20.50, 7321.81.50, 7321.82.10, 7321.82.50,
7321.89.00, 7323.91.10, 7323.92.00, 7323.94.00, 7323.99.10,
7324.29.00, 7607.19.10, 7607.19.30, 7607.20.50, 7610.10.00,
7615.10.11, 7615.10.30, 7615.10.50, 7615.10.91.

Overstated no-list lines (carve-out inserted):
7202.99.80, 7214.10.00, 7321.12.00, 7321.19.00, 7321.81.10,
7323.91.50, 7323.93.00, 7323.99.30, 7323.99.50, 7323.99.70,
7615.10.20, 7615.10.71.

## Design notes

- Matcher (lib/additionalDuties.ts): one winner per duty_type,
  later effective_from wins, tie → longest prefix. Enumerated
  UPDATEs set effective_from 2024-09-27 so the 9903.91.01 line
  is what displays; rate is 25% either way after the blanket
  is gone, but the provision shown becomes correct.
- Correction of an existing key is UPDATE, never INSERT
  (NOT EXISTS guard would silently block; AGENTS.md v20/v21).
- [NOT SUBJECT] carve-outs (rate 0) win their contest, are
  display-suppressed, and stop the "classic 301 may be
  understated" warning on verified no-301-CN lines. They do
  not affect 301-FL (only a 301-FL carve-out flips FL to the
  $0 9903.05.86 line).
- Untouched, verified behavior preserved: 7202.70.00
  (v19 carve-out; MFN 4.5 + FL 12.5 = 17.00%) and 7202.80.00
  (v21 List 3 key at 2024-09-27 + FL Note 52(b) carve-out;
  MFN 5.6 + 25 + FL $0 = 30.60%). Neither is enumerated;
  neither key is in the UPDATE set.
- Section 232 untouched. Enumerated steel/aluminum lines
  still stack 232 and flip FL to $0 (9903.05.90) via the
  matcher when a 232 rate resolves.

## Expected duty-lookup after run (China)

- 7219.11.00 (enumerated): Free + 301-CN 25% (9903.91.01) +
  232 50% + FL-EXCL $0 = **75.00%**
- 7601.10.30 (enumerated, ch.76): MFN 2.6 + 301-CN 25% +
  232 50% (aluminum declared) + FL-EXCL $0 = **77.60%**
- 7323.93.00 (non-enumerated, no list): MFN 2 + no 301-CN +
  FL 12.5 = **14.50%** before 232 derivative duty (steel
  declared: +25% 232, FL flips to $0)
- 7202.70.00: **17.00%** (unchanged)
- 7202.80.00: **30.60%** (unchanged)

## Cannot express / pending verification

1. Items (1)–(4) descriptive scope (mask/battery end-use
   descriptions at 10 digits): superseded by (h)/(g) as
   modeled in v29; the descriptive narrowing (e.g. only
   EV-use batteries under 8507.60.0010) is not separable by
   prefix rules — same caveat as v29.
2. Product exclusions (9903.88.69/.70 etc.) not modeled,
   same as v10.
3. Classic-seed accuracy for the 201 non-enumerated classic-25%
   and 39 List 4A lines is inherited from v10/v28; v30 does
   not re-verify classic list membership line by line.
4. Consolidated Note 31 text on hts.usitc.gov not directly
   read; FR Annex A is the legal source used. Recommend a
   spot-check of 2–3 lines against the current HTS before
   running, same as v29.
