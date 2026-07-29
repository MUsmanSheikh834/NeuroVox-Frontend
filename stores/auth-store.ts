"use client";

import { create } from "zustand";
import type { User } from "@/lib/auth/types";

/**
 * Session state.
 *
 * Deliberately **not** persisted to `localStorage`. Anything readable by
 * JavaScript from storage is readable by any XSS payload, and a bearer token is
 * the worst thing to leave there (handbook 09 — Security: "Nothing sensitive in
 * localStorage/sessionStorage").
 *
 * The cookies written by `lib/cookie/cookie.ts` are the durable copy — they are
 * also the only copy the middleware in `proxy.ts` can see. This store is the
 * in-memory view, rehydrated from those cookies on mount by `useAuth`.
 */
interface AuthState {
  user: User | null;
  token: string | null;
  /**
   * False until `useAuth` has read the cookies on the client. Gate
   * auth-dependent UI on this, otherwise the first client render disagrees with
   * the server HTML.
   */
  isInitialized: boolean;
  setSession: (session: { user: User; token: string }) => void;
  setUser: (user: User | null) => void;
  clearSession: () => void;
  markInitialized: () => void;
}

export const useAuthStore = create<AuthState>()((set) => ({
  user: null,
  token: null,
  isInitialized: false,
  setSession: ({ user, token }) => set({ user, token, isInitialized: true }),
  setUser: (user) => set({ user }),
  clearSession: () => set({ user: null, token: null }),
  markInitialized: () => set({ isInitialized: true }),
}));

/** Convenience selectors — keep components subscribed to the narrowest slice. */
export const useUser = () => useAuthStore((state) => state.user);
export const useIsAuthenticated = () => useAuthStore((state) => Boolean(state.token));
export const useAuthInitialized = () => useAuthStore((state) => state.isInitialized);
