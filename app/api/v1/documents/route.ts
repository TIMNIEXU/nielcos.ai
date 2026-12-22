import { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  v1Guard,
  v1Ok,
  v1Error,
  parsePageParams,
  paginateRows,
  encodeCursor,
  SANDBOX_DOCUMENTS,
} from "@/lib/integrations/v1http";

/* GET /api/v1/documents — the key owner's document metadata (read scope).
   Query: limit (1-100, default 100), cursor, updated_since (filters
   created_at), status (filters parse_status). Response adds
   next_cursor / has_more; pass next_cursor back as ?cursor= for the
   next page. */
export async function GET(req: NextRequest) {
  const g = await v1Guard(req);
  if ("response" in g) return g.response;
  const { ctx } = g;

  const parsed = parsePageParams(req);
  if ("error" in parsed) {
    return v1Error(ctx, 400, "invalid_request", parsed.error, false);
  }
  const p = parsed.params;

  if (ctx.sandbox) {
    const { page, nextCursor, hasMore } = paginateRows(
      SANDBOX_DOCUMENTS,
      p,
      "created_at",
      "parse_status"
    );
    return v1Ok(ctx, { documents: page, next_cursor: nextCursor, has_more: hasMore });
  }

  const sb = await createClient();
  // v2 RPC paginates in SQL (needs supabase/integrations_v2.sql);
  // until it exists, fall back to v1 (latest 100) + in-memory paging.
  const v2 = await sb.rpc("v1_list_documents_v2", {
    p_company_id: ctx.auth!.companyId,
    p_limit: p.limit + 1,
    p_cursor_created: p.cursor?.t ?? null,
    p_cursor_id: p.cursor?.id ?? null,
    p_updated_since: p.updatedSince,
    p_status: p.status,
  });
  if (!v2.error && Array.isArray(v2.data)) {
    const rows = v2.data as Record<string, any>[];
    const hasMore = rows.length > p.limit;
    const page = rows.slice(0, p.limit);
    const last = page[page.length - 1];
    return v1Ok(ctx, {
      documents: page,
      next_cursor:
        hasMore && last ? encodeCursor(String(last.created_at), String(last.id)) : null,
      has_more: hasMore,
    });
  }

  const { data, error } = await sb.rpc("v1_list_documents", {
    p_company_id: ctx.auth!.companyId,
  });
  if (error) return v1Error(ctx, 500, "db_error", error.message);
  const { page, nextCursor, hasMore } = paginateRows(
    (data ?? []) as Record<string, any>[],
    p,
    "created_at",
    "parse_status"
  );
  return v1Ok(ctx, { documents: page, next_cursor: nextCursor, has_more: hasMore });
}
