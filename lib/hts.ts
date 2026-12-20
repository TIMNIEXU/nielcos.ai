/* HTS suggestion engine (Phase 1, rule-based).
   Scores hts_schedule rows against a product description by keyword overlap.
   Deterministic and offline — an LLM rerank can plug in later without
   changing the API contract. */

export type HtsRow = {
  hts_no: string;
  description: string;
  general_rate: number | null;
  keywords: string;
};

export type HtsCandidate = {
  hts_no: string;
  description: string;
  rate: number | null;
  score: number; // 0-100
};

function tokens(s: string): string[] {
  return s
    .toLowerCase()
    .split(/[^a-z0-9\u4e00-\u9fff]+/u)
    .filter((t) => t.length > 1);
}

import { expandZhTerms } from "./zhTerms";

export function suggestHts(description: string, rows: HtsRow[], limit = 5): HtsCandidate[] {
  const expanded = expandZhTerms(description);
  const desc = expanded.toLowerCase();
  const descTokens = new Set(tokens(expanded));
  const scored: HtsCandidate[] = [];

  for (const r of rows) {
    const kws = r.keywords
      .split(",")
      .map((k) => k.trim().toLowerCase())
      .filter(Boolean);
    if (!kws.length) continue;
    let hits = 0;
    let tokenHits = 0;
    for (const kw of kws) {
      if (desc.includes(kw)) {
        hits += 1;
        // multi-word keywords weigh more
        tokenHits += kw.split(/\s+/).length;
      } else if (kw.length > 3 && descTokens.has(kw)) {
        hits += 0.5;
      }
    }
    // Description token overlap: "Metal furniture of a kind used in
    // offices" should beat a row that only shares the material word.
    const rowDescTokens = new Set(tokens(r.description));
    let descHits = 0;
    for (const t of descTokens) if (rowDescTokens.has(t)) descHits += 1;
    if (hits === 0 && descHits === 0) continue;
    const coverage = descTokens.size ? descHits / Math.min(descTokens.size, 4) : 0;
    let score = Math.round(
      (hits / Math.sqrt(kws.length)) * 28 + tokenHits * 6 + descHits * 14 + coverage * 20
    );
    // Parts/accessories rows mention the finished good ("suitable for
    // furniture") and outscore it on token count — demote them unless the
    // user actually asked for parts.
    const rowDesc = r.description.toLowerCase();
    if (
      /\b(parts|accessories|fittings|mountings|suitable for)\b/.test(rowDesc) &&
      !/\b(part|accessor|fitting|hinge|hardware)\b/.test(desc)
    ) {
      score = Math.round(score * 0.45);
    }
    // Chapter 99 additional-duty lines are not classifications — they
    // only appear when the user typed a 9903 number explicitly.
    if (r.hts_no.startsWith("99") && !desc.includes("9903")) continue;
    // Exact phrase in the tariff description ("coffee makers") is the
    // strongest signal; single shared words (instant coffee) must not win.
    const phrase = desc.replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
    const stem = phrase.split(" ").map((w) => w.replace(/s$/, "")).join(" ");
    const rowStem = rowDesc.replace(/\b(\w+)s\b/g, "$1");
    if (phrase.length > 4 && (rowDesc.includes(phrase) || rowStem.includes(stem))) score += 45;
    // All query words present in description (coffee OR tea makers)
    const qTokens = [...descTokens].filter((t) => t.length > 2);
    if (qTokens.length >= 2 && qTokens.every((t) => rowStem.includes(t.replace(/s$/, "")))) score += 30;
    score = Math.min(100, score);
    scored.push({ hts_no: r.hts_no, description: r.description, rate: r.general_rate, score });
  }

  // direct HTS number mention gets a big boost
  const htsMention = desc.match(/\b\d{4}\.\d{2}/);
  if (htsMention) {
    for (const c of scored) {
      if (c.hts_no.startsWith(htsMention[0])) c.score = Math.min(100, c.score + 40);
    }
  }

  return scored.sort((a, b) => b.score - a.score).slice(0, limit);
}

/* PGA flags: longest-prefix match on the dot-stripped HTS number. */
export type PgaRule = { hts_prefix: string; agency: string; agency_cn: string; note: string };

export function matchPga(htsNo: string, rules: PgaRule[]): PgaRule[] {
  const bare = htsNo.replace(/[^0-9]/g, "");
  if (!bare) return [];
  const seen = new Set<string>();
  const out: PgaRule[] = [];
  const sorted = [...rules].sort((a, b) => b.hts_prefix.length - a.hts_prefix.length);
  for (const r of sorted) {
    if (bare.startsWith(r.hts_prefix) && !seen.has(r.agency)) {
      seen.add(r.agency);
      out.push(r);
    }
  }
  return out;
}
