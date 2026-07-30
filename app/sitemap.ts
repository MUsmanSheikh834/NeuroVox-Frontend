import type { MetadataRoute } from "next";
import { getPathname } from "@/i18n/navigation";
import { routing, type Pathnames } from "@/i18n/routing";
import { SITE_URL } from "@/lib/seo/site";

/**
 * Routes worth indexing.
 *
 * Derived from `routing.pathnames` rather than hand-listed, minus the ones a
 * crawler should never see: the authenticated area and the mid-flow auth steps.
 * Add a route to `i18n/routing.ts` and it appears here automatically.
 */
const EXCLUDED: readonly Pathnames[] = ["/dashboard", "/otp", "/reset"];

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = (Object.keys(routing.pathnames) as Pathnames[]).filter(
    (route) => !EXCLUDED.includes(route)
  );

  return routes.map((route) => ({
    url: new URL(getPathname({ locale: routing.defaultLocale, href: route }), SITE_URL).toString(),
    lastModified: new Date(),
    changeFrequency: route === "/" ? "weekly" : "monthly",
    priority: route === "/" ? 1 : 0.7,
    alternates: {
      languages: Object.fromEntries(
        routing.locales.map((locale) => [
          locale,
          new URL(getPathname({ locale, href: route }), SITE_URL).toString(),
        ])
      ),
    },
  }));
}
