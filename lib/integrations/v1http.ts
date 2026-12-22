import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { authV1, type V1Auth } from "./v1auth";

/* Shared HTTP contract for /api/v1/* (documented at /developers and in
   /openapi.json):
   - Errors: { error, detail?, request_id, retryable } — error/detail kept
     for backward compatibility; request_id + retryable are additive.
   - Rate limit: 120 requests/minute per API key (sandbox: per IP),
     best-effort per server instance. 429 carries Retry-After.
   - Sandbox: the documented test key returns canned sample data only and
     never touches tenant data. */

export const RATE_LIMIT_PER_MINUTE = 120;
export const SANDBOX_KEY = "niel_sk_test_sandbox";

const WINDOW_MS = 60_000;
const hits = new Map<string, number[]>();

function checkRate(bucket: string): { ok: boolean; remaining: number; retryAfterSec: number } {
  const now = Date.now();
  const recent = (hits.get(bucket) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(bucket, recent);
  if (hits.size > 1000) {
    for (const [k, v] of hits) {
      if (v.every((t) => now - t >= WINDOW_MS)) hits.delete(k);
    }
  }
  const remaining = Math.max(0, RATE_LIMIT_PER_MINUTE - recent.length);
  const retryAfterSec =
    recent.length > RATE_LIMIT_PER_MINUTE
      ? Math.max(1, Math.ceil((recent[0] + WINDOW_MS - now) / 1000))
      : 0;
  return { ok: recent.length <= RATE_LIMIT_PER_MINUTE, remaining, retryAfterSec };
}

export type V1Context = {
  requestId: string;
  sandbox: boolean;
  auth: V1Auth | null;
  rate: { remaining: number };
};

export function v1Error(
  ctx: { requestId: string },
  status: number,
  error: string,
  detail?: string,
  retryable = status >= 500 || status === 429,
  extraHeaders?: Record<string, string>
): NextResponse {
  return NextResponse.json(
    { error, ...(detail ? { detail } : {}), request_id: ctx.requestId, retryable },
    { status, headers: { "X-Request-Id": ctx.requestId, ...extraHeaders } }
  );
}

export function v1Ok(
  ctx: V1Context,
  body: Record<string, unknown>,
  status = 200
): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: {
      "X-Request-Id": ctx.requestId,
      "X-RateLimit-Limit": String(RATE_LIMIT_PER_MINUTE),
      "X-RateLimit-Remaining": String(ctx.rate.remaining),
      ...(ctx.sandbox ? { "X-Niel-Sandbox": "true" } : {}),
    },
  });
}

/* Authenticate + authorize + rate-limit a v1 read request.
   Returns { ctx } on success or { response } to return immediately.
   401 = missing/invalid key, 403 = valid key without the read scope. */
export async function v1Guard(
  req: NextRequest
): Promise<{ ctx: V1Context } | { response: NextResponse }> {
  const requestId = randomUUID();
  const hdr = req.headers.get("authorization") ?? "";
  const sandbox = hdr.trim() === `Bearer ${SANDBOX_KEY}`;
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";

  let auth: V1Auth | null = null;
  if (!sandbox) {
    auth = await authV1(req);
    if (!auth) {
      return {
        response: v1Error(
          { requestId },
          401,
          "unauthorized",
          "Send Authorization: Bearer niel_sk_... with a valid API key.",
          false
        ),
      };
    }
    if (!auth.scopes.includes("read")) {
      return {
        response: v1Error(
          { requestId },
          403,
          "forbidden",
          "This API key does not have the read scope.",
          false
        ),
      };
    }
  }

  const bucket = sandbox ? `sandbox:${ip}` : `key:${auth!.keyId}`;
  const rate = checkRate(bucket);
  if (!rate.ok) {
    return {
      response: v1Error(
        { requestId },
        429,
        "rate_limited",
        `Limit is ${RATE_LIMIT_PER_MINUTE} requests/minute per API key.`,
        true,
        {
          "Retry-After": String(rate.retryAfterSec),
          "X-RateLimit-Limit": String(RATE_LIMIT_PER_MINUTE),
          "X-RateLimit-Remaining": "0",
        }
      ),
    };
  }
  return { ctx: { requestId, sandbox, auth, rate: { remaining: rate.remaining } } };
}

/* ---- cursor pagination over rows sorted newest-first ---- */

export type PageParams = {
  limit: number;
  cursor: { t: string; id: string } | null;
  updatedSince: string | null;
  status: string | null;
};

export function parsePageParams(
  req: NextRequest
): { params: PageParams } | { error: string } {
  const q = req.nextUrl.searchParams;
  let limit = 100;
  const rawLimit = q.get("limit");
  if (rawLimit !== null) {
    limit = Number(rawLimit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      return { error: "limit must be an integer between 1 and 100." };
    }
  }
  let cursor: PageParams["cursor"] = null;
  const rawCursor = q.get("cursor");
  if (rawCursor) {
    try {
      const parsed = JSON.parse(
        Buffer.from(rawCursor, "base64url").toString("utf8")
      );
      if (typeof parsed?.t !== "string" || typeof parsed?.id !== "string") {
        throw new Error("shape");
      }
      cursor = parsed;
    } catch {
      return { error: "cursor is not a valid pagination cursor." };
    }
  }
  let updatedSince: string | null = null;
  const rawSince = q.get("updated_since");
  if (rawSince) {
    const d = new Date(rawSince);
    if (Number.isNaN(d.getTime())) {
      return { error: "updated_since must be an ISO 8601 timestamp." };
    }
    updatedSince = d.toISOString();
  }
  const status = q.get("status")?.trim() || null;
  return { params: { limit, cursor, updatedSince, status } };
}

export function encodeCursor(t: string, id: string): string {
  return Buffer.from(JSON.stringify({ t, id }), "utf8").toString("base64url");
}

/* Apply updated_since/status/cursor/limit to rows already sorted by
   timeField desc. Used as fallback until integrations_v2.sql is run
   (the v1 RPCs cap at the latest 100 rows), and for sandbox data. */
export function paginateRows<T extends Record<string, any>>(
  rows: T[],
  p: PageParams,
  timeField: string,
  statusField: string
): { page: T[]; nextCursor: string | null; hasMore: boolean } {
  let out = rows;
  if (p.updatedSince) {
    out = out.filter((r) => String(r[timeField] ?? "") >= p.updatedSince!);
  }
  if (p.status) {
    out = out.filter((r) => String(r[statusField] ?? "") === p.status);
  }
  if (p.cursor) {
    const { t, id } = p.cursor;
    out = out.filter((r) => {
      const rt = String(r[timeField] ?? "");
      return rt < t || (rt === t && String(r.id) < id);
    });
  }
  const page = out.slice(0, p.limit);
  const hasMore = out.length > p.limit;
  const last = page[page.length - 1];
  return {
    page,
    hasMore,
    nextCursor:
      hasMore && last ? encodeCursor(String(last[timeField]), String(last.id)) : null,
  };
}

/* ---- sandbox sample data (fictional; never tenant data) ---- */

export const SANDBOX_SHIPMENTS = [
  {
    id: "00000000-0000-4000-8000-000000000001",
    gttid: "NIEL-2026-000123",
    mbl_no: "MAEU123456789",
    container_number: "MSKU1234565",
    status: "in_transit",
    origin: "Shenzhen, CN",
    destination: "Chicago, IL, US",
    current_location: "Pacific Ocean",
    eta: "2027-01-15",
    updated_at: "2026-12-21T00:00:00.000Z",
    sample: true,
  },
  {
    id: "00000000-0000-4000-8000-000000000002",
    gttid: "NIEL-2026-000124",
    mbl_no: "ONEY987654321",
    container_number: "TCLU7654321",
    status: "delivered",
    origin: "Ningbo, CN",
    destination: "Edison, NJ, US",
    current_location: "Edison, NJ, US",
    eta: "2026-12-10",
    updated_at: "2026-12-12T00:00:00.000Z",
    sample: true,
  },
];

export const SANDBOX_DOCUMENTS = [
  {
    id: "00000000-0000-4000-8000-000000000101",
    file_name: "commercial-invoice-sample.pdf",
    file_size: 48213,
    shipment_id: "00000000-0000-4000-8000-000000000001",
    parse_status: "parsed",
    created_at: "2026-12-20T00:00:00.000Z",
    sample: true,
  },
  {
    id: "00000000-0000-4000-8000-000000000102",
    file_name: "packing-list-sample.pdf",
    file_size: 31987,
    shipment_id: "00000000-0000-4000-8000-000000000001",
    parse_status: "parsed",
    created_at: "2026-12-19T00:00:00.000Z",
    sample: true,
  },
];
