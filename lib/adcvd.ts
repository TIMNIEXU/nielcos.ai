/* NIEL AD/CVD Risk Checker — deterministic screening engine (no LLM).
   Layer 1: fast screening against the curated ad_cvd_watch table.
   Layer 2 (wired in the API): evidence from the ad_cvd_cases registry.

   Evidence scale (v1.0 product boundary — never a binary YES):
     no_case    — No identified case
     possible   — Possible case
     potential  — Potential scope match
     high_risk  — High-risk scope match  → Human review required

   Architecture boundary: the Scope Engine answers "is there a risk this
   good falls in an AD/CVD order's scope?". The Rate Engine is SEPARATE and
   is not built in v1: exporter/producer cash-deposit rates vary by
   administrative review and are NEVER presented as a current rate.
   UI must always show:  Scope Risk: <level>  /  Current Rate: NOT VERIFIED. */

export type WatchEntry = {
  product_keyword: string;
  hts_prefix: string | null;
  origin: string;
  case_type: string;
  status: string;
  note: string | null;
  case_numbers: string | null;
  scope_summary: string | null;
  exclusions: string | null;
  last_verified: string | null;
};

export type RegistryEvidence = {
  case_number: string;
  case_type: string;
  country: string;
  product_name: string;
  scope_summary: string | null;
  exclusions: string | null;
  hts_references: string | null;
  status: string;
  commerce_source_url: string | null;
  federal_register_documents: { title: string; url: string; date: string }[] | null;
  last_verified_at: string | null;
  verification_status: string | null;
};

export type AdCvdCheckInput = {
  product: string;
  origin: string;
  hts?: string;
  manufacturer?: string;
  exporter?: string;
};

export type RiskLevel =
  | "no_case"
  | "insufficient_info"
  | "possible"
  | "potential"
  | "high_risk";
export type ScopeMatch = "potential" | "review" | "none";

export type AdCvdMatch = {
  product_keyword: string;
  case_numbers: string | null;
  case_type: string;
  origin: string;
  hts_prefix: string | null;
  status: string;
  scope_match: ScopeMatch;
  /** Why this candidate was retrieved and how the scope judgment went.
      Downgraded candidates (scope_match "none") are retrieval-only:
      listed for transparency, excluded from the risk level. */
  match_reason: string;
  scope_summary: string | null;
  exclusions: string | null;
  last_verified: string | null;
  evidence: RegistryEvidence[];
};

export type AdCvdCheckResult = {
  risk: RiskLevel;
  human_review_required: boolean;
  origin_missing: boolean;
  product: string;
  origin: string;
  hts: string | null;
  manufacturer: string | null;
  exporter: string | null;
  matches: AdCvdMatch[];
  why: string;
  recommended_action: "human_review" | "scope_review" | "screen_before_quote" | "none";
  /** Newest last_verified across matched evidence — the "Last regulatory check". */
  evidence_as_of: string | null;
};

/* Common trade synonyms -> order product language. Keys are singularized
   input tokens; values expand the input token set before matching. */
const SYNONYMS: Record<string, string[]> = {
  solar: ["photovoltaic", "cell", "module"],
  panel: ["module"],
  pv: ["photovoltaic", "cell", "module"],
  tyre: ["tire"],
  rebar: ["reinforcing", "bar"],
  cabinet: ["cabinet", "vanity"],
  vanity: ["cabinet", "vanity"],
  plywood: ["plywood"],
  mattress: ["mattress"],
  shrimp: ["shrimp"],
  garlic: ["garlic"],
  honey: ["honey"],
  extrusion: ["extrusion"],
  heatsink: ["heat", "sink", "extrusion"],
  aluminium: ["aluminum"],
  profile: ["extrusion"],
  porcelain: ["ceramic"],
  countertop: ["quartz", "surface"],
  slab: ["quartz", "surface"],
  plank: ["flooring", "multilayered"],
  spc: ["flooring"],
  vinyl: ["flooring"],
  laminate: ["flooring"],
  wheel: ["wheel"],
  rim: ["wheel"],
  bag: ["bag", "carrier"],
  sack: ["bag"],
  tube: ["tube", "pipe"],
  pulp: ["thermoformed", "molded", "fiber"],
  bagasse: ["thermoformed", "molded", "fiber"],
  disposable: ["disposable"],
};

const GENERIC_TOKENS = new Set([
  "certain", "product", "part", "thereof", "type", "grade",
  "plastic", "paper", "light", "steel", "aluminum", "wood", "wooden",
  "metal", "glass", "rubber", "iron", "ceramic",
  /* Container/state words: "empty plastic case" must never, by itself,
     retrieve-and-promote e.g. Hard Empty Capsules (A-570-184). */
  "empty", "hard", "case", "box", "container", "good", "article", "unit",
]);

/* Negative-attribute rules: scope-defining conditions that a product
   description can affirmatively contradict. When the order's product
   language carries the scope term, the input carries a contradicting
   attribute, and the scope head noun itself is absent, the candidate is
   downgraded to retrieval-only with this reason. */
const NEGATIVE_RULES: { scope: string[]; contradict: string[]; reason: string }[] = [
  {
    scope: ["capsule"],
    contradict: ["durable", "rigid", "protective", "reusable", "flosser", "toothbrush", "storage", "travel"],
    reason:
      "Order scope covers fillable, water-soluble edible hard empty capsules (disintegrating in water); a durable/rigid protective case does not meet those scope conditions.",
  },
  {
    scope: ["soluble", "edible", "gelatin", "gelatine"],
    contradict: ["durable", "rigid", "protective", "reusable", "flosser", "toothbrush"],
    reason:
      "Order scope is defined by soluble/edible composition; a durable rigid good contradicts that scope condition.",
  },
];

const STOP = new Set([
  "the", "and", "of", "for", "a", "an", "from", "with", "to", "in", "on",
  "or", "by", "as", "at", "is", "are", "be", "this", "that", "it", "its",
]);

const ORIGIN_ALIASES: Record<string, string> = {
  "TÜRKIYE": "TURKEY",
  "TURKIYE": "TURKEY",
  "VIET NAM": "VIETNAM",
  "REPUBLIC OF KOREA": "SOUTH KOREA",
  "KOREA": "SOUTH KOREA",
  "RUSSIAN FEDERATION": "RUSSIA",
  "PRC": "CHINA",
  "PEOPLE'S REPUBLIC OF CHINA": "CHINA",
  "UAE": "UNITED ARAB EMIRATES",
  "U.K.": "UNITED KINGDOM",
  "CZECHIA": "CZECH REPUBLIC",
};

export function normOrigin(s: string): string {
  const u = (s || "").trim().toUpperCase();
  return ORIGIN_ALIASES[u] ?? u;
}

function singularize(w: string): string {
  if (w.endsWith("ies")) return w.slice(0, -3) + "y";
  if (/(sses|shes|ches|xes|zes)$/.test(w)) return w.slice(0, -2);
  if (w.endsWith("ses")) return w.slice(0, -1);
  if (w.endsWith("s") && !w.endsWith("ss")) return w.slice(0, -1);
  return w;
}

function tokens(s: string): string[] {
  return (s || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP.has(w))
    .map(singularize);
}

function digits(s: string | undefined | null): string {
  return (s || "").replace(/\D/g, "");
}

function htsHit(inputHts: string, prefix: string | null): boolean {
  const h = digits(inputHts);
  const p = digits(prefix);
  if (h.length < 4 || p.length < 4) return false;
  return h.startsWith(p) || p.startsWith(h);
}

/* Head noun of an order's product name: last non-generic token
   ("Hard Empty Capsules" -> capsule, "Aluminum Extrusions" -> extrusion).
   Retrieval (keyword/HTS overlap) only surfaces candidates; the scope
   judgment additionally requires the head noun in the product
   description (or an HTS hit, or near-full phrase overlap) before a
   candidate may count toward Potential/High risk. */
function headNoun(nameTokens: string[]): string | null {
  const SHORT_OK = new Set(["bag", "rod", "bar", "oil", "tin", "zinc"]);
  for (let i = nameTokens.length - 1; i >= 0; i--) {
    const t = nameTokens[i];
    if (!GENERIC_TOKENS.has(t) && (t.length >= 4 || SHORT_OK.has(t))) return t;
  }
  return null;
}

type Judgment = { downgraded: boolean; contradiction: boolean; reason: string };

function judgeScope(
  nameTokens: string[],
  scopeText: string | null,
  inTokens: Set<string>,
  rawInTokens: Set<string>,
  hit: boolean,
  overlap: number
): Judgment {
  const head = headNoun(nameTokens);
  const headPresent = head !== null && inTokens.has(head);
  const scopeTokens = new Set([...nameTokens, ...tokens(scopeText ?? "")]);

  for (const rule of NEGATIVE_RULES) {
    if (
      rule.scope.some((s) => scopeTokens.has(s)) &&
      rule.contradict.some((c) => rawInTokens.has(c)) &&
      !headPresent
    ) {
      return { downgraded: true, contradiction: true, reason: rule.reason };
    }
  }

  if (!hit && !headPresent && overlap < 0.75) {
    return {
      downgraded: true,
      contradiction: false,
      reason:
        `Retrieved by keyword overlap only; the order's defining product term` +
        (head ? ` ("${head}")` : "") +
        ` does not appear in the description and no HTS reference matched. ` +
        `Insufficient information to treat this as a scope match.`,
    };
  }
  return {
    downgraded: false,
    contradiction: false,
    reason: hit
      ? "HTS reference overlaps the order's listed HTS numbers and product language is consistent."
      : "Product description contains the order's defining product term.",
  };
}

export function checkAdCvdRisk(
  watch: WatchEntry[],
  input: AdCvdCheckInput,
  registry?: RegistryEvidence[]
): AdCvdCheckResult {
  const product = (input.product || "").trim();
  const origin = normOrigin(input.origin || "");
  const htsDigits = digits(input.hts);
  const originMissing = origin.length === 0;

  const rawInTokens = new Set(tokens(product));
  const inTokens = new Set(rawInTokens);
  for (const t of [...inTokens]) {
    for (const syn of SYNONYMS[t] ?? []) inTokens.add(syn);
  }

  const matches: AdCvdMatch[] = [];

  for (const w of watch) {
    if (!originMissing && normOrigin(w.origin) !== origin) continue;

    const kwTokens = tokens(w.product_keyword);
    const kwSingular = kwTokens.join(" ");
    const phraseHit = kwTokens.length > 0 && tokens(product).join(" ").includes(kwSingular);
    const overlap =
      kwTokens.length === 0
        ? 0
        : kwTokens.filter((t) => inTokens.has(t)).length / kwTokens.length;
    const hit = htsHit(htsDigits, w.hts_prefix);

    if (!(hit || phraseHit || (overlap >= 0.5 && kwTokens.some((t) => inTokens.has(t) && !GENERIC_TOKENS.has(t))))) continue;

    // Strong: product language directly overlaps the order's product language
    // (phrase hit), or HTS + keyword converge. Either => high-risk scope match.
    const judgment = judgeScope(kwTokens, w.scope_summary, inTokens, rawInTokens, hit, overlap);
    const strong =
      !judgment.downgraded && (phraseHit || overlap >= 0.75 || (hit && overlap >= 0.5));
    const scope_match: ScopeMatch = judgment.downgraded
      ? "none"
      : hit || phraseHit
        ? "potential"
        : "review";

    // Layer 2: attach registry evidence by case number.
    const evidence: RegistryEvidence[] = [];
    if (registry && w.case_numbers) {
      const nums = w.case_numbers.split("/").map((s) => s.trim().toUpperCase());
      for (const ev of registry) {
        if (nums.includes(ev.case_number.trim().toUpperCase())) evidence.push(ev);
      }
    }

    matches.push({
      product_keyword: w.product_keyword,
      case_numbers: w.case_numbers,
      case_type: w.case_type,
      origin: w.origin,
      hts_prefix: w.hts_prefix,
      status: w.status,
      scope_match,
      match_reason: judgment.reason,
      scope_summary: w.scope_summary,
      exclusions: w.exclusions,
      last_verified: w.last_verified,
      evidence,
    });
    // stash signal strength for ranking (non-enumerable not needed; recompute below)
    const pushed = matches[matches.length - 1] as AdCvdMatch & {
      _strong?: boolean; _overlap?: number; _downgraded?: boolean; _contradiction?: boolean;
    };
    pushed._strong = strong;
    pushed._overlap = overlap;
    pushed._downgraded = judgment.downgraded;
    pushed._contradiction = judgment.contradiction;
  }

  /* Layer 1b: full census (ad_cvd_cases, customs_v31) — match product
     language / HTS references directly against every order in effect,
     skipping cases already surfaced via the watchlist. */
  if (registry) {
    const seen = new Set(
      matches.flatMap((m) =>
        (m.case_numbers ?? "").split("/").map((s) => s.trim().toUpperCase())
      )
    );
    for (const ev of registry) {
      if (ev.status !== "order_in_place") continue;
      if (seen.has(ev.case_number.trim().toUpperCase())) continue;
      if (!originMissing && normOrigin(ev.country) !== origin) continue;
      const nameTokens = tokens(ev.product_name);
      if (nameTokens.length === 0) continue;
      const overlap =
        nameTokens.filter((t) => inTokens.has(t)).length / nameTokens.length;
      const refs = (ev.hts_references ?? "").split(",").map((s) => s.trim());
      const hit = refs.some((r) => htsHit(htsDigits, r));
      /* Distinctive-token hit: user typed one specific word (tire, shrimp,
         quartz) that appears in the order's product name. Retrieval is
         deliberately broader than the scope judgment: container/state
         words (empty/case/box) may retrieve a candidate, but judgeScope
         then downgrades it unless the defining product term or an HTS
         reference actually matches. */
      const RETRIEVAL_GENERIC = new Set(
        [...GENERIC_TOKENS].filter(
          (t) => !["empty", "hard", "case", "box", "container"].includes(t)
        )
      );
      const SHORT_OK = new Set(["bag", "rod", "bar", "oil", "tin", "zinc"]);
      const distinctive = nameTokens.some(
        (t) =>
          inTokens.has(t) &&
          !RETRIEVAL_GENERIC.has(t) &&
          (t.length >= 4 || SHORT_OK.has(t))
      );
      if (!(hit || distinctive || (overlap >= 0.5 && nameTokens.some((t) => inTokens.has(t) && !GENERIC_TOKENS.has(t))))) continue;
      const judgment = judgeScope(nameTokens, ev.scope_summary, inTokens, rawInTokens, hit, overlap);
      const strong = !judgment.downgraded && (overlap >= 0.75 || (hit && overlap >= 0.5));
      matches.push({
        product_keyword: ev.product_name,
        case_numbers: ev.case_number,
        case_type: ev.case_type,
        origin: ev.country,
        hts_prefix: refs[0] ?? null,
        status: ev.status,
        scope_match: judgment.downgraded
          ? "none"
          : hit || overlap >= 0.75
            ? "potential"
            : "review",
        match_reason: judgment.reason,
        scope_summary: ev.scope_summary,
        exclusions: ev.exclusions,
        last_verified: ev.last_verified_at,
        evidence: [ev],
      });
      const pushed = matches[matches.length - 1] as AdCvdMatch & {
        _strong?: boolean; _overlap?: number; _downgraded?: boolean; _contradiction?: boolean;
      };
      pushed._strong = strong;
      pushed._overlap = overlap;
      pushed._downgraded = judgment.downgraded;
      pushed._contradiction = judgment.contradiction;
    }
  }

  type Stash = AdCvdMatch & {
    _strong?: boolean; _overlap?: number; _downgraded?: boolean; _contradiction?: boolean;
  };
  matches.sort((a, b) => {
    const da = (a as Stash)._downgraded ? 1 : 0;
    const db = (b as Stash)._downgraded ? 1 : 0;
    if (da !== db) return da - db;
    const sa = (a as Stash)._strong ? 0 : 1;
    const sb = (b as Stash)._strong ? 0 : 1;
    if (sa !== sb) return sa - sb;
    const ra = a.scope_match === "potential" ? 0 : 1;
    const rb = b.scope_match === "potential" ? 0 : 1;
    if (ra !== rb) return ra - rb;
    const oa = (a as Stash)._overlap ?? 0;
    const ob = (b as Stash)._overlap ?? 0;
    return ob - oa;
  });

  let risk: RiskLevel = "no_case";
  let recommended_action: AdCvdCheckResult["recommended_action"] = "none";

  /* Only candidates that survived the scope judgment count toward risk.
     Downgraded (retrieval-only) candidates are listed with their reason
     but never raise the level: an affirmative contradiction means the
     described good does not meet the scope conditions (no_case); a
     keyword-only retrieval without the defining term means we cannot
     tell yet (insufficient_info). */
  const judged = matches.filter((m) => !(m as Stash)._downgraded);
  const hasOrder = judged.some((m) => m.status === "order_in_place");
  const strongOrder = judged.some(
    (m) => m.status === "order_in_place" && (m as Stash)._strong
  );

  if (judged.length > 0) {
    if (originMissing) {
      risk = "possible";
      recommended_action = "screen_before_quote";
    } else if (strongOrder) {
      risk = "high_risk";
      recommended_action = "human_review";
    } else if (hasOrder) {
      risk = "potential";
      recommended_action = "scope_review";
    } else {
      risk = "possible";
      recommended_action = "screen_before_quote";
    }
  } else if (matches.length > 0) {
    if (matches.every((m) => (m as Stash)._contradiction)) {
      risk = "no_case";
      recommended_action = "none";
    } else {
      risk = "insufficient_info";
      recommended_action = "screen_before_quote";
    }
  }

  const human_review_required = risk === "high_risk";

  // Evidence chain timestamp: newest verification across matches.
  const stamps = matches
    .flatMap((m) => [m.last_verified, ...m.evidence.map((e) => e.last_verified_at)])
    .filter((s): s is string => !!s)
    .sort();
  const evidence_as_of = stamps.length > 0 ? stamps[stamps.length - 1] : null;

  // Why: explain the basis in one honest sentence.
  let why: string;
  if (risk === "no_case" && matches.length > 0) {
    why =
      `Candidate order(s) were retrieved by keyword overlap but the product description contradicts their scope conditions: ${matches[0].match_reason} ` +
      `Scope is order-specific — this is a screening result, not a determination.`;
  } else if (risk === "no_case") {
    why =
      "No order in the census matched this product and origin by product language or HTS reference. Scope is order-specific and HTS alone never determines coverage — a no-match is a screening result, not a determination.";
  } else if (risk === "insufficient_info") {
    why =
      `Insufficient information: candidate order(s) were retrieved by keyword overlap only, without the order's defining product term or an HTS match (${matches[0].case_numbers ?? matches[0].product_keyword}). ` +
      `Add the product's material, form, and use — or its HTS code — and screen again before quoting.`;
  } else {
    const top = matches[0];
    const signals: string[] = [];
    if (htsHit(htsDigits, top.hts_prefix)) signals.push(`HTS ${htsDigits} overlaps the screened HTS reference`);
    const topKw = tokens(top.product_keyword).join(" ");
    if (tokens(product).join(" ").includes(topKw))
      signals.push("product description overlaps the order's product language");
    else signals.push("product characteristics overlap the order's product language");
    signals.push(`origin ${originMissing ? "not specified" : input.origin.trim()}`);
    why =
      `Product characteristics overlap with language in the identified order` +
      (top.case_numbers ? ` (${top.case_numbers})` : "") +
      `. Basis: ${signals.join("; ")}. HTS classification alone does not determine scope coverage.`;
  }

  return {
    risk,
    human_review_required,
    origin_missing: originMissing,
    product,
    origin: input.origin?.trim() || "",
    hts: htsDigits || null,
    manufacturer: input.manufacturer?.trim() || null,
    exporter: input.exporter?.trim() || null,
    matches: matches.slice(0, 12).map(({ ...m }) => {
      const { _strong, _overlap, _downgraded, _contradiction, ...rest } = m as AdCvdMatch & {
        _strong?: boolean; _overlap?: number; _downgraded?: boolean; _contradiction?: boolean;
      };
      return rest;
    }),
    why,
    recommended_action,
    evidence_as_of,
  };
}
