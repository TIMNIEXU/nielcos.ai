import { NextRequest, NextResponse } from "next/server";
import { fetchFrDoc } from "@/lib/compliance/regulatory";

/* Full text of a Federal Register notice, fetched from FR raw_text_url
   (includes annexes as published in text form; the official PDF is
   linked alongside for tables/annex formatting). */

export async function GET(req: NextRequest) {
  const doc = req.nextUrl.searchParams.get("doc") ?? "";
  if (!/^[\w-]+$/.test(doc)) {
    return NextResponse.json({ error: "bad_doc" }, { status: 400 });
  }
  const fr = await fetchFrDoc(doc);
  if (!fr?.raw_text_url) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  try {
    const r = await fetch(fr.raw_text_url, { next: { revalidate: 86400 } });
    if (!r.ok) throw new Error(String(r.status));
    const text = (await r.text()).replace(/<\/?(pre|body|html)>/gi, "").trim().slice(0, 300_000);
    return NextResponse.json({ doc, text, pdf_url: fr.pdf_url ?? null, html_url: fr.html_url ?? null });
  } catch {
    return NextResponse.json(
      { error: "fetch_failed", pdf_url: fr.pdf_url ?? null, html_url: fr.html_url ?? null },
      { status: 502 },
    );
  }
}
