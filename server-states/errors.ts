/**
 * One error type for everything the API layer can fail with.
 *
 * The alternative — throwing raw `Error`s and reading `.message` — is what the
 * auth pages used to do, and it makes "was this a network blip or a 422?"
 * unanswerable at the call site. A discriminated `kind` means a caller can
 * decide: retry a `network`, show fields for a `validation`, sign out on `auth`.
 */
export type ApiErrorKind =
  /** Request never completed: offline, DNS, CORS, connection reset. */
  | "network"
  /** Client-side timeout or an explicit abort. */
  | "timeout"
  /** 401 / 403 — the session is missing, expired, or insufficient. */
  | "auth"
  /** 400 / 422 with a field-level payload. */
  | "validation"
  /** Any other 4xx. */
  | "client"
  /** 5xx. */
  | "server"
  /** 2xx whose body did not match the schema. */
  | "parse";

export interface ApiErrorOptions {
  kind: ApiErrorKind;
  message: string;
  status?: number;
  /** Field name → messages, for `kind: "validation"`. */
  fieldErrors?: Record<string, string[]>;
  /** Correlation id echoed by the server, for matching client and server logs. */
  requestId?: string;
  cause?: unknown;
}

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status?: number;
  readonly fieldErrors?: Record<string, string[]>;
  readonly requestId?: string;

  constructor({ kind, message, status, fieldErrors, requestId, cause }: ApiErrorOptions) {
    super(message, { cause });
    this.name = "ApiError";
    this.kind = kind;
    this.status = status;
    this.fieldErrors = fieldErrors;
    this.requestId = requestId;
  }

  /** Worth retrying without user intervention. */
  get isRetryable(): boolean {
    return this.kind === "network" || this.kind === "timeout" || this.kind === "server";
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

/** Map an HTTP status onto a kind. */
export function kindForStatus(status: number): ApiErrorKind {
  if (status === 401 || status === 403) return "auth";
  if (status === 400 || status === 422) return "validation";
  if (status >= 500) return "server";
  return "client";
}
