/**
 * One message per `ApiErrorKind` in `server-states/errors.ts`.
 *
 * A failed request carries a `kind` and a message from the server. The server's
 * message is written for a developer, in whatever language the backend was built
 * in — showing it to a user means untranslated, often unhelpful text. These are
 * the user-facing equivalents, resolved by `server-states/error-message.ts`.
 *
 * Keep them free of technical detail: the `requestId` and status are in the logs,
 * which is where anyone diagnosing the failure will look.
 */
const api = {
  network: "Can't reach the server. Check your connection and try again.",
  timeout: "The request took too long. Please try again.",
  auth: "Your session has expired. Please log in again.",
  validation: "Some of the details you entered weren't accepted.",
  client: "That request couldn't be completed.",
  server: "Something went wrong on our end. Please try again shortly.",
  parse: "The server sent something unexpected. Please try again.",
  /** Fallback for a thrown value that is not an `ApiError` at all. */
  unknown: "Something went wrong. Please try again.",
} as const;

export default api;
