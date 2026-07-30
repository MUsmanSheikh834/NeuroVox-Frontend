import { NextResponse, NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";
import { buildContentSecurityPolicy, staticSecurityHeaders } from "./lib/security/csp";
import { hasValidSession } from "./lib/auth/session";

const intlMiddleware = createMiddleware(routing);

/**
 * Routes that require a session. Anything matching is redirected to /login
 * when no auth cookie is present.
 */
const PROTECTED_ROUTES = ["/dashboard"];

/** Auth routes. An already-signed-in visitor is bounced to the dashboard. */
const AUTH_ROUTES = ["/login", "/signup", "/forgot"];

/**
 * Routes that are only reachable part-way through a multi-step auth flow.
 * The `auth_flow` cookie records which step the user is on.
 */
const FLOW_ROUTES: Record<string, string> = {
  "/otp": "awaiting-otp",
  "/reset": "reset-password",
};

const LOCALE_PATTERN = new RegExp(`^/(${routing.locales.join("|")})(?=/|$)`);

/** Split "/en/dashboard" into its locale and the locale-less pathname. */
function parsePathname(pathname: string): { locale: string; route: string } {
  const match = pathname.match(LOCALE_PATTERN);
  const locale = match?.[1];
  if (!match || !locale) return { locale: routing.defaultLocale, route: pathname };
  return { locale, route: pathname.slice(match[0].length) || "/" };
}

function matches(route: string, patterns: string[]): boolean {
  return patterns.some((pattern) => route === pattern || route.startsWith(`${pattern}/`));
}

function readAuthFlowStep(request: NextRequest): string | null {
  const raw = request.cookies.get("auth_flow")?.value;
  if (!raw) return null;
  try {
    return (JSON.parse(raw) as { step?: string }).step ?? null;
  } catch {
    return null;
  }
}

/**
 * Next.js 16 middleware (named `proxy.ts`).
 *
 * Order matters: auth redirects first (cheapest, and a redirect needs no CSP),
 * then security headers, then next-intl for the locale prefix.
 */
export default async function proxy(request: NextRequest) {
  const { locale, route } = parsePathname(request.nextUrl.pathname);

  // `hasValidSession` is the one place session validity is decided — see the
  // note there about verifying a real JWT before going to production.
  const isAuthenticated = await hasValidSession(request);

  const redirectTo = (target: string) =>
    NextResponse.redirect(new URL(`/${locale}${target}`, request.url));

  if (matches(route, PROTECTED_ROUTES) && !isAuthenticated) {
    return redirectTo("/login");
  }

  if (matches(route, AUTH_ROUTES) && isAuthenticated) {
    return redirectTo("/dashboard");
  }

  const requiredStep = FLOW_ROUTES[route];
  if (requiredStep && readAuthFlowStep(request) !== requiredStep) {
    return redirectTo("/login");
  }

  const isDev = process.env.NODE_ENV === "development";
  const nonce = crypto.randomUUID().replace(/-/g, "");
  const csp = buildContentSecurityPolicy(nonce, isDev);

  // Next.js reads the nonce back out of this *request* header and applies it to
  // the inline scripts it emits. next-intl forwards request headers onto its
  // rewrite, so the nonce survives the handoff below.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("content-security-policy", csp);

  const response = intlMiddleware(new NextRequest(request, { headers: requestHeaders }));

  response.headers.set("content-security-policy", csp);
  for (const [header, value] of Object.entries(staticSecurityHeaders(isDev))) {
    response.headers.set(header, value);
  }

  return response;
}

export const config = {
  // Skip Next internals, `/api/*`, and anything with a file extension.
  //
  // This app ships no route handlers — requests go to the backend named in
  // `server-states/endpoints.ts` — so the `api` exclusion matches nothing today.
  // It stays because without it, the first Route Handler anyone adds gets
  // locale-redirected to `/en/api/...` instead of running. Keeping it costs
  // nothing and removes a trap.
  matcher: ["/((?!_next|api|.*\\..*).*)"],
};
