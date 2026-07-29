"use client";

import { useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "@/stores/auth-store";
import { getUserFromCookies, removeAuthCookies, getToken } from "@/lib/cookie/cookie";
import { userSchema } from "@/lib/auth/types";
import type { User } from "@/lib/auth/types";

interface UseAuthReturn {
  isAuthenticated: boolean;
  user: User | null;
  /** True until the cookie session has been read on the client. */
  isLoading: boolean;
}

/**
 * Client-side auth state.
 *
 * Cookies are the durable session (nothing is kept in `localStorage` — see
 * `stores/auth-store.ts`), so on mount this reads them once into the store.
 * Route protection proper lives in `proxy.ts`; this hook only drives UI.
 *
 * Reading state and *performing* logout are deliberately separate — see
 * `useLogout` below. A hook that both reports state and navigates is awkward to
 * test and forces every consumer to depend on the router.
 */
export function useAuth(): UseAuthReturn {
  const user = useAuthStore((state) => state.user);
  const token = useAuthStore((state) => state.token);
  const isInitialized = useAuthStore((state) => state.isInitialized);
  const setSession = useAuthStore((state) => state.setSession);
  const markInitialized = useAuthStore((state) => state.markInitialized);

  // Rehydrate from cookies once per page load. Runs in an effect because
  // cookies are a browser API — reading them during render would produce
  // markup the server could not have produced.
  useEffect(() => {
    if (isInitialized) return;

    const cookieToken = getToken();
    // Cookies are user-editable, so the contents are parsed rather than cast.
    // The previous `as User` cast trusted whatever was in the jar.
    const cookieUser = userSchema.safeParse(getUserFromCookies());

    if (cookieToken && cookieUser.success) {
      setSession({ token: cookieToken, user: cookieUser.data });
    } else {
      markInitialized();
    }
  }, [isInitialized, setSession, markInitialized]);

  return {
    isAuthenticated: Boolean(token),
    user,
    isLoading: !isInitialized,
  };
}

/**
 * Ends the session.
 *
 * Clears the query cache as well as the cookies and store — otherwise the next
 * user to sign in on this device briefly sees the previous user's cached data
 * while their own requests are in flight.
 */
export function useLogout(): () => void {
  const clearSession = useAuthStore((state) => state.clearSession);
  const queryClient = useQueryClient();
  const router = useRouter();

  return useCallback(() => {
    removeAuthCookies();
    clearSession();
    queryClient.clear();

    router.push("/login");
    // Discards the cached RSC payload, so protected pages are re-fetched and
    // re-guarded by the middleware rather than served from the router cache.
    router.refresh();
  }, [clearSession, queryClient, router]);
}
