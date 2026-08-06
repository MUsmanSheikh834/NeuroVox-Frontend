"use client";

import { useMutation } from "@tanstack/react-query";
import { setToken, setUserCookies } from "@/lib/cookie/cookie";
import { useAuthStore } from "../store/auth-store";
import * as authService from "../services/auth";
import type { AuthResponse } from "../types";
import type { LoginInput, SignupInput } from "@/lib/schemas/auth";

/**
 * Persist a fresh session in cookies (so the middleware can see it) and in the
 * store (so components can read it).
 *
 * Nothing else belongs here. Push registration used to run from this function,
 * which coupled sign-in to Firebase and dragged the whole SDK into the auth
 * bundle; it now lives in `FirebaseNotificationProvider`, which watches the
 * session instead.
 */
function commitSession({ token, user }: AuthResponse) {
  setToken(token);
  setUserCookies(user);
  useAuthStore.getState().setSession({ token, user });
}

/*
 * These hooks own the React-side concerns — pending state, `onSuccess`, cache
 * invalidation. The requests themselves live in `server-states/services/auth.ts`, and the
 * URLs it posts to live in `server-states/endpoints.ts`. Pointing the app at a
 * different backend touches neither this file nor the forms that call it.
 */

export function useLogin() {
  return useMutation({
    mutationFn: (credentials: LoginInput) => authService.login(credentials),
    onSuccess: commitSession,
  });
}

export function useSignup() {
  return useMutation({
    mutationFn: (credentials: SignupInput) => authService.signup(credentials),
    onSuccess: commitSession,
  });
}

export function useRequestPasswordReset() {
  return useMutation({
    mutationFn: (email: string) => authService.requestPasswordReset(email),
  });
}

export function useVerifyOtp() {
  return useMutation({
    mutationFn: (code: string) => authService.verifyOtp(code),
  });
}

export function useResetPassword() {
  return useMutation({
    mutationFn: (input: { password: string; resetToken?: string }) =>
      authService.resetPassword(input),
  });
}
