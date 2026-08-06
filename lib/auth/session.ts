import type { NextRequest } from "next/server";

/**
 * Whether a request carries a usable session.
 *
 * ## Read this before going to production
 *
 * This checks that the cookie is **present and well-formed**. It does not
 * verify a signature, because the starter's tokens come from a mock and there
 * is no key to verify against. Anyone can set `auth_token` in devtools and
 * reach the dashboard shell.
 *
 * That is acceptable only because there is no real data behind it. The moment a
 * real backend exists, this function is the single place to fix, and the fix is
 * to verify the JWT:
 *
 * ```ts
 * import { jwtVerify } from "jose";
 *
 * const secret = new TextEncoder().encode(process.env.AUTH_SECRET);
 *
 * export async function hasValidSession(request: NextRequest) {
 *   const token = request.cookies.get(SESSION_COOKIE)?.value;
 *   if (!token) return false;
 *   try {
 *     await jwtVerify(token, secret);   // checks signature *and* `exp`
 *     return true;
 *   } catch {
 *     return false;
 *   }
 * }
 * ```
 *
 * `jose` works on the Edge runtime, which `jsonwebtoken` does not — that is why
 * it is the one to reach for here. `proxy.ts` already awaits this call, so
 * swapping in the async version above needs no other change.
 *
 * The deeper fix is for the server to set an `httpOnly` session cookie so the
 * token is never readable by JavaScript at all; see the Authentication section
 * of the README.
 */
export const SESSION_COOKIE = "auth_token";

export async function hasValidSession(request: NextRequest): Promise<boolean> {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return false;

  // Reject blank or whitespace-only cookies, which are otherwise "present".
  return token.trim().length > 0;
}
