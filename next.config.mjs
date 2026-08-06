import createNextIntlPlugin from "next-intl/plugin";
import createBundleAnalyzer from "@next/bundle-analyzer";

// Validates the environment as a side effect of importing. Done here so a bad
// or missing variable fails `next build` with a message naming the variable,
// rather than surfacing as a runtime error on a page in production.
import "./lib/env.ts";

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

// `npm run analyze` opens a treemap of what is actually in each bundle. Reach
// for it before optimising — a guess about bundle size is usually wrong.
const withBundleAnalyzer = createBundleAnalyzer({ enabled: process.env.ANALYZE === "true" });

/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: false,
  },
  images: {
    unoptimized: false,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "avatars.githubusercontent.com",
        port: "",
        pathname: "/**",
      },
    ],
  },
  // Security headers (including the CSP) are set per-request in `proxy.ts`, so
  // there is only one place to look. Nothing is configured here.
};

export default withBundleAnalyzer(withNextIntl(nextConfig));
