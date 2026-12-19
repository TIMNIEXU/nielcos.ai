"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

/* Demo leads from /contact. RLS (demo_requests_v1.sql) lets only the
   operator company read unclaimed leads and update their status. */

type Lead = {
  id: string;
  created_at: string;
  name: string;
  company: string | null;
  email: string;
  message: string | null;
  status: "new" | "contacted" | "closed";
};

export default function DemoLeads({
  messages,
  locale,
}: {
  messages: Record<string, string>;
  locale: string;
}) {
  const [leads, setLeads] = useState<Lead[] | null>(null);
  const t = (k: string) => messages[k] ?? k;

  const load = useCallback(async () => {
    const sb = createClient();
    const { data } = await sb
      .from("demo_requests")
      .select("id, created_at, name, company, email, message, status")
      .order("created_at", { ascending: false })
      .limit(100);
    setLeads((data ?? []) as Lead[]);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function setStatus(id: string, status: Lead["status"]) {
    const sb = createClient();
    const { data: profile } = await sb
      .from("profiles")
      .select("company_id")
      .single();
    await sb
      .from("demo_requests")
      .update({ status, company_id: profile?.company_id ?? null })
      .eq("id", id);
    load();
  }

  const badge = (s: Lead["status"]) =>
    s === "new"
      ? "bg-amber-100 text-amber-800"
      : s === "contacted"
        ? "bg-sky-100 text-sky-800"
        : "bg-stone-100 text-stone-500";

  return (
    <section className="mt-10">
      <h2 className="text-[18px] font-bold text-ink">{t("demoTitle")}</h2>
      <p className="mt-1 text-[13.5px] text-muted">{t("demoSub")}</p>
      {leads === null ? (
        <p className="mt-4 text-[13.5px] text-ink-soft">…</p>
      ) : leads.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-line bg-white p-5 text-[13.5px] text-ink-soft">
          {t("demoEmpty")}
        </p>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="w-full text-left text-[13.5px]">
            <thead>
              <tr className="border-b border-line text-[12px] uppercase tracking-wide text-ink-soft">
                <th className="px-4 py-3">{t("thContact")}</th>
                <th className="px-4 py-3">{t("thCompany")}</th>
                <th className="px-4 py-3">{t("thSubmitted")}</th>
                <th className="px-4 py-3">{t("thStatus")}</th>
                <th className="px-4 py-3">{t("thActions")}</th>
              </tr>
            </thead>
            <tbody>
              {leads.map((l) => (
                <tr key={l.id} className="border-b border-line last:border-0">
                  <td className="px-4 py-3 font-bold text-ink">
                    {l.name}
                    <span className="block text-[12px] font-normal text-faint">
                      {l.email}
                    </span>
                    {l.message && (
                      <span className="block max-w-[320px] truncate text-[12px] font-normal text-ink-soft">
                        {l.message}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-ink-soft">{l.company ?? "—"}</td>
                  <td className="px-4 py-3 text-ink-soft">
                    {new Date(l.created_at).toLocaleDateString(locale)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[12px] font-bold ${badge(l.status)}`}
                    >
                      {t(`st_${l.status}`)}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="flex gap-2">
                      {l.status === "new" && (
                        <button
                          onClick={() => setStatus(l.id, "contacted")}
                          className="rounded-lg bg-brand px-3 py-1.5 text-[12.5px] font-semibold text-white"
                        >
                          {t("markContacted")}
                        </button>
                      )}
                      {l.status !== "closed" && (
                        <button
                          onClick={() => setStatus(l.id, "closed")}
                          className="rounded-lg border border-line px-3 py-1.5 text-[12.5px] font-semibold text-ink-soft"
                        >
                          {t("markClosed")}
                        </button>
                      )}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
