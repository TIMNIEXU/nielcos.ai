import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/routing";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import DemoLeads from "./DemoLeads";

/* Operator-only customer list. Data comes from admin_customer_list()
   (supabase/customers_admin_v1.sql), gated server-side by
   can_triage_insurance() — non-operators get zero rows. */

type Row = {
  company_id: string;
  company_name: string;
  registered_at: string;
  member_count: number;
  owner_name: string | null;
  owner_email: string | null;
  org_type: string | null;
  quote_count: number;
  open_quote_count: number;
  last_activity: string;
};

export default async function CustomersPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("customersApp");
  const ta = await getTranslations("app");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect({ href: "/login", locale });

  const { data, error } = await supabase.rpc("admin_customer_list");
  const rows = (error ? [] : (data ?? [])) as Row[];
  const demoKeys = ["demoTitle","demoSub","demoEmpty","thContact","thCompany","thSubmitted","thStatus","thActions","st_new","st_contacted","st_closed","markContacted","markClosed"];
  const demoDict: Record<string, string> = {};
  for (const k of demoKeys) demoDict[k] = t(k);
  const fmt = (s: string) => new Date(s).toLocaleDateString(locale);

  return (
    <div className="mx-auto max-w-6xl px-5 py-8">
      <Link href={`/${locale}/app`} className="text-[13px] font-semibold text-brand">
        ← {ta("back")}
      </Link>
      <h1 className="mt-2 text-[24px] font-bold text-ink">{t("title")}</h1>
      <p className="mt-1 text-[14px] text-muted">{t("sub")}</p>

      {rows.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-line bg-white p-5 text-[13.5px] text-ink-soft">
          {t("empty")}
        </p>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="w-full text-left text-[13.5px]">
            <thead>
              <tr className="border-b border-line text-[12px] uppercase tracking-wide text-ink-soft">
                <th className="px-4 py-3">{t("thCompany")}</th>
                <th className="px-4 py-3">{t("thContact")}</th>
                <th className="px-4 py-3">{t("thOrg")}</th>
                <th className="px-4 py-3">{t("thRegistered")}</th>
                <th className="px-4 py-3">{t("thMembers")}</th>
                <th className="px-4 py-3">{t("thQuotes")}</th>
                <th className="px-4 py-3">{t("thOpen")}</th>
                <th className="px-4 py-3">{t("thActivity")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.company_id} className="border-b border-line last:border-0">
                  <td className="px-4 py-3 font-bold text-ink">{r.company_name}</td>
                  <td className="px-4 py-3 text-ink-soft">
                    {r.owner_name ?? "—"}
                    {r.owner_email && (
                      <span className="block text-[12px] text-faint">{r.owner_email}</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-ink-soft">{r.org_type ?? "—"}</td>
                  <td className="px-4 py-3 text-ink-soft">{fmt(r.registered_at)}</td>
                  <td className="px-4 py-3 text-ink-soft">{r.member_count}</td>
                  <td className="px-4 py-3 text-ink-soft">{r.quote_count}</td>
                  <td className="px-4 py-3">
                    {r.open_quote_count > 0 ? (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[12px] font-bold text-amber-800">
                        {r.open_quote_count}
                      </span>
                    ) : (
                      <span className="text-ink-soft">0</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-ink-soft">{fmt(r.last_activity)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <DemoLeads messages={demoDict} locale={locale} />
    </div>
  );
}
