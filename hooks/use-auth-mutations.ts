"use client";

import { useMutation } from "@tanstack/react-query";
import { setToken, setUserCookies } from "@/lib/cookie/cookie";
import { requestNotificationPermission } from "@/lib/firebase/firebase";
import { useAuthStore } from "@/stores/auth-store";
import { createLogger } from "@/logger/logger";
import { mockGoogleAuth, mockLogin, mockSignup } from "@/lib/auth/mock-auth";
import type { AuthResponse } from "@/types/user";

const log = createLogger("auth");

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface SignupCredentials extends LoginCredentials {
  name: string;
}

/**
 * Persist a fresh session in cookies (so the middleware can see it) and in the
 * store (so components can read it), then opportunistically register for push.
 */
function commitSession({ token, user }: AuthResponse) {
  setToken(token);
  setUserCookies(user);
  useAuthStore.getState().setSession({ token, user });

  requestNotificationPermission().catch((error) => {
    log.error({ error }, "Failed to register for push notifications");
  });
}

/*
 * These mutations are the single seam between the UI and your auth backend.
 * Each one currently resolves against `lib/auth/mock-auth.ts`; replace the
 * `mock*` call with a real request and nothing else has to change.
 */

export function useLogin() {
  return useMutation({
    mutationFn: (credentials: LoginCredentials) => mockLogin(credentials),
    onSuccess: commitSession,
  });
}

export function useGoogleAuth() {
  return useMutation({
    mutationFn: () => mockGoogleAuth(),
    onSuccess: commitSession,
  });
}

export function useSignup() {
  return useMutation({
    mutationFn: (credentials: SignupCredentials) => mockSignup(credentials),
    onSuccess: commitSession,
  });
}
