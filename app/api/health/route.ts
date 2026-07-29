import { NextResponse } from "next/server";

/**
 * Liveness probe, and the Route Handler example.
 *
 * `dynamic = "force-dynamic"` because a health check that is cached is not a
 * health check — Next would otherwise happily prerender this at build time and
 * serve a fixed timestamp forever.
 *
 * Note the middleware matcher in `proxy.ts` excludes `/api`, so this is not
 * locale-prefixed and carries no CSP.
 */
export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json({
    status: "ok",
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
}
