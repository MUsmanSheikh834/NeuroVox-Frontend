import { loginSchema, otpSchema, resetSchema, signupSchema } from "@/lib/schemas/auth";
import type { AuthResponse, User } from "@/lib/auth/types";

/**
 * In-memory stand-in for an auth API.
 *
 * The whole auth journey — login, signup, forgot, OTP, reset — resolves here,
 * so the starter runs with no backend.
 *
 * Each function validates with the *same* schema the form uses, rather than
 * re-checking by hand. A real backend must do its own validation regardless —
 * client-side checks are a usability feature, never a security boundary — and
 * sharing the schema is what keeps the two definitions from drifting.
 *
 * To go live: delete this file, and in `hooks/use-auth-mutations.ts` swap each
 * `mock*` call for a request through `lib/api/client.ts`.
 */

/**
 * Credentials the mock accepts.
 *
 * Consumed by `demoDefaults()` below — never spread directly into form state,
 * or a real deployment ships with the demo password typed into its login box.
 */
export const DEMO_CREDENTIALS = {
  name: "Demo User",
  email: "demo@example.com",
  password: "password123",
  /** Accepted by the OTP step. */
  otp: "1234",
} as const;

/** True only in development, where prefilling forms is a convenience. */
export const IS_DEMO_MODE = process.env.NODE_ENV === "development";

/**
 * Default values for an auth form.
 *
 * In development this prefills the demo credentials so the journey is one
 * click. In production it returns empty strings — the demo password must never
 * reach a real user's screen, and gating it in one place means it cannot be
 * forgotten in one of the five forms.
 */
export function demoDefaults<T extends Record<string, string>>(fields: T): T {
  if (IS_DEMO_MODE) return fields;
  return Object.fromEntries(Object.keys(fields).map((key) => [key, ""])) as T;
}

const DEMO_USER: User = {
  id: "usr_demo_1",
  name: DEMO_CREDENTIALS.name,
  email: DEMO_CREDENTIALS.email,
};

/** Simulated network latency, so loading states are actually visible. */
const LATENCY_MS = 600;

function delay(ms = LATENCY_MS): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Obviously-fake token — never treat this as a real credential. */
function issueToken(): string {
  return `mock.${Math.random().toString(36).slice(2)}.${Date.now().toString(36)}`;
}

export async function mockLogin(credentials: {
  email: string;
  password: string;
}): Promise<AuthResponse> {
  await delay();
  loginSchema.parse(credentials);

  const emailMatches =
    credentials.email.trim().toLowerCase() === DEMO_CREDENTIALS.email.toLowerCase();

  if (!emailMatches || credentials.password !== DEMO_CREDENTIALS.password) {
    throw new Error(
      IS_DEMO_MODE
        ? `Invalid credentials. Try ${DEMO_CREDENTIALS.email} / ${DEMO_CREDENTIALS.password}`
        : "Invalid email or password"
    );
  }

  return { token: issueToken(), user: DEMO_USER };
}

export async function mockSignup(credentials: {
  name: string;
  email: string;
  password: string;
}): Promise<AuthResponse> {
  await delay();
  const { name, email } = signupSchema.parse(credentials);

  // Any details are accepted; the new account echoes back what was entered.
  return {
    token: issueToken(),
    user: { id: `usr_${Math.random().toString(36).slice(2, 10)}`, name, email },
  };
}

/** Pretends to email a reset code. Always succeeds. */
export async function mockRequestPasswordReset(email: string): Promise<void> {
  await delay();
  // Deliberately not revealing whether the address exists — account enumeration
  // is the classic leak on this endpoint, so the response is identical either way.
  void email;
}

/** Accepts only `DEMO_CREDENTIALS.otp`. Returns a fake reset token. */
export async function mockVerifyOtp(code: string): Promise<{ resetToken: string }> {
  await delay();
  otpSchema.parse({ code });

  if (code !== DEMO_CREDENTIALS.otp) {
    throw new Error(
      IS_DEMO_MODE ? `Invalid code. The demo code is ${DEMO_CREDENTIALS.otp}` : "Invalid code"
    );
  }

  return { resetToken: issueToken() };
}

export async function mockResetPassword(password: string): Promise<void> {
  await delay();
  resetSchema.parse({ password, confirmPassword: password });
}
