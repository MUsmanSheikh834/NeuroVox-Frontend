import { z } from "zod";
import type { FieldValues, Resolver } from "react-hook-form";
import { localizedResolver, type Translator } from "./resolver";

/**
 * Validation for the auth journey.
 *
 * ## Why the messages are keys, not sentences
 *
 * A schema is defined once at module scope, but the message a user sees depends
 * on their locale, which is only known at render. So every `message` here is a
 * **translation key** under `auth.validation`, and the form resolves it through
 * `useTranslations` when it renders the error. Put an English sentence here and
 * Urdu and Arabic users get English validation errors.
 *
 * ## Why these live in one file
 *
 * The same schema validates the form and the request payload sent by
 * `server-states/services/auth.ts`. One definition, so the two cannot disagree about what
 * a valid password is.
 */

/** Shared so each rule is stated once, and the message can quote it. */
export const PASSWORD_MIN_LENGTH = 8;
export const NAME_MAX_LENGTH = 80;

/**
 * Digits in a one-time code.
 *
 * The OTP input renders this many boxes and the schema below accepts exactly
 * this many digits, so the two cannot disagree. Change it here if your backend
 * issues a different length.
 */
export const OTP_LENGTH = 6;

const email = z
  .string()
  .trim()
  .min(1, { message: "emailRequired" })
  .email({ message: "emailInvalid" });

const password = z
  .string()
  .min(1, { message: "passwordRequired" })
  .min(PASSWORD_MIN_LENGTH, { message: "passwordTooShort" });

const name = z
  .string()
  .trim()
  .min(1, { message: "nameRequired" })
  .max(NAME_MAX_LENGTH, { message: "nameTooLong" });

export const loginSchema = z.object({
  email,
  // Deliberately not the full `password` rule: an existing account may predate
  // the current policy, and telling a returning user their real password is
  // "too short" at the login screen is a bug, not a safeguard.
  password: z.string().min(1, { message: "passwordRequired" }),
});

export const signupSchema = z.object({
  name,
  email,
  password,
});

export const forgotSchema = z.object({
  email,
});

export const otpSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, { message: "otpRequired" })
    .regex(new RegExp(`^\\d{${OTP_LENGTH}}$`), { message: "otpInvalid" }),
});

export const resetSchema = z
  .object({
    password,
    confirmPassword: z.string().min(1, { message: "confirmPasswordRequired" }),
  })
  // Attached to `confirmPassword` rather than the object root so the message
  // renders against the field the user has to fix.
  .refine((values) => values.password === values.confirmPassword, {
    message: "passwordMismatch",
    path: ["confirmPassword"],
  });

/**
 * Placeholder values the `auth.validation` messages can reference.
 *
 * Sent with every lookup, so a message that quotes the rule ("at least {min}
 * characters") stays in sync with the schema that enforces it.
 */
const AUTH_MESSAGE_PARAMS = {
  min: PASSWORD_MIN_LENGTH,
  max: NAME_MAX_LENGTH,
  length: OTP_LENGTH,
} as const;

/**
 * Build a resolver for one of the schemas above, with messages translated into
 * the caller's locale. Pass the `auth.validation` translator.
 */
export function authResolver<T extends FieldValues>(
  schema: z.ZodType<T>,
  t: Translator
): Resolver<T> {
  return localizedResolver<T>(schema, t, { ...AUTH_MESSAGE_PARAMS });
}

export type LoginInput = z.infer<typeof loginSchema>;
export type SignupInput = z.infer<typeof signupSchema>;
export type ForgotInput = z.infer<typeof forgotSchema>;
export type OtpInput = z.infer<typeof otpSchema>;
export type ResetInput = z.infer<typeof resetSchema>;
