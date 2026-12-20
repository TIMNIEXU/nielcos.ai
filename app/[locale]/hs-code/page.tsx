import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import Reveal from "@/components/Reveal";
import HsDirectory from "@/components/HsDirectory";
import { SectionHead } from "@/components/Section";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "hscode" });
  return { title: `${t("title")} | NIEL COS`, description: t("sub") };
}

export default async function HsCodePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "hscode" });
  const labels = {
    searchPh: t("searchPh"),
    products: t("products"),
    heading: t("heading"),
    adcvdBadge: t("adcvdBadge"),
    empty: t("empty"),
    disclaimer: t("disclaimer"),
  };
  return (
    <>
      <section className="relative overflow-hidden">
        <div className="dotgrid absolute inset-0 opacity-60" />
        <div className="absolute -top-32 left-1/2 h-80 w-[52rem] -translate-x-1/2 rounded-full bg-brand-tint blur-3xl" />
        <div className="relative mx-auto max-w-7xl px-5 pt-16 pb-4 text-center lg:px-8 lg:pt-24">
          <SectionHead eyebrow={t("eyebrow")} title={t("title")} sub={t("sub")} />
        </div>
      </section>
      <section className="mx-auto max-w-7xl px-5 pb-20 lg:px-8 lg:pb-24">
        <Reveal>
          <HsDirectory t={labels} locale={locale} />
        </Reveal>
      </section>
    </>
  );
}
