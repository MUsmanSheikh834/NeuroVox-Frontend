import type { ZodType } from "zod";
import { env } from "@/lib/env";
import { createLogger } from "@/logger/logger";
import { ApiError, kindForStatus } from "./errors";

/**
 * The HTTP client.
 *
 * ## Why `fetch` and not the axios instance
 *
 * This has to work in Server Components as well as the browser, and Next
 * extends the global `fetch` with its caching and revalidation options
 * (`next: { revalidate, tags }`). Those options are how a page opts into ISR or
 * tag-based invalidation, and they are simply unavailable through axios. One
 * client for both environments also means one place where auth, errors and
 * logging are handled, instead of a server path that quietly skips them.
 *
 * ## Why responses are parsed
 *
 * `await res.json() as User` is a lie the compiler believes. If the API renames
 * a field, nothing fails at the boundary — it fails three components later as
 * "cannot read property of undefined". Passing a `schema` validates the body at
 * the edge, so a mismatch is reported once, with the field path, as a `parse`
 * error.
 */

const log = createLogger("api");

const DEFAULT_TIMEOUT_MS = 15_000;

export interface ApiRequestOptions<T> extends Omit<RequestInit, "body" | "signal"> {
  /** Serialised as JSON unless it is already a `FormData`/`string`. */
  body?: unknown;
  /** Appended as a query string; `undefined` and `null` entries are dropped. */
  query?: Record<string, string | number | boolean | undefined | null>;
  /** Validates the response body. Omit for endpoints that return no content. */
  schema?: ZodType<T>;
  /** Abort after this many ms. Defaults to 15s. */
  timeoutMs?: number;
  /** Bearer token. On the server, pass it explicitly — there are no cookies to read. */
  token?: string;
  signal?: AbortSignal;
  /** Next.js cache directives — `{ revalidate: 60 }` or `{ tags: ["posts"] }`. */
  next?: RequestInit["next"];
}

function buildUrl(path: string, query?: ApiRequestOptions<unknown>["query"]): string {
  const url = new URL(path.startsWith("http") ? path : `${env.NEXT_PUBLIC_API_BASE_URL}${path}`);

  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
  }

  return url.toString();
}

/** Read the token from cookies in the browser; on the server the caller supplies it. */
function resolveToken(explicit?: string): string | undefined {
  if (explicit) return explicit;
  if (typeof document === "undefined") return undefined;

  return document.cookie
    .split("; ")
    .find((row) => row.startsWith("auth_token="))
    ?.split("=")[1];
}

interface ErrorBody {
  message?: string;
  error?: string;
  errors?: Record<string, string[]>;
}

async function readErrorBody(response: Response): Promise<ErrorBody> {
  try {
    return (await response.json()) as ErrorBody;
  } catch {
    return {};
  }
}

/**
 * Make a request.
 *
 * Throws `ApiError` for every failure mode, so callers have one thing to catch
 * and a `kind` to branch on.
 */
export async function apiFetch<T = unknown>(
  path: string,
  options: ApiRequestOptions<T> = {}
): Promise<T> {
  const {
    body,
    query,
    schema,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    token,
    signal,
    headers,
    next,
    ...init
  } = options;

  const url = buildUrl(path, query);

  // A correlation id on every request, so a failure in the browser can be found
  // in the server's logs without guessing from timestamps.
  const requestId = crypto.randomUUID();

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  // Honour a caller's signal as well as the timeout.
  signal?.addEventListener("abort", () => controller.abort(), { once: true });

  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  const authToken = resolveToken(token);

  const requestHeaders = new Headers(headers);
  requestHeaders.set("x-request-id", requestId);
  if (!isFormData && body !== undefined) requestHeaders.set("content-type", "application/json");
  if (authToken) requestHeaders.set("authorization", `Bearer ${authToken}`);

  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      next,
      headers: requestHeaders,
      signal: controller.signal,
      body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
    });
  } catch (cause) {
    clearTimeout(timeout);

    const aborted = controller.signal.aborted;
    throw new ApiError({
      kind: aborted ? "timeout" : "network",
      message: aborted ? `Request timed out after ${timeoutMs}ms` : "Network request failed",
      requestId,
      cause,
    });
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    const payload = await readErrorBody(response);
    const kind = kindForStatus(response.status);

    log.warn({ url, status: response.status, requestId, kind }, "API request failed");

    throw new ApiError({
      kind,
      status: response.status,
      message: payload.message ?? payload.error ?? `Request failed with ${response.status}`,
      fieldErrors: payload.errors,
      requestId: response.headers.get("x-request-id") ?? requestId,
    });
  }

  // 204, or any response the caller does not want parsed.
  if (response.status === 204 || !schema) {
    return undefined as T;
  }

  let json: unknown;
  try {
    json = await response.json();
  } catch (cause) {
    throw new ApiError({ kind: "parse", message: "Response was not valid JSON", requestId, cause });
  }

  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    const detail = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("; ");

    log.error({ url, requestId, detail }, "API response did not match its schema");

    throw new ApiError({
      kind: "parse",
      message: `Response did not match the expected shape — ${detail}`,
      requestId,
    });
  }

  return parsed.data;
}

/** Verb helpers. `apiFetch` directly for anything unusual. */
export const api = {
  get: <T>(path: string, options?: Omit<ApiRequestOptions<T>, "body">) =>
    apiFetch<T>(path, { ...options, method: "GET" }),

  post: <T>(path: string, body?: unknown, options?: ApiRequestOptions<T>) =>
    apiFetch<T>(path, { ...options, method: "POST", body }),

  put: <T>(path: string, body?: unknown, options?: ApiRequestOptions<T>) =>
    apiFetch<T>(path, { ...options, method: "PUT", body }),

  patch: <T>(path: string, body?: unknown, options?: ApiRequestOptions<T>) =>
    apiFetch<T>(path, { ...options, method: "PATCH", body }),

  delete: <T>(path: string, options?: Omit<ApiRequestOptions<T>, "body">) =>
    apiFetch<T>(path, { ...options, method: "DELETE" }),
};
