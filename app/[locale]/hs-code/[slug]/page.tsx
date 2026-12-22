import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { HS_CATEGORIES, HS_PRODUCTS } from "@/lib/hsProducts";

export function generateStaticParams() {
  return routing.locales.flatMap((locale) =>
    HS_PRODUCTS.map((p) => ({ locale, slug: p.slug }))
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const p = HS_PRODUCTS.find((x) => x.slug === slug);
  if (!p) return {};
  const zh = locale.startsWith("zh");
  const name = zh ? p.nameZh : p.nameEn;
  return {
    title: `${name} — HTS Code, Duty & AD/CVD Screening | NIEL COS`,
    description: zh ? p.noteZh : p.noteEn,
  };
}

export default async function HsProductPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const p = HS_PRODUCTS.find((x) => x.slug === slug);
  if (!p) notFound();
  const t = await getTranslations({ locale, namespace: "hscode" });
  const zh = locale.startsWith("zh");
  const cat = HS_CATEGORIES.find((c) => c.id === p.cat);
  const related = HS_PRODUCTS.filter((x) => x.cat === p.cat && x.slug !== p.slug).slice(0, 6);
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

  return (
    <section className="mx-auto max-w-5xl px-5 py-14 lg:px-8 lg:py-20">
      <Link href={`/${locale}/hs-code`} className="text-sm font-semibold text-brand">
        ← {t("allProducts")}
      </Link>
      <p className="mt-8 text-[12px] font-bold uppercase tracking-[0.22em] text-brand">
        {cat ? (zh ? cat.zh : cat.en) : ""}
      </p>
      <h1 className="mt-2 text-4xl font-bold text-ink lg:text-5xl">
        {zh ? p.nameZh : p.nameEn}
      </h1>
      <p className="mt-3 text-ink-soft">
        {t("headings")}: <strong className="text-ink">{p.headings.join(" / ")}</strong>
      </p>
      <p className="mt-5 max-w-3xl text-[17px] leading-relaxed text-ink-soft">
        {zh ? p.noteZh : p.noteEn}
      </p>

      {p.adcvd && (
        <div className="mt-8 rounded-2xl border border-red-200 bg-red-50 p-5 text-[15px] leading-relaxed text-red-800">
          <strong>{t("adcvdBadge")}:</strong> {t("adcvdWarn")}
        </div>
      )}

      <div className="mt-10 grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-line bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-ink">{t("decides")}</h2>
          <ul className="mt-4 divide-y divide-line">
            {(zh ? p.factorsZh : p.factorsEn).map((f) => (
              <li key={f} className="py-2.5 text-[15px] text-ink-soft">{cap(f)}</li>
            ))}
          </ul>
        </div>
        <div className="rounded-2xl border border-line bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-ink">{t("subheadings")}</h2>
          <ul className="mt-4 divide-y divide-line">
            {p.subheadings.map((s) => (
              <li key={s} className="py-2.5 font-mono text-[15px] font-semibold text-ink">{s}</li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mt-10 rounded-3xl bg-[#0c1a33] p-8 text-center text-white">
        <h2 className="text-2xl font-bold">{t("ctaTitle")}</h2>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href={`/${locale}/ad-cvd-checker?product=${encodeURIComponent(p.nameEn)}&hts=${encodeURIComponent(p.subheadings[0] ?? p.headings[0] ?? "")}`} className="rounded-full bg-white px-6 py-3 text-sm font-bold text-[#0c1a33] hover:opacity-90">
            {t("ctaAdcvd")} →
          </Link>
          <Link href={`/${locale}/landed-cost?q=${encodeURIComponent(p.subheadings[0] ?? p.headings[0] ?? "")}&product=${encodeURIComponent(p.nameEn)}`} className="rounded-full bg-white px-6 py-3 text-sm font-bold text-[#0c1a33] hover:opacity-90">
            {t("ctaDuty")} →
          </Link>
          <Link href={`/${locale}/import?q=${encodeURIComponent(`${p.nameEn} (HTS ${p.subheadings[0] ?? p.headings[0] ?? ""})`)}`} className="rounded-full bg-white px-6 py-3 text-sm font-bold text-[#0c1a33] hover:opacity-90">
            {t("ctaImport")} →
          </Link>
          <Link href={`/${locale}/contact?source=hs-lookup&type=quote&service=customs&hts=${encodeURIComponent(p.subheadings[0] ?? p.headings[0] ?? "")}&product=${encodeURIComponent(p.nameEn)}`} className="rounded-full border border-white/40 px-6 py-3 text-sm font-bold text-white hover:bg-white/10">
            {t("ctaReview")} →
          </Link>
        </div>
      </div>

      {related.length > 0 && (
        <div className="mt-12">
          <h2 className="text-lg font-bold text-ink">{t("related")}</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            {related.map((r) => (
              <Link
                key={r.slug}
                href={`/${locale}/hs-code/${r.slug}`}
                className="rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold text-ink-soft hover:text-brand"
              >
                {zh ? r.nameZh : r.nameEn}
              </Link>
            ))}
          </div>
        </div>
      )}
      <p className="mt-12 text-[13px] text-ink-soft">{t("disclaimer")}</p>
    </section>
  );
}
