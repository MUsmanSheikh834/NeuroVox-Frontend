"use client";

import { useTranslations } from "next-intl";

/** The id every layout puts on its `<main>`. */
export const MAIN_CONTENT_ID = "main-content";

/**
 * Skip link — WCAG 2.2 §2.4.1 (Bypass Blocks).
 *
 * Must be the first focusable element on the page, so it renders as the first
 * child of `<body>`. It is visually hidden until focused, which is what lets a
 * keyboard user jump past the header and sidebar on every route.
 *
 * `start-4` rather than `left-4` so it lands correctly in RTL locales.
 */
export function SkipLink() {
  const t = useTranslations("layout.a11y");

  return (
    <a
      href={`#${MAIN_CONTENT_ID}`}
      className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-9999 focus:rounded-md focus:bg-background focus:px-4 focus:py-2 focus:font-medium focus:text-foreground focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-ring"
    >
      {t("skipToContent")}
    </a>
  );
}

export default SkipLink;
