import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { checkRate, clientIpHash } from "@/lib/rateLimit";

/* GET /api/public/ad-cvd-cases?keyword=&origin=&type=&limit=&offset=
   Full census of AD/CVD orders in effect (Commerce monthly anniversary
   tables via Federal Register, customs_v31). HTS numbers are those listed
   in each order's scope paragraph for convenience/customs purposes only —
   the written scope description is dispositive. An HTS match is a
   screening signal, never a determination. */

export async function GET(req: NextRequest) {
  const ipHash = clientIpHash(req);
  if (!(await checkRate(ipHash, "ad-cvd-cases", 60, 60))) {
    return NextResponse.json({ ok: false, error: "rate_limited" }, { status: 429 });
  }
  const q = req.nextUrl.searchParams;
  const keyword = (q.get("keyword") ?? "").trim().slice(0, 80);
  const origin = (q.get("origin") ?? "").trim().slice(0, 60);
  const type = (q.get("type") ?? "").trim().toUpperCase();
  const limit = Math.min(Math.max(parseInt(q.get("limit") ?? "100", 10) || 100, 1), 200);
  const offset = Math.max(parseInt(q.get("offset") ?? "0", 10) || 0, 0);

  const sb = await createClient();
  let query = sb
    .from("ad_cvd_cases")
    .select("case_number, case_type, country, product_name, hts_references, status, last_verified_at", {
      count: "exact",
    })
    .eq("status", "order_in_place")
    .order("country", { ascending: true })
    .order("product_name", { ascending: true })
    .range(offset, offset + limit - 1);

  if (origin) query = query.eq("country", origin);
  if (type === "AD" || type === "CVD") query = query.eq("case_type", type);
  if (keyword) {
    const k = keyword.replace(/[%_,()]/g, " ").trim();
    if (k) {
      const digits = k.replace(/\./g, "");
      const ors = [`product_name.ilike.%${k}%`, `case_number.ilike.%${k}%`];
      if (/^\d{4,}$/.test(digits)) ors.push(`hts_references.ilike.%${digits.slice(0, 4)}%`);
      query = query.or(ors.join(","));
    }
  }

  const { data, count, error } = await query;
  if (error) {
    return NextResponse.json({ ok: false, error: "db_error" }, { status: 500 });
  }

  /* Origin facet list (distinct countries) for the filter dropdown. */
  let origins: string[] = [];
  if (offset === 0 && !origin && !keyword && !type) {
    const { data: rows } = await sb
      .from("ad_cvd_cases")
      .select("country")
      .eq("status", "order_in_place")
      .limit(2000);
    origins = [...new Set((rows ?? []).map((r) => r.country))].sort();
  }

  return NextResponse.json({
    ok: true,
    total: count ?? 0,
    matches: data ?? [],
    origins,
    notice:
      "Census of AD/CVD orders in effect from Commerce Federal Register notices. HTS numbers are listed in each order for convenience only; the written scope description is dispositive. Verify current scope at access.trade.gov or with a licensed customs broker.",
  });
}
