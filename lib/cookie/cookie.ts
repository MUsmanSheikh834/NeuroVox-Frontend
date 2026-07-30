import Cookies from "js-cookie";
import type { User } from "@/server-states/types";

/**
 * Cookies are what the middleware (`proxy.ts`) can see, so the session is
 * mirrored here in addition to the Zustand store.
 *
 * Note: these are readable by JavaScript by design — the client needs them.
 * If your API can issue an httpOnly session cookie, prefer that for the token
 * and keep only the display fields here.
 */
const AUTH_COOKIES = {
  authToken: "auth_token",
  userId: "user_id",
  userName: "user_name",
  userEmail: "user_email",
  userAvatar: "user_avatar",
} as const;

/** Whether the page is on HTTPS — not whether NODE_ENV is production. A cookie
 * marked `secure` is silently dropped over plain HTTP, which would break local
 * development. */
const isSecureContext = typeof window !== "undefined" && window.location.protocol === "https:";

const BASE_OPTIONS: Cookies.CookieAttributes = {
  expires: 7,
  path: "/",
  secure: isSecureContext,
};

/** Strict for the token — it should never ride along on cross-site requests. */
const TOKEN_OPTIONS: Cookies.CookieAttributes = { ...BASE_OPTIONS, sameSite: "strict" };

/** Lax for display fields so they survive top-level navigations back into the app. */
const USER_OPTIONS: Cookies.CookieAttributes = { ...BASE_OPTIONS, sameSite: "lax" };

export const getToken = (): string | undefined => {
  if (typeof window === "undefined") return undefined;
  return Cookies.get(AUTH_COOKIES.authToken);
};

export const setToken = (token: string): void => {
  Cookies.set(AUTH_COOKIES.authToken, token, TOKEN_OPTIONS);
};

export const removeToken = (): void => {
  Cookies.remove(AUTH_COOKIES.authToken, { path: "/" });
};

export const hasAuthToken = (): boolean => Boolean(getToken());

/** Mirror the user's display fields into cookies for SSR and middleware. */
export const setUserCookies = (user: Partial<User>): void => {
  if (user.id) Cookies.set(AUTH_COOKIES.userId, user.id, USER_OPTIONS);
  if (user.name) Cookies.set(AUTH_COOKIES.userName, user.name, USER_OPTIONS);
  if (user.email) Cookies.set(AUTH_COOKIES.userEmail, user.email, USER_OPTIONS);
  if (user.avatar) Cookies.set(AUTH_COOKIES.userAvatar, user.avatar, USER_OPTIONS);
};

/** Read back whatever session the cookies describe, or null if there is none. */
export const getUserFromCookies = (): Partial<User> | null => {
  if (typeof window === "undefined") return null;

  const email = Cookies.get(AUTH_COOKIES.userEmail);
  if (!email) return null;

  return {
    id: Cookies.get(AUTH_COOKIES.userId),
    name: Cookies.get(AUTH_COOKIES.userName),
    email,
    avatar: Cookies.get(AUTH_COOKIES.userAvatar),
  };
};

/** Clear every auth cookie. Call on logout. */
export const removeAuthCookies = (): void => {
  Object.values(AUTH_COOKIES).forEach((name) => Cookies.remove(name, { path: "/" }));
};
