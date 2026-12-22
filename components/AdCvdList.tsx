"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Entry = {
  case_number: string;
  case_type: string;
  country: string;
  product_name: string;
  hts_references: string | null;
  status: string;
};

type Labels = {
  searchPh: string;
  originAll: string;
  typeAll: string;
  colProduct: string;
  colHts: string;
  colOrigin: string;
  colType: string;
  colStatus: string;
  empty: string;
  count: string;
  disclaimer: string;
  checkRate: string;
  loadMore: string;
  htsCodes: string;
  dataIncomplete: string;
  statsLine: string;
};

type Stats = {
  total: number;
  missingHts: number;
  missingScope: number;
  lastVerified: string | null;
};

const PAGE = 100;

export default function AdCvdList({ t, locale }: { t: Labels; locale: string }) {
  const [items, setItems] = useState<Entry[] | null>(null);
  const [total, setTotal] = useState(0);
  const [origins, setOrigins] = useState<string[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [q, setQ] = useState("");
  const [origin, setOrigin] = useState("");
  const [ctype, setCtype] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);
  const seq = useRef(0);

  const load = useCallback(
    async (offset: number, append: boolean) => {
      const my = ++seq.current;
      const params = new URLSearchParams({ limit: String(PAGE), offset: String(offset) });
      if (q.trim()) params.set("keyword", q.trim());
      if (origin) params.set("origin", origin);
      if (ctype) params.set("type", ctype);
      try {
        const r = await fetch(`/api/public/ad-cvd-cases?${params}`);
        const j = await r.json();
        if (seq.current !== my) return;
        setTotal(j.total ?? 0);
        if (j.origins?.length) setOrigins(j.origins);
        if (j.stats) setStats(j.stats);
        setItems((prev) => (append && prev ? [...prev, ...(j.matches ?? [])] : j.matches ?? []));
      } catch {
        if (seq.current === my && !append) setItems([]);
      }
    },
    [q, origin, ctype]
  );

  useEffect(() => {
    const h = setTimeout(() => load(0, false), q ? 350 : 0);
    return () => clearTimeout(h);
  }, [load, q]);

  if (items === null) {
    return (
      <div className="mx-auto mt-12 max-w-6xl space-y-4" aria-busy="true">
        {[0, 1, 2].map((i) => (
          <div key={i} className="dash-card animate-pulse p-6">
            <div className="h-4 w-2/3 rounded bg-line-soft" />
            <div className="mt-3 h-3 w-full rounded bg-line-soft" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="mx-auto mt-10 max-w-6xl">
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t.searchPh}
          className="flex-1 rounded-xl border border-line bg-white px-4 py-2.5 text-[14px] text-ink placeholder:text-faint focus:border-brand focus:outline-none"
        />
        <select
          value={origin}
          onChange={(e) => setOrigin(e.target.value)}
          className="rounded-xl border border-line bg-white px-4 py-2.5 text-[14px] text-ink focus:border-brand focus:outline-none"
        >
          <option value="">{t.originAll}</option>
          {origins.map((o) => (
            <option key={o} value={o}>{o}</option>
          ))}
        </select>
        <select
          value={ctype}
          onChange={(e) => setCtype(e.target.value)}
          className="rounded-xl border border-line bg-white px-4 py-2.5 text-[14px] text-ink focus:border-brand focus:outline-none"
        >
          <option value="">{t.typeAll}</option>
          <option value="AD">AD</option>
          <option value="CVD">CVD</option>
        </select>
      </div>

      {stats && (
        <p className="mt-4 text-[13px] font-medium text-ink-soft">
          {t.statsLine
            .replace("%TOTAL%", String(stats.total))
            .replace("%HTS%", String(stats.missingHts))
            .replace("%SCOPE%", String(stats.missingScope))
            .replace("%DATE%", stats.lastVerified ?? "—")}
        </p>
      )}
      {/* Zero results must never read as "no AD/CVD exists" — show the
          scope-review caveat instead of a bare "0 orders in effect". */}
      {total > 0 && (
        <p className="mt-4 text-[13px] font-medium text-ink-soft">
          {t.count.replace("%N%", String(total))}
        </p>
      )}

      {items.length === 0 ? (
        <p className="mx-auto max-w-2xl py-16 text-center text-[15px] leading-relaxed text-muted">
          {t.empty}
        </p>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-2xl border border-line bg-white shadow-card">
          <table className="w-full text-left text-[13.5px]">
            <thead>
              <tr className="border-b border-line bg-slate-50/80 text-[12px] uppercase tracking-wide text-ink-soft">
                <th className="px-5 py-3 font-semibold">{t.colProduct}</th>
                <th className="px-5 py-3 font-semibold">{t.colHts}</th>
                <th className="px-5 py-3 font-semibold">{t.colOrigin}</th>
                <th className="px-5 py-3 font-semibold">{t.colType}</th>
                <th className="px-5 py-3 font-semibold">{t.colStatus}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((i) => {
                const codes = i.hts_references
                  ? i.hts_references.split(",").map((s) => s.trim()).filter(Boolean)
                  : [];
                const open = expanded === i.case_number;
                return (
                  <tr key={i.case_number} className="border-b border-line-soft align-top last:border-0 hover:bg-slate-50/60">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-ink">{i.product_name}</p>
                      <p className="mt-0.5 font-mono text-[12px] font-bold text-brand">{i.case_number}</p>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-[12.5px] text-ink">
                      {codes.length === 0 ? (
                        /* Missing HTS in our census ≠ order does not apply:
                           scope text is dispositive, flag the data gap. */
                        <span className="rounded-full bg-amber-100 px-2.5 py-1 font-sans text-[12px] font-bold text-amber-800">
                          {t.dataIncomplete}
                        </span>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => setExpanded(open ? null : i.case_number)}
                            className="font-semibold text-brand hover:underline"
                          >
                            {codes.slice(0, 3).join(", ")}
                            {codes.length > 3 &&
                              ` … (${t.htsCodes.replace("%N%", String(codes.length))})`}
                          </button>
                          {open && (
                            <p className="mt-2 max-w-md leading-relaxed break-words text-ink-soft">
                              {codes.join(", ")}
                            </p>
                          )}
                        </>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-ink">{i.country}</td>
                    <td className="whitespace-nowrap px-5 py-3.5">
                      <span className="rounded-full bg-brand-tint px-2.5 py-1 text-[12px] font-bold text-brand">
                        {i.case_type}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-ink-soft">
                      {i.status.replace(/_/g, " ")}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {items.length < total && (
        <p className="mt-5 text-center">
          <button
            type="button"
            onClick={() => load(items.length, true)}
            className="rounded-full border border-line bg-white px-6 py-2.5 text-[14px] font-semibold text-ink shadow-card transition-all hover:border-brand"
          >
            {t.loadMore} ({items.length}/{total})
          </button>
        </p>
      )}

      <p className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-[13px] leading-relaxed text-amber-800">
        ⚠️ {t.disclaimer}
      </p>
      <p className="mt-4 text-center">
        <a href={`/${locale}/landed-cost`} className="font-semibold text-brand underline">
          {t.checkRate}
        </a>
      </p>
    </div>
  );
}
