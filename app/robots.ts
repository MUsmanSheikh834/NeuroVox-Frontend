import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Signed-in and mid-flow routes. These are already `noindex` via page
      // metadata; disallowing them here also saves the crawl budget.
      disallow: ["/*/dashboard", "/*/otp", "/*/reset"],
    },
    sitemap: new URL("/sitemap.xml", SITE_URL).toString(),
    host: SITE_URL,
  };
}
