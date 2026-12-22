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
      if (/^\d{4,}$/.test(digits)) {
        /* HTS search, dotted or not (7604210000 / 7604.21 / 7604): match the
           stored dotted codes at heading level for 4-digit input, and at
           6/8/10-digit prefix levels for longer input so a full 10-digit
           query still hits cases listing only the 6-digit subheading —
           without matching sibling subheadings (7604.29 ≠ 7604.21). */
        if (digits.length < 6) {
          ors.push(`hts_references.ilike.%${digits.slice(0, 4)}%`);
        } else {
          const d = digits.padEnd(10, "0");
          ors.push(`hts_references.ilike.%${d.slice(0, 4)}.${d.slice(4, 6)}%`);
          if (digits.length >= 8)
            ors.push(`hts_references.ilike.%${d.slice(0, 4)}.${d.slice(4, 6)}.${d.slice(6, 8)}%`);
          if (digits.length >= 10)
            ors.push(
              `hts_references.ilike.%${d.slice(0, 4)}.${d.slice(4, 6)}.${d.slice(6, 8)}.${d.slice(8, 10)}%`
            );
        }
      }
      query = query.or(ors.join(","));
    }
  }

  const { data, count, error } = await query;
  if (error) {
    return NextResponse.json({ ok: false, error: "db_error" }, { status: 500 });
  }

  /* Origin facet list (distinct countries) for the filter dropdown, plus
     data-integrity stats for the header (total / missing HTS / missing
     scope / last verified). Missing HTS or scope means our census could
     not extract it yet — never that the order does not apply. */
  let origins: string[] = [];
  let stats: {
    total: number;
    missingHts: number;
    missingScope: number;
    lastVerified: string | null;
  } | null = null;
  if (offset === 0 && !origin && !keyword && !type) {
    const { data: rows } = await sb
      .from("ad_cvd_cases")
      .select("country")
      .eq("status", "order_in_place")
      .limit(2000);
    origins = [...new Set((rows ?? []).map((r) => r.country))].sort();

    const head = { count: "exact" as const, head: true };
    const [all, noHts, noScope, latest] = await Promise.all([
      sb.from("ad_cvd_cases").select("case_number", head).eq("status", "order_in_place"),
      sb
        .from("ad_cvd_cases")
        .select("case_number", head)
        .eq("status", "order_in_place")
        .is("hts_references", null),
      sb
        .from("ad_cvd_cases")
        .select("case_number", head)
        .eq("status", "order_in_place")
        .is("scope_summary", null)
        .is("scope_text_original", null),
      sb
        .from("ad_cvd_cases")
        .select("last_verified_at")
        .eq("status", "order_in_place")
        .order("last_verified_at", { ascending: false, nullsFirst: false })
        .limit(1),
    ]);
    stats = {
      total: all.count ?? 0,
      missingHts: noHts.count ?? 0,
      missingScope: noScope.count ?? 0,
      lastVerified: latest.data?.[0]?.last_verified_at ?? null,
    };
  }

  return NextResponse.json({
    ok: true,
    total: count ?? 0,
    matches: data ?? [],
    origins,
    stats,
    notice:
      "Census of AD/CVD orders in effect from Commerce Federal Register notices. HTS numbers are listed in each order for convenience only; the written scope description is dispositive. Verify current scope at access.trade.gov or with a licensed customs broker.",
  });
}
