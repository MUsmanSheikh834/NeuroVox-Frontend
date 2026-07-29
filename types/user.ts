/**
 * The shape of an authenticated user.
 *
 * This is the one place the app describes a user. Adjust the fields to match
 * whatever your API returns and the rest of the boilerplate follows.
 */
export type User = {
  id: string;
  name: string;
  email: string;
  avatar?: string;
};

/** Payload returned by the auth endpoints. */
export type AuthResponse = {
  token: string;
  user: User;
};
