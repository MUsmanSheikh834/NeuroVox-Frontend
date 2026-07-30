import { z } from "zod";

/**
 * Environment variables, validated once at import.
 *
 * ## Why this exists
 *
 * `process.env.WHATEVER` is typed `string | undefined` and silently returns
 * `undefined` for a typo. Without a check, a missing or misspelled variable
 * becomes a runtime failure in production — usually as something unhelpful like
 * "Failed to construct URL" on a page nobody visits until launch day.
 *
 * Parsing here turns that into a **build-time** error naming the variable, and
 * hands the rest of the app a fully typed object.
 *
 * ## Why every variable is NEXT_PUBLIC_
 *
 * This is a frontend app with no route handlers, so nothing here runs on a
 * server holding credentials — every value below is a URL or a public key, and
 * every one is safe to ship to the browser. If you add a server-only secret, put
 * it in a separate `serverSchema` below and parse it only when `typeof window ===
 * "undefined"` — a secret in a `NEXT_PUBLIC_` variable is inlined into the
 * JavaScript bundle and is therefore public, whatever it is named.
 */

/**
 * Optional groups follow a rule: either configure the whole feature or none of
 * it. Half a Firebase config is worse than none, because it fails deep inside
 * the SDK rather than at startup.
 */
const clientSchema = z
  .object({
    // ── Core ────────────────────────────────────────────────────────────────
    NEXT_PUBLIC_SITE_URL: z
      .string()
      .url({ message: "must be an absolute URL, e.g. https://example.com" })
      .optional(),
    NEXT_PUBLIC_API_BASE_URL: z.string().url().default("http://localhost:8000/api"),
    NEXT_PUBLIC_LOG_LEVEL: z
      .enum(["trace", "debug", "info", "warn", "error", "fatal", "silent"])
      .default("debug"),

    // ── Firebase push (optional) ────────────────────────────────────────────
    NEXT_PUBLIC_FIREBASE_API_KEY: z.string().optional(),
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: z.string().optional(),
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: z.string().optional(),
    NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: z.string().optional(),
    NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: z.string().optional(),
    NEXT_PUBLIC_FIREBASE_APP_ID: z.string().optional(),
    NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID: z.string().optional(),
    NEXT_PUBLIC_FIREBASE_VAPID_KEY: z.string().optional(),

    // ── Realtime (optional) ─────────────────────────────────────────────────
    NEXT_PUBLIC_SOCKET_MODE: z.enum(["socketio", "websocket"]).default("socketio"),
    NEXT_PUBLIC_SOCKET_URL: z.string().url().default("http://localhost:8000"),
    NEXT_PUBLIC_WS_URL: z.string().default("ws://localhost:8000"),
    NEXT_PUBLIC_SOCKET_TOKEN: z.string().optional(),
  })
  .superRefine((env, ctx) => {
    // Push needs a project *and* a VAPID key; with the key missing, tokens fail
    // to mint and the only symptom is notifications that never arrive.
    const hasFirebase = Boolean(env.NEXT_PUBLIC_FIREBASE_API_KEY);
    if (hasFirebase && !env.NEXT_PUBLIC_FIREBASE_PROJECT_ID) {
      ctx.addIssue({
        code: "custom",
        path: ["NEXT_PUBLIC_FIREBASE_PROJECT_ID"],
        message: "required when NEXT_PUBLIC_FIREBASE_API_KEY is set",
      });
    }
    if (hasFirebase && !env.NEXT_PUBLIC_FIREBASE_VAPID_KEY) {
      ctx.addIssue({
        code: "custom",
        path: ["NEXT_PUBLIC_FIREBASE_VAPID_KEY"],
        message: "required for push tokens when Firebase is configured",
      });
    }
  });

/**
 * Read explicitly rather than passing `process.env`.
 *
 * Next replaces `process.env.NEXT_PUBLIC_X` with a literal at build time only
 * when it sees the full static expression. Spreading `process.env` in client
 * code yields an empty object.
 */
const rawEnv = {
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  NEXT_PUBLIC_API_BASE_URL: process.env.NEXT_PUBLIC_API_BASE_URL,
  NEXT_PUBLIC_LOG_LEVEL: process.env.NEXT_PUBLIC_LOG_LEVEL,
  NEXT_PUBLIC_FIREBASE_API_KEY: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  NEXT_PUBLIC_FIREBASE_APP_ID: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
  NEXT_PUBLIC_FIREBASE_VAPID_KEY: process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY,
  NEXT_PUBLIC_SOCKET_MODE: process.env.NEXT_PUBLIC_SOCKET_MODE,
  NEXT_PUBLIC_SOCKET_URL: process.env.NEXT_PUBLIC_SOCKET_URL,
  NEXT_PUBLIC_WS_URL: process.env.NEXT_PUBLIC_WS_URL,
  NEXT_PUBLIC_SOCKET_TOKEN: process.env.NEXT_PUBLIC_SOCKET_TOKEN,
};

/** Drop empty strings so a blank line in `.env` behaves like an unset variable. */
const cleaned = Object.fromEntries(
  Object.entries(rawEnv).filter(([, value]) => value !== undefined && value !== "")
);

const parsed = clientSchema.safeParse(cleaned);

if (!parsed.success) {
  const detail = parsed.error.issues
    .map((issue) => `  ${issue.path.join(".") || "(root)"}: ${issue.message}`)
    .join("\n");

  throw new Error(
    `Invalid environment variables:\n${detail}\n\nCheck .env.local against .env.example.`
  );
}

export const env = parsed.data;

/** Feature flags derived from what is actually configured. */
export const features = {
  firebase: Boolean(env.NEXT_PUBLIC_FIREBASE_API_KEY && env.NEXT_PUBLIC_FIREBASE_PROJECT_ID),
  socket: Boolean(env.NEXT_PUBLIC_SOCKET_URL),
} as const;

export type Env = typeof env;
