import { zodResolver } from "@hookform/resolvers/zod";
import type { FieldErrors, FieldValues, Resolver, ResolverResult } from "react-hook-form";
import type { ZodType } from "zod";

/**
 * Translate a message key coming out of a schema.
 *
 * Matches the shape of next-intl's `t`, so a component passes its `t` straight
 * in. Anything that is not a known key is returned as-is, which keeps a
 * hand-written message or a library default from crashing the form.
 */
export type Translator = ((key: string, values?: MessageParams) => string) & {
  has?: (key: string) => boolean;
};

/**
 * Values for placeholders in validation messages, e.g. the `{min}` in
 * "Password must be at least {min} characters".
 *
 * Supplied once per schema rather than per message: next-intl ignores values a
 * message does not reference, so one bag covers every key in the namespace and
 * call sites stay free of per-message plumbing.
 */
export type MessageParams = Record<string, string | number>;

function translate(
  message: string | undefined,
  t: Translator,
  params: MessageParams
): string | undefined {
  if (!message) return message;

  // Schema messages are single camelCase tokens (`emailRequired`). Anything
  // with a space is already a sentence and must not be looked up.
  if (/\s/.test(message)) return message;

  try {
    if (t.has && !t.has(message)) return message;
    return t(message, params);
  } catch {
    // A missing key should surface the key, not blank out the error.
    return message;
  }
}

function translateErrors<T extends FieldValues>(
  errors: FieldErrors<T>,
  t: Translator,
  params: MessageParams
) {
  const walk = (node: unknown): unknown => {
    if (!node || typeof node !== "object") return node;

    if (Array.isArray(node)) return node.map(walk);

    const entry = node as { message?: string; type?: string };
    const out: Record<string, unknown> = {};

    for (const [key, value] of Object.entries(node)) {
      out[key] = key === "message" ? translate(entry.message, t, params) : walk(value);
    }

    return out;
  };

  return walk(errors) as FieldErrors<T>;
}

/**
 * `zodResolver`, with schema message keys resolved through the caller's
 * translator.
 *
 * This is the seam that lets `lib/schemas/auth.ts` stay a plain module — the
 * schema is built once at import time, when no locale exists, so it stores keys
 * and the translation happens here, per render, per user.
 */
export function localizedResolver<T extends FieldValues>(
  schema: ZodType<T>,
  t: Translator,
  params: MessageParams = {}
): Resolver<T> {
  // `zodResolver`'s overloads are keyed on zod's internal input/output types,
  // which do not survive this generic wrapper. The cast is confined to this one
  // line; the exported signature stays fully typed.
  const base = zodResolver(schema as never) as Resolver<T>;

  return async (values, context, options) => {
    const result = await base(values, context, options);
    if (!result.errors || Object.keys(result.errors).length === 0) return result;

    return {
      ...result,
      errors: translateErrors(result.errors, t, params),
    } as ResolverResult<T>;
  };
}
