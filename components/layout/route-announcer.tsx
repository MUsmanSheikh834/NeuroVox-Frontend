"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "@/i18n/navigation";
import { MAIN_CONTENT_ID } from "./skip-link";

/**
 * Moves focus to `<main>` after a client-side navigation.
 *
 * On a full page load the browser resets focus to the top of the document. A
 * client-side route change does not: React swaps the DOM, and focus stays on
 * whatever link was clicked — which may no longer exist. A keyboard user then
 * tabs from a stale position, and a screen reader announces nothing at all,
 * because as far as it is concerned the page never changed.
 *
 * Focusing `<main>` fixes both: the new content is announced, and Tab continues
 * from the start of it. Every layout already marks its `<main>` with
 * `tabIndex={-1}`, which makes it focusable programmatically without adding it
 * to the tab order.
 *
 * Deliberately skips the first render — the initial load already behaves.
 */
export function RouteAnnouncer() {
  const pathname = usePathname();
  const isFirstRender = useRef(true);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    const main = document.getElementById(MAIN_CONTENT_ID);
    if (!main) return;

    main.focus({ preventScroll: true });
    // Focusing does not scroll when `preventScroll` is set, so restore the
    // browser's normal "top of the new page" behaviour explicitly.
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);

  return null;
}

export default RouteAnnouncer;
