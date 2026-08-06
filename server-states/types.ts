import { z } from "zod";

/**
 * The shape of an authenticated user.
 *
 * This is the one place the app describes a user. Adjust the fields to match
 * whatever your API returns and the rest of the boilerplate follows.
 *
 * Defined as a schema rather than a bare type because the user arrives from
 * places the app does not control — cookies the user can edit, and API
 * responses that can change without warning. A `type` is erased at compile
 * time and validates nothing at the boundary; this validates and *derives* the
 * type, so there is still only one definition.
 */
export const userSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  email: z.string().email(),
  avatar: z.string().optional(),
});

export const authResponseSchema = z.object({
  token: z.string().min(1),
  user: userSchema,
});

export type User = z.infer<typeof userSchema>;

/** Payload returned by the auth endpoints. */
export type AuthResponse = z.infer<typeof authResponseSchema>;
