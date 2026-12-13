import { env } from "@/lib/env";

/**
 * Every path this app requests, in one place.
 *
 * ## Why this file exists
 *
 * This is a frontend starter: it owns no backend, and it has no route handlers.
 * Every request leaves the app, so the contract with your API is the thing most
 * likely to need editing on day one — a different prefix, `/sign-in` instead of
 * `/login`, a version segment.
 *
 * With the paths inlined at each call site that edit is a grep across the
 * codebase, and a missed one fails as a 404 at runtime. Declared here, it is one
 * file to read and one file to change. **This is the file to edit to point the
 * boilerplate at your backend** — nothing else needs to know a URL.
 *
 * ## Why the paths are relative
 *
 * `server-states/client.ts` joins these onto `NEXT_PUBLIC_API_BASE_URL` when it
 * builds a request, so the origin is configured once, per environment, rather
 * than baked into each constant.
 */

/**
 * Where requests go. Set `NEXT_PUBLIC_API_BASE_URL` in `.env.local`; it defaults
 * to `http://localhost:8000/api` for local development.
 *
 * Exported for the rare caller that needs the origin itself — building a link
 * for the user, say. Ordinary requests should go through `server-states/client.ts`
 * and never touch this.
 */
export const API_BASE_URL = env.NEXT_PUBLIC_API_BASE_URL;

export const endpoints = {
  auth: {
    login: "/auth/login",
    signup: "/auth/signup",
    forgotPassword: "/auth/forgot-password",
    verifyOtp: "/auth/verify-otp",
    resetPassword: "/auth/reset-password",
  },
  posts: {
    list: "/posts",
  },
  neurovox: {
    health: "/health",
    cases: "/cases",
    uploadCase: "/cases/upload",
    volumePack: (caseId: string) => `/cases/${encodeURIComponent(caseId)}/volume-pack`,
    runPipeline: (caseId: string) => `/cases/${encodeURIComponent(caseId)}/run-pipeline`,
    compressionLab: "/compression/lab",
    encodeDecode: "/compression/encode-decode",
    federatedMonitor: "/federated/monitor",
    molecularBridge: "/molecular/bridge",
    datasetsOverview: "/datasets/overview",
    exportBundle: "/datasets/export",
  },
} as const;
