import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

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
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
        port: "",
        pathname: "/**",
      },
    ],
  },
  // Security headers (including the nonce-based CSP) are set per-request in
  // `proxy.ts`, because the nonce has to change on every response. Nothing is
  // configured here so there is only one place to look.
  //
  // Note: Cross-Origin-Embedder-Policy is deliberately NOT set. `credentialless`
  // breaks the Google Identity Services iframe, and COOP alone is what the OAuth
  // popup handshake actually needs.
};

export default withNextIntl(nextConfig);
