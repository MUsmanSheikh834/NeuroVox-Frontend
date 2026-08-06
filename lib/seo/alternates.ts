import type { Metadata } from "next";
import { getPathname } from "@/i18n/navigation";
import { routing, type Locale, type Pathnames } from "@/i18n/routing";
import { SITE_URL } from "./site";

/**
 * `canonical` + `hreflang` for one route.
 *
 * A multi-locale site without hreflang leaves search engines to guess which of
 * `/en/login`, `/ur/login` and `/ar/login` is the right result for a given
 * user — and they usually guess that the three are duplicates of each other.
 * This is the single most important SEO signal the app emits.
 *
 * The URLs are derived from `routing.pathnames`, so localising a path (see
 * `i18n/routing.ts`) updates the alternates automatically rather than leaving
 * hand-written links pointing at routes that no longer exist.
 */
export function alternatesFor(href: Pathnames, locale: Locale): Metadata["alternates"] {
  const languages = Object.fromEntries(
    routing.locales.map((candidate) => [
      candidate,
      new URL(getPathname({ locale: candidate, href }), SITE_URL).toString(),
    ])
  );

  return {
    canonical: new URL(getPathname({ locale, href }), SITE_URL).toString(),
    languages: {
      ...languages,
      // Tells a crawler what to serve when no locale matches the user.
      "x-default": new URL(
        getPathname({ locale: routing.defaultLocale, href }),
        SITE_URL
      ).toString(),
    },
  };
}
