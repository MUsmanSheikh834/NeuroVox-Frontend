import axios from "axios";
import { getToken, removeAuthCookies } from "@/lib/cookie/cookie";
import { routing } from "@/i18n/routing";

/**
 * Pre-configured HTTP client — scaffolding for when you wire a real backend.
 *
 * Nothing uses it yet: the auth journey resolves against `lib/auth/mock-auth.ts`.
 * To go live, swap the `mock*` calls in `hooks/use-auth-mutations.ts` for
 * requests through this instance.
 */
const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000/api";

export const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: { "Content-Type": "application/json" },
});

/** Attach the session token to every outgoing request. */
axiosInstance.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

/** Routes that should never bounce to login — you are already there. */
const PUBLIC_ROUTES = ["/login", "/signup", "/forgot", "/otp", "/reset"];

const LOCALE_PATTERN = new RegExp(`^/(${routing.locales.join("|")})(?=/|$)`);

/** On a 401, clear the dead session and send the user to login once. */
axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status !== 401 || typeof window === "undefined") {
      return Promise.reject(error);
    }

    const pathname = window.location.pathname;
    const locale = pathname.match(LOCALE_PATTERN)?.[1] ?? routing.defaultLocale;
    const route = pathname.replace(LOCALE_PATTERN, "") || "/";

    const isPublic = route === "/" || PUBLIC_ROUTES.some((r) => route.startsWith(r));
    if (!isPublic) {
      removeAuthCookies();
      window.location.href = `/${locale}/login`;
    }

    return Promise.reject(error);
  }
);
