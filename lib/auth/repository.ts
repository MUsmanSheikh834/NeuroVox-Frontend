import { z } from "zod";
import { api } from "@/lib/api/client";
import { loginSchema, signupSchema } from "@/lib/schemas/auth";
import {
  mockLogin,
  mockRequestPasswordReset,
  mockResetPassword,
  mockSignup,
  mockVerifyOtp,
} from "@/lib/auth/mock-auth";
import type { AuthResponse } from "@/lib/auth/types";

/**
 * The seam between the app and whatever actually authenticates users.
 *
 * The old instruction here was a comment: "replace each `mock*` call with a real
 * request". A comment cannot be type-checked, so a partial migration compiled
 * fine and failed at runtime. This interface makes the swap a compiler
 * obligation — implement it, flip the export, and any endpoint you forgot is a
 * build error.
 */
export interface AuthRepository {
  login(input: { email: string; password: string }): Promise<AuthResponse>;
  signup(input: { name: string; email: string; password: string }): Promise<AuthResponse>;
  requestPasswordReset(email: string): Promise<void>;
  verifyOtp(code: string): Promise<{ resetToken: string }>;
  resetPassword(input: { password: string; resetToken?: string }): Promise<void>;
}

/** Shape the real endpoints are expected to return. Validated on arrival. */
const authResponseSchema = z.object({
  token: z.string().min(1),
  user: z.object({
    id: z.string(),
    name: z.string(),
    email: z.string().email(),
    avatar: z.string().optional(),
  }),
});

const otpResponseSchema = z.object({ resetToken: z.string().min(1) });

/**
 * Talks to a real backend.
 *
 * Requests are validated with the *same* schemas the forms use, so a caller
 * that bypasses the form still cannot send a malformed payload.
 */
export const httpAuthRepository: AuthRepository = {
  login: (input) =>
    api.post("/auth/login", loginSchema.parse(input), { schema: authResponseSchema }),

  signup: (input) =>
    api.post("/auth/signup", signupSchema.parse(input), { schema: authResponseSchema }),

  requestPasswordReset: (email) => api.post("/auth/forgot-password", { email }),

  verifyOtp: (code) => api.post("/auth/verify-otp", { code }, { schema: otpResponseSchema }),

  resetPassword: (input) => api.post("/auth/reset-password", input),
};

/** Resolves in-app, so the starter runs with no backend. */
export const mockAuthRepository: AuthRepository = {
  login: mockLogin,
  signup: mockSignup,
  requestPasswordReset: mockRequestPasswordReset,
  verifyOtp: mockVerifyOtp,
  resetPassword: ({ password }) => mockResetPassword(password),
};

/**
 * The active implementation.
 *
 * **To go live:** switch this to `httpAuthRepository`, then delete
 * `lib/auth/mock-auth.ts` and `_components/demo-hint.tsx`. Nothing else changes
 * — the hooks and forms already depend only on the interface above.
 */
export const authRepository: AuthRepository = mockAuthRepository;
