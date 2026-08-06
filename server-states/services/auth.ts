import { z } from "zod";
import { api } from "../client";
import { endpoints } from "../endpoints";
import { authResponseSchema, type AuthResponse } from "../types";
import { loginSchema, signupSchema } from "@/lib/schemas/auth";

/**
 * The auth data layer.
 *
 * Five functions, one per step of the journey, each a thin typed wrapper over
 * `api.post`. The forms and the mutation hooks above them depend on these
 * signatures and nothing else, so a backend that names things differently is a
 * change to `endpoints.ts` — not to any component.
 *
 * ## Why requests are validated too
 *
 * The payload is parsed with the *same* schema the form uses. The form already
 * validated it, so this is not about catching user error — it is about a caller
 * that bypasses the form (a test, a deep link, a future feature) being unable to
 * send a shape the API will reject. One definition in `lib/schemas/auth.ts`, so
 * the client and the request cannot drift.
 *
 * Client-side validation is a usability feature, never a security boundary. Your
 * backend must validate independently, whatever this file does.
 *
 * ## Why responses are validated
 *
 * A response is untrusted input. `authResponseSchema` checks it at the boundary,
 * so a renamed field is one clear `parse` error naming the path — not
 * `undefined` surfacing three components later as a blank user menu.
 */

/** Returned by the OTP step: the token that authorises the password reset. */
const otpResponseSchema = z.object({ resetToken: z.string().min(1) });

/*
 * Every function below is `async`, including the ones whose only synchronous work
 * is a `parse`. A function typed `Promise<T>` that throws synchronously is a trap:
 * `login(input).catch(handle)` never runs `handle`, and the error escapes as an
 * unhandled exception. `async` turns that throw into a rejection, so one failure
 * path covers both bad input and a bad response.
 */

/**
 * One demo account, so the boilerplate can be signed into with no backend running.
 *
 * ## Why this exists
 *
 * This app owns no API. Until `NEXT_PUBLIC_API_BASE_URL` points at something
 * real, `/auth/login` is a connection refused and there is no way to see the
 * signed-in half of the app at all. This is the smallest thing that unblocks
 * that — one pair of credentials, not a mock layer.
 *
 * ## Why it cannot reach production
 *
 * The check is guarded on `NODE_ENV`, which Next replaces with a literal at
 * build time, so `npm run build` evaluates the branch to `false` and the
 * minifier deletes it. The credentials below are not a backdoor in a shipped
 * bundle — they do not survive the build. Do not lift this guard, and do not
 * copy this shape into any other service: the correct fix is a real API.
 */
const DEMO_EMAIL = "example@gmail.com";
const DEMO_PASSWORD = "Password@123";

const DEMO_SESSION: AuthResponse = {
  token: "demo-token",
  user: {
    id: "demo-user",
    name: "Demo User",
    email: DEMO_EMAIL,
  },
};

export async function login(input: { email: string; password: string }): Promise<AuthResponse> {
  const credentials = loginSchema.parse(input);

  if (
    process.env.NODE_ENV !== "production" &&
    credentials.email === DEMO_EMAIL &&
    credentials.password === DEMO_PASSWORD
  ) {
    // Parsed, not returned raw — the demo session goes through the same
    // boundary check as a real response, so it cannot drift from the schema
    // the rest of the app is typed against.
    return authResponseSchema.parse(DEMO_SESSION);
  }

  return api.post(endpoints.auth.login, credentials, {
    schema: authResponseSchema,
  });
}

export async function signup(input: {
  name: string;
  email: string;
  password: string;
}): Promise<AuthResponse> {
  return api.post(endpoints.auth.signup, signupSchema.parse(input), {
    schema: authResponseSchema,
  });
}

/**
 * Ask the backend to send a reset code.
 *
 * Returns nothing on purpose. Whether the address has an account is exactly what
 * an attacker wants from this endpoint, so the response is identical either way
 * and there is nothing here for a caller to branch on.
 */
export async function requestPasswordReset(email: string): Promise<void> {
  return api.post(endpoints.auth.forgotPassword, { email });
}

export async function verifyOtp(code: string): Promise<{ resetToken: string }> {
  return api.post(endpoints.auth.verifyOtp, { code }, { schema: otpResponseSchema });
}

export async function resetPassword(input: {
  password: string;
  resetToken?: string;
}): Promise<void> {
  return api.post(endpoints.auth.resetPassword, input);
}
