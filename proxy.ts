import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { routing } from "./i18n/routing";

// Next.js 16 renamed the middleware convention to "proxy".
// next-intl's createMiddleware returns a (request) => response function,
// which is exactly what the proxy convention executes.
const intlMiddleware = createMiddleware(routing);

export default function proxy(request: NextRequest) {
  // app.nielgroup.com is the unified customer workspace entrance:
  // its root (and bare locale roots) go straight to the workspace,
  // which itself redirects signed-out visitors to login.
  const host = request.headers.get("host")?.split(":")[0];
  if (host === "app.nielgroup.com") {
    const { pathname } = request.nextUrl;
    const locale = routing.locales.find(
      (l) => pathname === `/${l}` || pathname === `/${l}/`,
    );
    if (pathname === "/" || locale) {
      const url = request.nextUrl.clone();
      url.pathname = `/${locale ?? routing.defaultLocale}/app`;
      return NextResponse.redirect(url);
    }
  }
  return intlMiddleware(request);
}

export const config = {
  // Public share links (/share/...) stay locale-free; everything else goes
  // through next-intl's locale prefixing.
  matcher: "/((?!api|trpc|_next|_vercel|share|.*\\..*).*)",
};
