import { isApiError } from "./errors";

/**
 * Turn a thrown value into a translation key under the `api` namespace.
 *
 * ## Why not just show `error.message`
 *
 * `ApiError.message` comes from the server — written for a developer, in the
 * backend's language, and sometimes carrying detail a user should not see. Every
 * failure has a `kind`, though, and the seven kinds are a closed set, so each one
 * maps to a sentence the app has already translated.
 *
 * The key is deliberately identical to the kind: adding a kind to
 * `ApiErrorKind` and forgetting the message is then a missing-key error in
 * development, not silent English in an Arabic UI.
 *
 * Usage — the translator must be scoped to `api`:
 *
 * ```ts
 * const at = useTranslations("api");
 * // ...
 * catch (error) {
 *   toast.error(at(apiErrorKey(error)));
 * }
 * ```
 *
 * Field-level messages are a separate concern: for `kind: "validation"` the
 * server's `fieldErrors` are already keyed by field name and belong on the
 * inputs, via `form.setError`.
 */
export function apiErrorKey(error: unknown): string {
  return isApiError(error) ? error.kind : "unknown";
}
