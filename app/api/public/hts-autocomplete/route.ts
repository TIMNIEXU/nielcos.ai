import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/* GET /api/public/hts-autocomplete?prefix=391910
   Flexport-style HTS autocomplete: typing 4+ digits (dots optional)
   returns matching 10-digit statistical codes with full hierarchical
   descriptions from hts_statistical (customs_v35, USITC Rev 24),
   plus total/capped so the UI can say "showing 20 of 43". Until that
   seed is run — or if it returns nothing — falls back to 8-digit
   lines from hts_schedule so the dropdown still works.
   Chapter 99 prefixes are blocked (reason: "chapter99", no rows):
   99 codes are additional duties, not product classification, and
   must never be selectable as a product HTS. Read-only, anon SELECT. */

const CAP = 20;

/** Digits -> dotted prefix matching the stored dotted form:
 *  "3919" -> "3919", "39191" -> "3919.1", "3919101" -> "3919.10.1",
 *  "391910101" -> "3919.10.10.1". */
function dottedPrefix(digits: string): string {
  const d = digits.slice(0, 10);
  let out = d.slice(0, 4);
  if (d.length > 4) out += `.${d.slice(4, 6)}`;
  if (d.length > 6) out += `.${d.slice(6, 8)}`;
  if (d.length > 8) out += `.${d.slice(8, 10)}`;
  return out;
}

export async function GET(req: NextRequest) {
  const raw = (req.nextUrl.searchParams.get("prefix") ?? "").trim();
  const digits = raw.replace(/[^0-9]/g, "");
  if (digits.length < 4 || !/^[\d.\s]+$/.test(raw)) {
    return NextResponse.json({ source: "none", results: [], total: 0, capped: false });
  }
  if (digits.startsWith("99")) {
    return NextResponse.json({
      source: "none",
      results: [],
      total: 0,
      capped: false,
      reason: "chapter99",
    });
  }
  const sb = await createClient();

  // Preferred: 10-digit statistical lines (customs_v35).
  try {
    const { data, error, count } = await sb
      .from("hts_statistical")
      .select("hts_no, description, unit", { count: "exact" })
      .like("hts_no", `${dottedPrefix(digits)}%`)
      .order("hts_no", { ascending: true })
      .limit(CAP);
    if (!error && data && data.length > 0) {
      const total = count ?? data.length;
      return NextResponse.json({
        source: "statistical",
        results: data,
        total,
        capped: total > data.length,
      });
    }
  } catch {
    /* table not seeded yet — fall through to the 8-digit schedule */
  }

  // Fallback: 8-digit schedule lines (prefix truncated to 8 digits).
  // Chapter 99 lines are excluded here too, belt and braces.
  const { data, error, count } = await sb
    .from("hts_schedule")
    .select("hts_no, description", { count: "exact" })
    .like("hts_no", `${dottedPrefix(digits.slice(0, 8))}%`)
    .not("hts_no", "like", "99%")
    .order("hts_no", { ascending: true })
    .limit(CAP);
  if (error) {
    return NextResponse.json(
      { source: "none", results: [], total: 0, capped: false },
      { status: 500 }
    );
  }
  const rows = (data ?? []).map((r) => ({ ...r, unit: "" }));
  const total = count ?? rows.length;
  return NextResponse.json({
    source: "schedule8",
    results: rows,
    total,
    capped: total > rows.length,
  });
}
