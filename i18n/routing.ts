import { defineRouting } from "next-intl/routing";

/**
 * Locale + route configuration.
 *
 * `pathnames` lists every route in the app, which is what makes the `Link`
 * and `redirect` helpers in `i18n/navigation.ts` type-safe — a typo in an
 * href becomes a compile error. Add an entry whenever you add a route.
 */
export const routing = defineRouting({
  locales: ["en", "ur", "ar"] as const,
  defaultLocale: "en",
  pathnames: {
    "/": "/",

    // NeuroVox 6-screen radiology workstation routes
    "/workspace": "/workspace",
    "/compression": "/compression",
    "/federated": "/federated",
    "/molecular": "/molecular",
    "/datasets": "/datasets",

    // (dashboard) group
    "/dashboard": "/dashboard",

    // (auth) group
    "/login": "/login",
    "/signup": "/signup",
    "/forgot": "/forgot",
    "/otp": "/otp",
    "/reset": "/reset",
  },
} as const);

export type Pathnames = keyof typeof routing.pathnames;
export type Locale = (typeof routing.locales)[number];

/** Locales that render right-to-left. Used by the root layout for `dir`/fonts. */
export const RTL_LOCALES: readonly Locale[] = ["ar", "ur"];

export const isRtlLocale = (locale: string): boolean => RTL_LOCALES.includes(locale as Locale);
