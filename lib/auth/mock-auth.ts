import type { AuthResponse, User } from "@/types/user";

/**
 * In-memory stand-in for an auth API.
 *
 * The whole auth journey — login, signup, Google, forgot, OTP, reset — resolves
 * here, so the starter runs with no backend. Every form is pre-filled with
 * `DEMO_CREDENTIALS`, so you can click straight through the flow.
 *
 * To go live: delete this file, and in `hooks/use-auth-mutations.ts` swap each
 * `mock*` call for a request through `lib/axios/axios-instance.ts`. Nothing
 * else in the app needs to change — the mutations already write the session to
 * the store and cookies.
 */

/**
 * Pre-filled into every auth form.
 *
 * Deliberately not `as const` — these seed `useState`, which would otherwise
 * infer the string literal and reject any edit the user types.
 */
export const DEMO_CREDENTIALS: {
  name: string;
  email: string;
  password: string;
  /** Accepted by the OTP step. */
  otp: string;
} = {
  name: "Demo User",
  email: "demo@example.com",
  password: "password123",
  otp: "1234",
};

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

  const emailMatches =
    credentials.email.trim().toLowerCase() === DEMO_CREDENTIALS.email.toLowerCase();

  if (!emailMatches || credentials.password !== DEMO_CREDENTIALS.password) {
    throw new Error(
      `Invalid credentials. Try ${DEMO_CREDENTIALS.email} / ${DEMO_CREDENTIALS.password}`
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

  if (!credentials.name.trim()) throw new Error("Name is required");
  if (!credentials.email.trim()) throw new Error("Email is required");
  if (credentials.password.length < 6) {
    throw new Error("Password must be at least 6 characters");
  }

  // Any details are accepted; the new account echoes back what was entered.
  return {
    token: issueToken(),
    user: {
      id: `usr_${Math.random().toString(36).slice(2, 10)}`,
      name: credentials.name,
      email: credentials.email,
    },
  };
}

/** Google sign-in always succeeds — there is no real credential to verify. */
export async function mockGoogleAuth(): Promise<AuthResponse> {
  await delay();
  return { token: issueToken(), user: DEMO_USER };
}

/** Pretends to email a reset code. Always succeeds. */
export async function mockRequestPasswordReset(email: string): Promise<void> {
  await delay();
  if (!email.trim()) throw new Error("Email is required");
}

/** Accepts only `DEMO_CREDENTIALS.otp`. Returns a fake reset token. */
export async function mockVerifyOtp(code: string): Promise<{ resetToken: string }> {
  await delay();

  if (code !== DEMO_CREDENTIALS.otp) {
    throw new Error(`Invalid code. The demo code is ${DEMO_CREDENTIALS.otp}`);
  }

  return { resetToken: issueToken() };
}

export async function mockResetPassword(password: string): Promise<void> {
  await delay();
  if (password.length < 6) throw new Error("Password must be at least 6 characters");
}
