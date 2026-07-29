"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/stores/auth-store";
import { getUserFromCookies, removeAuthCookies, getToken } from "@/lib/cookie/cookie";
import type { User } from "@/types/user";

interface UseAuthReturn {
  isAuthenticated: boolean;
  user: User | null;
  /** True until the cookie session has been read on the client. */
  isLoading: boolean;
  logout: () => void;
}

/**
 * Single source of truth for client-side auth state.
 *
 * Cookies are the durable session (nothing is kept in `localStorage` — see
 * `stores/auth-store.ts`), so on mount this reads them once into the store.
 * Route protection proper lives in `proxy.ts`; this hook only drives UI.
 */
export function useAuth(): UseAuthReturn {
  const user = useAuthStore((state) => state.user);
  const token = useAuthStore((state) => state.token);
  const isInitialized = useAuthStore((state) => state.isInitialized);
  const setSession = useAuthStore((state) => state.setSession);
  const clearSession = useAuthStore((state) => state.clearSession);
  const markInitialized = useAuthStore((state) => state.markInitialized);
  const router = useRouter();

  // Rehydrate from cookies once per page load. Runs in an effect because
  // cookies are a browser API — reading them during render would produce
  // markup the server could not have produced.
  useEffect(() => {
    if (isInitialized) return;

    const cookieToken = getToken();
    const cookieUser = getUserFromCookies();

    if (cookieToken && cookieUser?.id && cookieUser.email) {
      setSession({ token: cookieToken, user: cookieUser as User });
    } else {
      markInitialized();
    }
  }, [isInitialized, setSession, markInitialized]);

  const logout = () => {
    removeAuthCookies();
    clearSession();
    router.push("/login");
    router.refresh();
  };

  return {
    isAuthenticated: Boolean(token),
    user,
    isLoading: !isInitialized,
    logout,
  };
}
