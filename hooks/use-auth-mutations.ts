"use client";

import { useMutation } from "@tanstack/react-query";
import { setToken, setUserCookies } from "@/lib/cookie/cookie";
import { useAuthStore } from "@/stores/auth-store";
import { authRepository } from "@/lib/auth/repository";
import type { AuthResponse } from "@/lib/auth/types";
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
 * Every call goes through `authRepository`, so switching from the mock to a
 * real backend is one line in `lib/auth/repository.ts` — nothing here changes.
 */

export function useLogin() {
  return useMutation({
    mutationFn: (credentials: LoginInput) => authRepository.login(credentials),
    onSuccess: commitSession,
  });
}

export function useSignup() {
  return useMutation({
    mutationFn: (credentials: SignupInput) => authRepository.signup(credentials),
    onSuccess: commitSession,
  });
}

export function useRequestPasswordReset() {
  return useMutation({
    mutationFn: (email: string) => authRepository.requestPasswordReset(email),
  });
}

export function useVerifyOtp() {
  return useMutation({
    mutationFn: (code: string) => authRepository.verifyOtp(code),
  });
}

export function useResetPassword() {
  return useMutation({
    mutationFn: (input: { password: string; resetToken?: string }) =>
      authRepository.resetPassword(input),
  });
}
