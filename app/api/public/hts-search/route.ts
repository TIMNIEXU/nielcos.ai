import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/* GET /api/public/hts-search?code=3924.90.5650
   Full-schedule HTS code search for HS Lookup: accepts 2/4/6/8/10 digits
   with or without dots. Distinguishes a valid code (official description,
   MFN rate, revision — whether or not a product guide exists) from an
   invalid code. Prefix queries return up to 50 schedule lines.
   Read-only over hts_schedule (anon SELECT, customs_v5). */

const CAP = 50;

/** "3924905650" -> "3924.90.56" (8-digit schedule line); shorter inputs
 *  become dotted prefixes: "39249" -> "3924.9", "39" -> "39". */
function dotted(digits: string): string {
  if (digits.length <= 4) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 4)}.${digits.slice(4)}`;
  return `${digits.slice(0, 4)}.${digits.slice(4, 6)}.${digits.slice(6, 8)}`;
}

export async function GET(req: NextRequest) {
  const raw = (req.nextUrl.searchParams.get("code") ?? "").trim();
  const digits = raw.replace(/[^0-9]/g, "");
  if (digits.length < 2 || digits.length > 10 || !/^[\d.\s]+$/.test(raw)) {
    return NextResponse.json(
      { valid: false, reason: "not-a-code", digits },
      { status: 400 }
    );
  }
  const prefix = dotted(digits);
  const sb = await createClient();
  const { data, count, error } = await sb
    .from("hts_schedule")
    .select("hts_no, description, general_rate, rate_text, revision", {
      count: "exact",
    })
    .like("hts_no", `${prefix}%`)
    .order("hts_no", { ascending: true })
    .limit(CAP);
  if (error) {
    return NextResponse.json({ valid: false, reason: "error" }, { status: 500 });
  }
  const lines = data ?? [];
  const total = count ?? lines.length;
  // Exact schedule line: full 4/6/8-digit input matching a row, or the
  // 8-digit line behind a 10-digit statistical number.
  const exact =
    digits.length >= 4
      ? lines.find((l) => l.hts_no === prefix) ??
        (digits.length === 10
          ? lines.find((l) => l.hts_no === dotted(digits.slice(0, 8)))
          : undefined) ??
        null
      : null;
  return NextResponse.json({
    query: raw,
    digits,
    valid: total > 0,
    exact,
    // 10-digit input: schedule holds the 8-digit line; the last two digits
    // are the statistical suffix, reported back unverified.
    statisticalSuffix: digits.length === 10 ? digits.slice(8) : null,
    lines,
    total,
    capped: total > lines.length,
    revision: lines[0]?.revision ?? null,
  });
}
