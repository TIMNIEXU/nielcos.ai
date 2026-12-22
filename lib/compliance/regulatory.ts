/* Regulatory Radar enrichment.
   Published / effective / applicability / expiration / comment-deadline are
   SEPARATE fields — never conflated. The Federal Register API is the source
   of truth for auto-imported notices; DB columns (compliance_v5.sql) cache
   the same values once Tim runs that migration. Until then the public API
   enriches on the fly from FR, so the page is correct either way. */

export type RegStatus =
  | "Proposed" | "Investigation" | "Final" | "Effective" | "Suspended" | "Expired";

export type RegFields = {
  fr_document_number: string | null;
  published_date: string | null;
  effective_date: string | null;
  applicability_start: string | null;
  applicability_end: string | null;
  expiration_date: string | null;
  comment_deadline: string | null;
  status: RegStatus | null;
  kind: "legal_change" | "advisory" | null;
  agency: string | null;
  pdf_url: string | null;
  raw_text_url: string | null;
  affected_hts: string[];
  chapter99: string[];
  origins: string[];
  duty_change: string | null;
  required_action: string | null;
};

export type FrDoc = {
  title: string;
  abstract?: string | null;
  type?: string | null;
  action?: string | null;
  dates?: string | null;
  publication_date?: string | null;
  effective_on?: string | null;
  comments_close_on?: string | null;
  html_url?: string | null;
  pdf_url?: string | null;
  raw_text_url?: string | null;
  document_number?: string | null;
  agencies?: { name: string }[] | null;
};

const MONTHS: Record<string, string> = {
  january: "01", february: "02", march: "03", april: "04", may: "05", june: "06",
  july: "07", august: "08", september: "09", october: "10", november: "11", december: "12",
};

function parseLongDate(s: string): string | null {
  const m = s.match(/(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),\s*(\d{4})/i);
  if (!m) return null;
  return `${m[3]}-${MONTHS[m[1].toLowerCase()]}-${m[2].padStart(2, "0")}`;
}

const COUNTRIES = [
  "China", "Mexico", "Canada", "Vietnam", "Thailand", "India", "Indonesia",
  "Brazil", "Japan", "South Korea", "Korea", "Taiwan", "European Union",
  "United Kingdom", "Chile", "Morocco", "Costa Rica", "Dominican Republic",
  "El Salvador", "Guatemala", "Honduras", "Nicaragua", "Peru", "Colombia",
  "Panama", "Malaysia", "Cambodia", "Laos", "Philippines", "Turkey",
];

export function docNumberFromUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const m = url.match(/federalregister\.gov\/documents\/\d{4}\/\d{2}\/\d{2}\/([\w-]+)\//);
  return m ? m[1] : null;
}

export function classify(d: FrDoc, today = new Date().toISOString().slice(0, 10)): RegFields {
  const title = d.title ?? "";
  const text = `${title} ${d.abstract ?? ""} ${d.action ?? ""}`.toLowerCase();
  const dates = d.dates ?? "";

  // ── Dates: each from its own source, unknown stays null ──
  const published = d.publication_date ?? null;
  const effective = d.effective_on ?? null;
  let appStart: string | null = null;
  let appEnd: string | null = null;
  const appMatch = dates.match(/applicable (?:as of|on|beginning)\s+([^.;]+)/i);
  if (appMatch) appStart = parseLongDate(appMatch[1]);
  if (!appStart) {
    const q = `${dates} ${d.abstract ?? ""}`.match(/quarter beginning\s+([^.;]+)/i);
    if (q) appStart = parseLongDate(q[1]);
  }
  if (appStart && /quarter/i.test(title)) {
    // Quarterly rate notices apply to that calendar quarter only.
    const [y, mo] = appStart.split("-").map(Number);
    const endMonth = mo + 2;
    const lastDay = new Date(Date.UTC(y, endMonth, 0)).getUTCDate();
    appEnd = `${y}-${String(endMonth).padStart(2, "0")}-${lastDay}`;
  }
  let commentDeadline = d.comments_close_on ?? null;
  if (!commentDeadline && /deadline|comments/i.test(dates)) {
    commentDeadline = parseLongDate(dates);
  }
  let expiration: string | null = null;
  const expMatch = `${dates} ${d.abstract ?? ""}`.match(/(?:expires?|expiration|through|until)\s+(?:on\s+)?((?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},\s*\d{4})/i);
  if (expMatch && !appEnd) expiration = parseLongDate(expMatch[1]);

  // ── Status ──
  let status: RegStatus;
  if (/\bsuspend/i.test(text)) status = "Suspended";
  else if ((expiration && expiration < today) || (appEnd && appEnd < today)) status = "Expired";
  else if (
    d.type === "Proposed Rule" ||
    /request for comments|comments and notice of a public hearing|proposed/i.test(`${d.action ?? ""} ${title}`)
  ) status = "Proposed";
  else if (/investigation/.test(text) && /determination|initiation|review/.test(text) && !effective)
    status = "Investigation";
  else if (effective && effective <= today) status = "Effective";
  else status = "Final"; // announced; effective/applicability in future or unstated

  // ── Kind: does it change law/rates, or is it a business advisory? ──
  const advisory =
    /interest rates|examination|exam\b|request for comments|public hearing|special 301 review/i.test(title) ||
    status === "Proposed";
  const kind: RegFields["kind"] = advisory ? "advisory" : "legal_change";

  // ── Structured extraction (only what's actually in the text) ──
  const body = `${title} ${d.abstract ?? ""}`;
  const affected_hts = [...new Set(body.match(/\b\d{4}\.\d{2}(?:\.\d{2})?\b/g) ?? [])]
    .filter((c) => !c.startsWith("9903"));
  const chapter99 = [...new Set(body.match(/\b9903\.\d{2}(?:\.\d{2})?\b/g) ?? [])];
  const origins = COUNTRIES.filter((c) => new RegExp(`\\b${c}\\b`).test(body));
  const pct = body.match(/[^.]*\b\d+(?:\.\d+)?\s*(?:percent|%)[^.]*/i);
  const duty_change = pct ? pct[0].trim().slice(0, 220) : null;

  const required_action =
    status === "Proposed"
      ? commentDeadline
        ? `Submit comments by ${commentDeadline} if affected; no rate change yet.`
        : "Comment period open; no rate change yet."
      : status === "Investigation"
        ? "No duty change from this notice. Monitor for a subsequent action notice before repricing."
        : status === "Effective"
          ? "Apply from the effective date; verify against the official notice before filing."
          : appStart && appStart > today
            ? `Prepare for applicability from ${appStart}; entries before that date use prior rules.`
            : "Verify applicability against the official notice before filing.";

  return {
    fr_document_number: d.document_number ?? null,
    published_date: published,
    effective_date: effective,
    applicability_start: appStart,
    applicability_end: appEnd,
    expiration_date: expiration,
    comment_deadline: commentDeadline,
    status,
    kind,
    agency: d.agencies?.[0]?.name ?? null,
    pdf_url: d.pdf_url ?? null,
    raw_text_url: d.raw_text_url ?? null,
    affected_hts,
    chapter99,
    origins,
    duty_change,
    required_action,
  };
}

const FR_FIELDS = [
  "title", "abstract", "type", "action", "dates", "publication_date",
  "effective_on", "comments_close_on", "html_url", "pdf_url",
  "raw_text_url", "document_number", "agencies",
];

/** Fetch one FR document's metadata (cached 1h by Next fetch cache). */
export async function fetchFrDoc(docNumber: string): Promise<FrDoc | null> {
  if (!/^[\w-]+$/.test(docNumber)) return null;
  const params = new URLSearchParams();
  for (const f of FR_FIELDS) params.append("fields[]", f);
  try {
    const r = await fetch(
      `https://www.federalregister.gov/api/v1/documents/${docNumber}.json?${params}`,
      { next: { revalidate: 3600 } },
    );
    if (!r.ok) return null;
    return (await r.json()) as FrDoc;
  } catch {
    return null;
  }
}
