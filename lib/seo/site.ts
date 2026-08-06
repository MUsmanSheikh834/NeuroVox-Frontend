import { env } from "@/lib/env";

/**
 * Canonical origin for this deployment.
 *
 * Everything SEO-related resolves against this: `metadataBase`, the hreflang
 * alternates, the sitemap, and robots.txt. Get it wrong and Open Graph images
 * 404 while search engines index the preview URL instead of production.
 *
 * Vercel exposes the production domain as `VERCEL_PROJECT_PRODUCTION_URL`, so
 * deployments work without configuration; set `NEXT_PUBLIC_SITE_URL` explicitly
 * anywhere else.
 */
function resolveSiteUrl(): string {
  const explicit = env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/$/, "");

  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercel) return `https://${vercel}`;

  return "http://localhost:3000";
}

export const SITE_URL = resolveSiteUrl();

export const siteUrl = (path = "/"): string =>
  new URL(path.startsWith("/") ? path : `/${path}`, SITE_URL).toString();
