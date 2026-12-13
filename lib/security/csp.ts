/**
 * Content Security Policy.
 *
 * ## Why `script-src` allows `'unsafe-inline'`
 *
 * The strong version of this policy is a per-request nonce plus
 * `'strict-dynamic'`. Next.js supports that by reading the nonce from the
 * `Content-Security-Policy` **request** header — but only when the header
 * arrives via `NextResponse.next({ request: { headers } })`.
 *
 * This app's middleware hands off to `next-intl`, which builds its own rewrite
 * response and does not forward those request headers. Verified empirically:
 * with a nonce policy in place, Next emitted 29 script tags and stamped the
 * nonce onto none of them — the policy would have blocked the entire bundle.
 *
 * So `'unsafe-inline'` is deliberate, not an oversight. The directives that do
 * the rest of the work — `frame-ancestors`, `object-src`, `base-uri`,
 * `form-action`, and the `connect-src`/`img-src` allowlists — are unaffected,
 * and still block clickjacking, base-tag hijacking, form exfiltration, and
 * beaconing to arbitrary hosts.
 *
 * To harden it: drop next-intl's middleware (or wait for it to forward request
 * headers), switch to `NextResponse.next({ request: { headers } })`, and
 * replace `'unsafe-inline'` with `'nonce-…' 'strict-dynamic'`. Re-run the
 * nonce check in the README before trusting it.
 */
import { env } from "@/lib/env";

export function buildContentSecurityPolicy(nonce: string, isDev: boolean): string {
  void nonce; // Reserved for the nonce migration described above.
  const apiOrigin = new URL(env.NEXT_PUBLIC_API_BASE_URL).origin;
  const isLocalHttp =
    apiOrigin.startsWith("http://localhost") || apiOrigin.startsWith("http://127.0.0.1");

  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],

    // Dev needs 'unsafe-eval' for React Refresh / HMR.
    //
    // Adding a third-party script? Add its origin here *and test it* —
    // runtime-injected scripts never appear in the initial HTML, so a missing
    // origin only surfaces when the feature is actually exercised.
    "script-src": ["'self'", "'unsafe-inline'", ...(isDev ? ["'unsafe-eval'"] : [])],

    // Next injects inline <style> for critical CSS and next/font.
    "style-src": ["'self'", "'unsafe-inline'"],

    "img-src": ["'self'", "blob:", "data:", "https:"],
    "font-src": ["'self'", "data:"],

    // Same-origin API plus Firebase (push). Drop the Firebase entries with the
    // rest of `lib/firebase/` if you are not using push notifications.
    "connect-src": [
      "'self'",
      apiOrigin,
      "https://*.googleapis.com",
      "https://*.firebaseio.com",
      "wss://*.firebaseio.com",
      ...(isDev ? ["ws:", "http://localhost:*"] : []),
    ],

    "frame-src": ["'self'"],
    "worker-src": ["'self'", "blob:"],

    // The directives that actually stop the common injection paths.
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };

  const policy = Object.entries(directives)
    .map(([directive, values]) => `${directive} ${values.join(" ")}`)
    .join("; ");

  return isDev || isLocalHttp ? policy : `${policy}; upgrade-insecure-requests`;
}

/**
 * Headers that never vary per request.
 *
 * HSTS is omitted in development because it would pin `localhost` to HTTPS in
 * the browser for a year.
 */
export function staticSecurityHeaders(isDev: boolean): Record<string, string> {
  return {
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "X-DNS-Prefetch-Control": "on",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), browsing-topics=()",
    // Isolates this window's browsing context group from any window it opens.
    // If you add an OAuth provider that talks back to its opener via a popup,
    // relax this to `same-origin-allow-popups`.
    "Cross-Origin-Opener-Policy": "same-origin",
    ...(isDev
      ? {}
      : { "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload" }),
  };
}
