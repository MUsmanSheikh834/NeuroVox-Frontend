import Cookies from "js-cookie";

/**
 * Multi-step password-reset flow: forgot → otp → reset.
 *
 * The current step is kept in a cookie so the middleware (`proxy.ts`) can gate
 * `/otp` and `/reset` — without it, a visitor could deep-link straight to the
 * reset form. Each page advances the step; the last one clears it.
 */
export type AuthFlowStep = "awaiting-otp" | "reset-password";

export interface AuthFlow {
  step: AuthFlowStep;
  email?: string;
  resetToken?: string;
}

const AUTH_FLOW_COOKIE = "auth_flow";

/** Short-lived: a stale flow cookie should not keep /reset open for days. */
const FLOW_COOKIE_OPTIONS: Cookies.CookieAttributes = {
  expires: 1 / 48, // 30 minutes
  path: "/",
  sameSite: "strict",
  secure: typeof window !== "undefined" && window.location.protocol === "https:",
};

export const setAuthFlow = (flow: AuthFlow): void => {
  Cookies.set(AUTH_FLOW_COOKIE, JSON.stringify(flow), FLOW_COOKIE_OPTIONS);
};

export const getAuthFlow = (): AuthFlow | null => {
  const raw = Cookies.get(AUTH_FLOW_COOKIE);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthFlow;
  } catch {
    return null;
  }
};

export const clearAuthFlow = (): void => {
  Cookies.remove(AUTH_FLOW_COOKIE, { path: "/" });
};
