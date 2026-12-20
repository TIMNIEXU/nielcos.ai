"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { HS_CATEGORIES, HS_PRODUCTS } from "@/lib/hsProducts";

type Labels = Record<string, string>;

export default function HsDirectory({ t, locale }: { t: Labels; locale: string }) {
  const [q, setQ] = useState("");
  const zh = locale.startsWith("zh");
  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return HS_PRODUCTS;
    return HS_PRODUCTS.filter(
      (p) =>
        p.nameEn.toLowerCase().includes(s) ||
        p.nameZh.includes(s) ||
        p.headings.some((h) => h.includes(s)) ||
        p.subheadings.some((h) => h.includes(s))
    );
  }, [q]);

  return (
    <div>
      <div className="mx-auto max-w-xl">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t.searchPh}
          className="h-12 w-full rounded-full border border-line bg-white px-5 text-[15px] text-ink shadow-sm focus:border-brand focus:outline-none"
        />
      </div>
      {filtered.length === 0 && <p className="mt-10 text-center text-ink-soft">{t.empty}</p>}
      {HS_CATEGORIES.map((cat) => {
        const items = filtered.filter((p) => p.cat === cat.id);
        if (!items.length) return null;
        return (
          <section key={cat.id} className="mt-14">
            <h2 className="text-2xl font-bold text-ink">
              {zh ? cat.zh : cat.en}{" "}
              <span className="text-sm font-semibold text-ink-soft">
                {items.length} {t.products}
              </span>
            </h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((p) => (
                <Link
                  key={p.slug}
                  href={`/${locale}/hs-code/${p.slug}`}
                  className="group rounded-2xl border border-line bg-white p-5 shadow-sm transition hover:shadow-md"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-bold text-ink group-hover:text-brand">
                      {zh ? p.nameZh : p.nameEn}
                    </h3>
                    {p.adcvd && (
                      <span className="shrink-0 rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-bold text-red-700">
                        {t.adcvdBadge}
                      </span>
                    )}
                  </div>
                  <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-ink-soft">
                    {zh ? p.noteZh : p.noteEn}
                  </p>
                  <p className="mt-3 text-[13px] font-semibold text-ink">
                    {t.heading} {p.headings.join(" / ")}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        );
      })}
      <p className="mt-14 text-center text-[13px] text-ink-soft">{t.disclaimer}</p>
    </div>
  );
}
