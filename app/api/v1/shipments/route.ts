import { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  v1Guard,
  v1Ok,
  v1Error,
  parsePageParams,
  paginateRows,
  SANDBOX_SHIPMENTS,
} from "@/lib/integrations/v1http";

/* GET /api/v1/shipments — list the key owner's shipments (read scope).
   Query: limit (1-100, default 100), cursor, updated_since, status,
   and exact-match search filters gttid / mbl / container. A master B/L
   can cover many containers/shipments, so search returns a list; use
   the unique gttid (or id) to address one shipment. */
export async function GET(req: NextRequest) {
  const g = await v1Guard(req);
  if ("response" in g) return g.response;
  const { ctx } = g;

  const parsed = parsePageParams(req);
  if ("error" in parsed) {
    return v1Error(ctx, 400, "invalid_request", parsed.error, false);
  }
  const p = parsed.params;
  const q = req.nextUrl.searchParams;
  const filters = {
    gttid: q.get("gttid")?.trim() || null,
    mbl: q.get("mbl")?.trim() || null,
    container: q.get("container")?.trim() || null,
  };
  const applyFilters = (rows: Record<string, any>[]) =>
    rows.filter(
      (r) =>
        (!filters.gttid || r.gttid === filters.gttid) &&
        (!filters.mbl || r.mbl_no === filters.mbl) &&
        (!filters.container || r.container_number === filters.container)
    );

  if (ctx.sandbox) {
    const { page, nextCursor, hasMore } = paginateRows(
      applyFilters(SANDBOX_SHIPMENTS),
      p,
      "updated_at",
      "status"
    );
    return v1Ok(ctx, { shipments: page, next_cursor: nextCursor, has_more: hasMore });
  }

  const sb = await createClient();
  // v2 RPC paginates in SQL (needs supabase/integrations_v2.sql);
  // until it exists, fall back to v1 (latest 100) + in-memory paging.
  const v2 = await sb.rpc("v1_list_shipments_v2", {
    p_company_id: ctx.auth!.companyId,
    p_limit: p.limit + 1,
    p_cursor_updated: p.cursor?.t ?? null,
    p_cursor_id: p.cursor?.id ?? null,
    p_updated_since: p.updatedSince,
    p_status: p.status,
    p_gttid: filters.gttid,
    p_mbl: filters.mbl,
    p_container: filters.container,
  });
  if (!v2.error && Array.isArray(v2.data)) {
    const rows = v2.data as Record<string, any>[];
    const hasMore = rows.length > p.limit;
    const page = rows.slice(0, p.limit);
    const last = page[page.length - 1];
    return v1Ok(ctx, {
      shipments: page,
      next_cursor:
        hasMore && last
          ? Buffer.from(
              JSON.stringify({ t: String(last.updated_at), id: String(last.id) }),
              "utf8"
            ).toString("base64url")
          : null,
      has_more: hasMore,
    });
  }

  const { data, error } = await sb.rpc("v1_list_shipments", {
    p_company_id: ctx.auth!.companyId,
  });
  if (error) return v1Error(ctx, 500, "db_error", error.message);
  const { page, nextCursor, hasMore } = paginateRows(
    applyFilters((data ?? []) as Record<string, any>[]),
    p,
    "updated_at",
    "status"
  );
  return v1Ok(ctx, { shipments: page, next_cursor: nextCursor, has_more: hasMore });
}
