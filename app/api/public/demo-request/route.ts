import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { notifyNewDemoRequest } from "@/lib/demoNotify";

/* POST /api/public/demo-request — unified inquiry entry from /contact
   (quote / demo / support / API). No login. Inserts into demo_requests;
   inquiry columns come from supabase/contact_v1.sql — until Tim runs it,
   the insert falls back to the legacy columns with a structured summary
   appended to the message, so no lead detail is lost.
   Anti-spam mirrors the other public forms: honeypot, per-IP rate
   limit, 3s time trap, plus a duplicate-submit guard. */

const INQUIRY_TYPES = ["quote", "demo", "support", "api"] as const;
type InquiryType = (typeof INQUIRY_TYPES)[number];

const SERVICES = ["freight", "customs", "drayage", "warehouse", "insurance"] as const;

/* Service -> responsible group entity. Customs filing is arranged
   through verified licensed partners; never claim in-house filing. */
const ENTITY_BY_SERVICE: Record<string, string> = {
  freight: "Niel Supply Chain",
  customs: "Niel Customs (via verified licensed partners)",
  drayage: "JOMA Logistics",
  warehouse: "Niel Supply Chain (warehouse operations)",
  insurance: "Niel Insurance Agency LLC",
};
const ENTITY_BY_TYPE: Record<InquiryType, string> = {
  quote: "Niel Supply Chain",
  demo: "NIEL COS",
  support: "NIEL COS Support",
  api: "NIEL COS",
};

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

/* --- duplicate-submit guard: same email+type+message within 10 min
   returns the original Inquiry ID instead of a second row/email --- */
const recentSubmits = new Map<string, { inquiryId: string; at: number }>();

function makeInquiryId(): string {
  const d = new Date();
  const ymd = `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}${String(d.getUTCDate()).padStart(2, "0")}`;
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `INQ-${ymd}-${rand}`;
}

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad_json" }, { status: 400 });
  }

  const str = (v: unknown, max: number) => {
    const t = typeof v === "string" ? v.trim() : "";
    return t.length <= max ? t : t.slice(0, max);
  };

  /* Honeypot: pretend success, store nothing. */
  if (typeof body.website === "string" && body.website.trim() !== "") {
    return NextResponse.json({ ok: true, inquiryId: makeInquiryId() });
  }

  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (rateLimited(ip)) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }

  const startedAt = typeof body.startedAt === "number" ? body.startedAt : NaN;
  const elapsed = Date.now() - startedAt;
  if (Number.isNaN(startedAt) || (elapsed >= 0 && elapsed < 3000)) {
    return NextResponse.json({ error: "too_fast" }, { status: 400 });
  }

  const name = str(body.name, 120);
  const company = str(body.company, 160);
  const email = str(body.email, 200);
  const message = str(body.message, 2000);
  const locale = str(body.locale, 10);
  const inquiryType: InquiryType = INQUIRY_TYPES.includes(
    body.inquiryType as InquiryType
  )
    ? (body.inquiryType as InquiryType)
    : "demo";
  const services = Array.isArray(body.services)
    ? [...new Set(body.services.filter((s): s is string =>
        typeof s === "string" && (SERVICES as readonly string[]).includes(s)
      ))].slice(0, 8)
    : [];
  const source = str(body.source, 80) || null;

  /* Dynamic-form details: flat string map, capped. */
  const details: Record<string, string> = {};
  if (body.details && typeof body.details === "object") {
    for (const [k, v] of Object.entries(body.details as Record<string, unknown>)) {
      if (typeof v === "string" && v.trim() && Object.keys(details).length < 20) {
        details[str(k, 40)] = str(v, 500);
      }
    }
  }

  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "invalid_contact" }, { status: 400 });
  }
  if (inquiryType === "quote" && services.length === 0) {
    return NextResponse.json({ error: "service_required" }, { status: 400 });
  }

  const assignedEntity =
    inquiryType === "quote" && services.length
      ? [...new Set(services.map((s) => ENTITY_BY_SERVICE[s]))].join("; ")
      : ENTITY_BY_TYPE[inquiryType];

  const dupKey = `${email.toLowerCase()}|${inquiryType}|${message.slice(0, 200)}`;
  const dup = recentSubmits.get(dupKey);
  if (dup && Date.now() - dup.at < WINDOW_MS) {
    return NextResponse.json({
      ok: true,
      inquiryId: dup.inquiryId,
      assignedEntity,
      duplicate: true,
    });
  }

  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    return NextResponse.json({ error: "not_configured" }, { status: 500 });
  }

  const inquiryId = makeInquiryId();
  const summaryLines = [
    `[Inquiry ${inquiryId} · ${inquiryType}${services.length ? ` · ${services.join(", ")}` : ""}]`,
    `Routed to: ${assignedEntity}`,
    source ? `Source: ${source}` : null,
    ...Object.entries(details).map(([k, v]) => `${k}: ${v}`),
  ].filter(Boolean);
  const fullMessage = [message, "", ...summaryLines].join("\n").slice(0, 4000);

  const sb = await createClient();
  let { error } = await sb.from("demo_requests").insert({
    name,
    company: company || null,
    email,
    message: fullMessage || null,
    locale: locale || null,
    inquiry_id: inquiryId,
    inquiry_type: inquiryType,
    services: services.length ? services : null,
    assigned_entity: assignedEntity,
    source,
    details: Object.keys(details).length ? details : null,
  });
  if (error) {
    /* contact_v1.sql not run yet (missing column) — legacy insert with
       the structured summary inside the message (old 2000-char cap). */
    const legacy = await sb.from("demo_requests").insert({
      name,
      company: company || null,
      email,
      message: fullMessage.slice(0, 2000) || null,
      locale: locale || null,
    });
    error = legacy.error;
  }
  if (error) {
    return NextResponse.json(
      { error: "db_error", detail: error.message },
      { status: 500 }
    );
  }

  recentSubmits.set(dupKey, { inquiryId, at: Date.now() });
  if (recentSubmits.size > 500) {
    for (const [k, v] of recentSubmits) {
      if (Date.now() - v.at >= WINDOW_MS) recentSubmits.delete(k);
    }
  }

  await notifyNewDemoRequest({
    name,
    company: company || null,
    email,
    message: fullMessage || null,
    locale: locale || null,
    inquiryId,
    inquiryType,
    assignedEntity,
    source,
  });

  return NextResponse.json({ ok: true, inquiryId, assignedEntity });
}
