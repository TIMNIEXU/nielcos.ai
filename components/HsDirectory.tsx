"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { HS_CATEGORIES, HS_PRODUCTS } from "@/lib/hsProducts";
import { HtsAcDropdown, useHtsAutocomplete } from "./HtsAutocomplete";

type Labels = Record<string, string>;

type ScheduleLine = {
  hts_no: string;
  description: string;
  general_rate: number | null;
  rate_text: string | null;
  revision: string | null;
};
type CodeResult = {
  valid: boolean;
  exact: ScheduleLine | null;
  statisticalSuffix: string | null;
  lines: ScheduleLine[];
  total: number;
  capped: boolean;
  revision: string | null;
};

/* Code-search labels live here (en/zh; other locales fall back to en,
   same pattern as hscode messages) to avoid touching shared message files. */
const L = {
  en: {
    schedule: "Official HTS schedule",
    searching: "Searching the official schedule…",
    invalid:
      "Not a valid HTS code in the current schedule. Check the digits, or search by product name instead.",
    validNoGuide:
      "Valid HTS code — we don't have a product guide for it yet. Official schedule line:",
    validGuide: "Official schedule line:",
    suffix: "Statistical suffix",
    suffixNote: "(schedule line shown at 8 digits)",
    mfn: "MFN (general) rate",
    lines: "schedule lines match",
    capped: "showing first 50 — add more digits to narrow down",
    dutyCta: "Duty & landed cost",
    adcvdCta: "AD/CVD check",
    guides: "Product guides",
  },
  zh: {
    schedule: "官方 HTS 税则",
    searching: "正在查官方税则…",
    invalid: "当前税则中没有这个税号。请核对数字，或改用产品名称搜索。",
    validNoGuide: "税号有效——暂无对应产品指南。官方税则行：",
    validGuide: "官方税则行：",
    suffix: "统计后缀",
    suffixNote: "（税则行显示到 8 位）",
    mfn: "MFN（普通）税率",
    lines: "条税则行匹配",
    capped: "仅显示前 50 条——多输几位可缩小范围",
    dutyCta: "关税与到岸成本",
    adcvdCta: "AD/CVD 筛查",
    guides: "产品指南",
  },
};

export default function HsDirectory({ t, locale }: { t: Labels; locale: string }) {
  const [q, setQ] = useState("");
  const [code, setCode] = useState<CodeResult | null>(null);
  const [codeLoading, setCodeLoading] = useState(false);
  const zh = locale.startsWith("zh");
  const l = zh ? L.zh : L.en;
  /* HTS autocomplete: selecting a 10-digit code fills the search box,
     which triggers the official-schedule lookup below. */
  const ac = useHtsAutocomplete((item) => setQ(item.hts_no));

  const digits = q.replace(/[^0-9]/g, "");
  const isCodeQuery = /^[\d.\s]+$/.test(q.trim()) && digits.length >= 2;

  useEffect(() => {
    if (!isCodeQuery) {
      setCode(null);
      setCodeLoading(false);
      return;
    }
    setCodeLoading(true);
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/public/hts-search?code=${encodeURIComponent(q.trim())}`, {
        signal: ctrl.signal,
      })
        .then((r) => r.json())
        .then((d) => {
          setCode(d);
          setCodeLoading(false);
        })
        .catch(() => {
          if (!ctrl.signal.aborted) setCodeLoading(false);
        });
    }, 350);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [q, isCodeQuery]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return HS_PRODUCTS;
    const d = s.replace(/[^0-9]/g, "");
    return HS_PRODUCTS.filter(
      (p) =>
        p.nameEn.toLowerCase().includes(s) ||
        p.nameZh.includes(s) ||
        p.headings.some((h) => h.includes(s)) ||
        p.subheadings.some((h) => h.includes(s)) ||
        (d.length >= 2 &&
          [...p.headings, ...p.subheadings].some((h) =>
            h.replace(/[^0-9]/g, "").startsWith(d.slice(0, 4))
          ))
    );
  }, [q]);

  const rateOf = (line: ScheduleLine) =>
    line.rate_text ??
    (line.general_rate != null ? `${line.general_rate}%` : "—");

  return (
    <div>
      <div
        className="relative mx-auto max-w-xl"
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) ac.close();
        }}
      >
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            ac.onValueChange(e.target.value);
          }}
          onKeyDown={(e) => ac.onKeyDown(e)}
          placeholder={t.searchPh}
          role="combobox"
          aria-expanded={ac.open}
          aria-controls="hs-hts-autocomplete"
          autoComplete="off"
          className="h-12 w-full rounded-full border border-line bg-white px-5 text-[15px] text-ink shadow-sm focus:border-brand focus:outline-none"
        />
        <HtsAcDropdown
          ac={ac}
          id="hs-hts-autocomplete"
          labels={{ note10: t.acNote10, note8: t.acNote8, more: t.acMore, ch99: t.acCh99 }}
        />
      </div>

      {isCodeQuery && (
        <section className="mx-auto mt-10 max-w-3xl rounded-2xl border border-line bg-white p-6 shadow-sm">
          <h2 className="text-sm font-bold uppercase tracking-[0.18em] text-brand">
            {l.schedule}
            {code?.revision ? (
              <span className="ml-2 font-semibold normal-case tracking-normal text-ink-soft">
                {code.revision}
              </span>
            ) : null}
          </h2>
          {codeLoading && <p className="mt-4 text-ink-soft">{l.searching}</p>}
          {!codeLoading && code && !code.valid && (
            <p className="mt-4 text-[15px] leading-relaxed text-red-700">{l.invalid}</p>
          )}
          {!codeLoading && code?.valid && code.exact && (
            <div className="mt-4">
              <p className="text-[15px] text-ink-soft">
                {filtered.length ? l.validGuide : l.validNoGuide}
              </p>
              <p className="mt-2 font-mono text-xl font-bold text-ink">
                {code.exact.hts_no}
                {code.statisticalSuffix ? `.${code.statisticalSuffix}` : ""}
              </p>
              {code.statisticalSuffix && (
                <p className="text-[13px] text-ink-soft">
                  {l.suffix} {code.statisticalSuffix} {l.suffixNote}
                </p>
              )}
              <p className="mt-2 text-[15px] leading-relaxed text-ink">
                {code.exact.description}
              </p>
              <p className="mt-2 text-[15px] text-ink-soft">
                {l.mfn}: <strong className="text-ink">{rateOf(code.exact)}</strong>
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link
                  href={`/${locale}/landed-cost?q=${encodeURIComponent(code.exact.hts_no)}`}
                  className="rounded-full bg-brand px-5 py-2.5 text-sm font-bold text-white hover:opacity-90"
                >
                  {l.dutyCta} →
                </Link>
                <Link
                  href={`/${locale}/ad-cvd-checker?hts=${encodeURIComponent(code.exact.hts_no)}`}
                  className="rounded-full border border-line px-5 py-2.5 text-sm font-bold text-ink hover:text-brand"
                >
                  {l.adcvdCta} →
                </Link>
              </div>
            </div>
          )}
          {!codeLoading && code?.valid && !code.exact && (
            <div className="mt-4">
              <p className="text-[15px] text-ink-soft">
                {code.total} {l.lines}
                {code.capped ? ` · ${l.capped}` : ""}
              </p>
              <ul className="mt-3 divide-y divide-line">
                {code.lines.map((line) => (
                  <li key={line.hts_no} className="py-2.5">
                    <Link
                      href={`/${locale}/landed-cost?q=${encodeURIComponent(line.hts_no)}`}
                      className="font-mono text-[15px] font-semibold text-ink hover:text-brand"
                    >
                      {line.hts_no}
                    </Link>
                    <span className="ml-3 text-sm text-ink-soft">{line.description}</span>
                    <span className="ml-3 text-sm font-semibold text-ink">
                      {rateOf(line)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {filtered.length === 0 && !isCodeQuery && (
        <p className="mt-10 text-center text-ink-soft">{t.empty}</p>
      )}
      {isCodeQuery && filtered.length > 0 && (
        <h2 className="mx-auto mt-12 max-w-3xl text-sm font-bold uppercase tracking-[0.18em] text-brand">
          {l.guides}
        </h2>
      )}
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
