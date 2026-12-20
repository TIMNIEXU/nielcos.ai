import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/* POST /api/public/insurance-quote — public cargo-insurance quote request.
   No login. Inserts into insurance_quotes; the RLS "public insert" policy
   forces company_id NULL + status 'new' and caps field lengths, so the form
   cannot claim or pre-triage a lead. Server-side validation mirrors it.
   The Bond Intelligence wizard (/bond) posts coverage='bond' with the
   bond_* assessment columns (needs insurance_v2.sql). */

/* --- anti-spam: per-IP rate limit (best-effort, per instance) --- */
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const hits = new Map<string, number[]>();

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 500) {
    for (const [k, v] of hits) {
      if (v.every((t) => now - t >= WINDOW_MS)) hits.delete(k);
    }
  }
  return recent.length > MAX_PER_WINDOW;
}

const MODES = new Set(["ocean", "air", "bond"]);
const COVERAGES = new Set(["marine", "warehouse", "contingent", "stock", "bond"]);
const BOND_RECS = new Set(["continuous", "stb", "none_needed"]);

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  /* Honeypot: hidden "website" field humans never fill. Fake success. */
  if (typeof body.website === "string" && body.website.trim() !== "") {
    return NextResponse.json({ ok: true });
  }
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (rateLimited(ip)) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }
  /* Time trap: form sends render time; direct API posts have none. */
  const startedAt = typeof body.startedAt === "number" ? body.startedAt : NaN;
  const elapsed = Date.now() - startedAt;
  if (Number.isNaN(startedAt) || (elapsed >= 0 && elapsed < 3000)) {
    return NextResponse.json({ error: "too_fast" }, { status: 400 });
  }
  const s = (v: unknown, max: number) => {
    const t = String(v ?? "").trim();
    return t.length <= max ? t : "";
  };
  const name = s(body.name, 120);
  const email = s(body.email, 200);
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "invalid_contact" }, { status: 400 });
  }
  const mode = MODES.has(body.mode) ? body.mode : "ocean";
  const coverage = COVERAGES.has(body.coverage) ? body.coverage : "marine";
  const cargoValue = Number(body.cargo_value);
  const num = (v: unknown) => {
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? n : null;
  };
  const int = (v: unknown) => {
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? Math.floor(n) : null;
  };
  const bondRec = BOND_RECS.has(body.bond_recommendation)
    ? body.bond_recommendation
    : null;
  const row = {
    name,
    company: s(body.company, 160) || null,
    email,
    phone: s(body.phone, 40) || null,
    cargo_value:
      Number.isFinite(cargoValue) && cargoValue > 0 ? cargoValue : null,
    currency: s(body.currency, 8) || "USD",
    origin: s(body.origin, 120) || null,
    destination: s(body.destination, 120) || null,
    mode,
    coverage,
    message: s(body.message, 2000) || null,
    // Bond Intelligence assessment (only meaningful for coverage='bond')
    bond_recommendation: coverage === "bond" ? bondRec : null,
    bond_amount_est: coverage === "bond" ? num(body.bond_amount_est) : null,
    annual_import_value: coverage === "bond" ? num(body.annual_import_value) : null,
    entries_per_year: coverage === "bond" ? int(body.entries_per_year) : null,
    duties_paid: coverage === "bond" ? num(body.duties_paid) : null,
  };

  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    return NextResponse.json({ error: "not_configured" }, { status: 500 });
  }
  const sb = await createClient();
  const { error } = await sb.from("insurance_quotes").insert(row);
  if (error) {
    return NextResponse.json(
      { error: "db_error", detail: error.message },
      { status: 500 }
    );
  }
  return NextResponse.json({ ok: true });
}
