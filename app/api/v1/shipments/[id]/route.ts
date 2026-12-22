import { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  v1Guard,
  v1Ok,
  v1Error,
  SANDBOX_SHIPMENTS,
} from "@/lib/integrations/v1http";

/* GET /api/v1/shipments/{id} — one shipment (read scope).
   {id} is the unique GTTID (preferred). As a convenience it also
   matches a master B/L number or container number, but those are not
   unique — an MBL can cover many containers — so alias lookups return
   the first match only. Use GET /api/v1/shipments?mbl=... to list all
   shipments under an MBL. ?by=gttid|mbl|container restricts which
   identifier {id} is matched against. */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const g = await v1Guard(req);
  if ("response" in g) return g.response;
  const { ctx } = g;

  const { id } = await params;
  const by = req.nextUrl.searchParams.get("by")?.trim() || null;
  if (by && !["gttid", "mbl", "container"].includes(by)) {
    return v1Error(
      ctx,
      400,
      "invalid_request",
      "by must be one of: gttid, mbl, container.",
      false
    );
  }
  const matchesBy = (row: Record<string, any>) =>
    !by ||
    (by === "gttid" && row.gttid === id) ||
    (by === "mbl" && row.mbl_no === id) ||
    (by === "container" && row.container_number === id);

  if (ctx.sandbox) {
    const row = SANDBOX_SHIPMENTS.find(
      (s) =>
        (s.gttid === id || s.mbl_no === id || s.container_number === id) &&
        matchesBy(s)
    );
    if (!row) return v1Error(ctx, 404, "not_found", "No shipment matches that identifier.", false);
    return v1Ok(ctx, {
      shipment: { ...row, containers: [row.container_number], milestones: [] },
    });
  }

  const sb = await createClient();
  const { data, error } = await sb.rpc("v1_get_shipment", {
    p_company_id: ctx.auth!.companyId,
    p_gttid: id,
  });
  if (error) return v1Error(ctx, 500, "db_error", error.message);
  const row = Array.isArray(data) ? data[0] : data;
  if (!row || !matchesBy(row)) {
    return v1Error(ctx, 404, "not_found", "No shipment matches that identifier.", false);
  }
  return v1Ok(ctx, { shipment: row });
}
