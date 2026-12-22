import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { classify, docNumberFromUrl, fetchFrDoc } from "@/lib/compliance/regulatory";

/* Public regulatory feed — only Federal Register auto-synced items.
   Each item is enriched from the FR API so published / effective /
   applicability / comment-deadline dates and status are never conflated
   (the DB's legacy effective_date held publication_date). */

export async function GET() {
  const sb = await createClient();
  const { data, error } = await sb
    .from("compliance_updates")
    .select("*")
    .eq("auto_imported", true)
    .order("created_at", { ascending: false })
    .limit(30);
  if (error) return NextResponse.json({ error: "db_error" }, { status: 500 });

  const rows = data ?? [];
  const updates = await Promise.all(
    rows.map(async (u: any) => {
      const docNum = u.fr_document_number ?? docNumberFromUrl(u.url);
      const fr = docNum ? await fetchFrDoc(docNum) : null;
      const fields = fr
        ? classify(fr)
        : {
            fr_document_number: docNum,
            published_date: u.published_date ?? null,
            effective_date: null,
            applicability_start: u.applicability_start ?? null,
            applicability_end: u.applicability_end ?? null,
            expiration_date: u.expiration_date ?? null,
            comment_deadline: u.comment_deadline ?? null,
            status: u.status ?? null,
            kind: u.kind ?? null,
            agency: u.source?.split("·")[0]?.trim() ?? null,
            pdf_url: u.pdf_url ?? null,
            raw_text_url: u.raw_text_url ?? null,
            affected_hts: u.affected_hts ?? [],
            chapter99: u.chapter99 ?? [],
            origins: u.origins ?? [],
            duty_change: u.duty_change ?? null,
            required_action: u.required_action ?? null,
          };
      return {
        id: u.id, title: u.title, title_zh: u.title_zh, body: u.body,
        body_zh: u.body_zh, source: u.source, url: u.url,
        created_at: u.created_at, ...fields,
      };
    }),
  );
  updates.sort((a, b) =>
    (b.published_date ?? b.created_at ?? "").localeCompare(a.published_date ?? a.created_at ?? ""),
  );

  let lastSync: string | null = null;
  let lastSyncExact = false;
  const { data: run } = await sb
    .from("compliance_sync_runs")
    .select("finished_at, ok")
    .eq("ok", true)
    .order("finished_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (run?.finished_at) {
    lastSync = run.finished_at;
    lastSyncExact = true;
  } else if (rows.length) {
    lastSync = rows.reduce(
      (m: string, r: any) => (r.created_at > m ? r.created_at : m),
      rows[0].created_at,
    );
  }

  return NextResponse.json({
    updates: updates.slice(0, 12),
    last_sync: lastSync,
    last_sync_exact: lastSyncExact,
    source: "Federal Register (CBP + USTR)",
    sync_schedule: "daily",
  });
}
