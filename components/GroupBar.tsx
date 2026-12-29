import { getLocale, getTranslations } from "next-intl/server";
/**
 * NIEL GROUP global bar — identical line on every group site
 * (NIEL GROUP DIGITAL ARCHITECTURE v1.0, section 3).
 * Right side is the unified MY NIEL entry (Tim 2026-12-28):
 * free sign up | member login | my business | order now, into the
 * workbench routes on this site with the source preserved.
 */
export default async function GroupBar() {
  const locale = await getLocale();
  const t = await getTranslations("nav");
  const src = "source=nielcos.ai";
  const links = [
    { href: `/${locale}/signup?${src}`, label: t("register") },
    { href: `/${locale}/login?${src}`, label: t("memberLogin") },
    { href: `/${locale}/app?${src}`, label: t("myBusiness") },
    { href: `/${locale}/quote?${src}`, label: t("orderNow"), accent: true },
  ];
  return (
    <div className="border-b border-white/10 bg-[#0c1a33] text-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-1.5 lg:px-8">
        <a
          href="https://www.nielgroup.com?utm_source=www-nielcos.ai&utm_medium=group_nav"
          className="text-[11px] font-bold tracking-[0.22em] text-[#8fb4ff] uppercase transition-colors hover:text-white"
        >
          NIEL Group
        </a>
        <p className="hidden truncate text-[11px] font-medium tracking-wide text-white/60 lg:block">
          Supply Chain&nbsp;&middot;&nbsp;Customs&nbsp;&middot;&nbsp;Logistics&nbsp;&middot;&nbsp;Insurance&nbsp;&middot;&nbsp;Technology
        </p>
        <nav aria-label="MY NIEL" className="ml-auto flex items-center">
          {links.map((l, i) => (
            <span key={l.href} className="flex items-center">
              {i > 0 && <span className="mx-2 text-white/30" aria-hidden="true">|</span>}
              <a
                href={l.href}
                className={
                  l.accent
                    ? "text-[12px] font-bold text-[#8fb4ff] transition-colors hover:text-white"
                    : "text-[12px] font-semibold text-white/80 transition-colors hover:text-white"
                }
              >
                {l.label}
              </a>
            </span>
          ))}
        </nav>
      </div>
    </div>
  );
}
