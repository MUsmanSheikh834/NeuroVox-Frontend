# 10 — Security

**Anchors:** `lib/security/csp.ts` · `lib/env.ts` · `lib/cookie/cookie.ts` · `lib/auth/session.ts` ·
`proxy.ts` · `next.config.mjs`

This is a frontend with no backend of its own. That shapes the threat model: there are no
server-side secrets to leak and no database to inject into, and the real exposure is **XSS, token
handling, and what the browser is allowed to do**.

> **Two known gaps, both deliberate and both documented in the source.** Neither is a bug to fix
> silently — each is a decision with a stated trigger for revisiting.
>
> 1. `hasValidSession` does not verify a signature (`lib/auth/session.ts:6-11`).
> 2. `script-src` includes `'unsafe-inline'` (`lib/security/csp.ts:4-25`).

## Content Security Policy

Built per request in `proxy.ts:82` and applied to both the request and response headers.

### Why `'unsafe-inline'` is there

The strong policy is a per-request nonce plus `'strict-dynamic'`. Next.js supports it by reading
the nonce from the CSP **request** header — but only when that header arrives via
`NextResponse.next({ request: { headers } })`.

This app's middleware hands off to `next-intl`, which builds its own rewrite response and does not
forward those request headers. This was verified empirically: with a nonce policy in place, Next
emitted 29 script tags and stamped the nonce onto **none** of them. The policy would have blocked
the entire bundle.

So `'unsafe-inline'` is a deliberate, documented tradeoff — not an oversight. The nonce is still
generated and threaded through (`proxy.ts:81-88`) so the migration is a small diff when it becomes
possible.

**What still works without it.** The directives doing most of the structural protection are
unaffected:

| Directive                | Blocks                                    |
| ------------------------ | ----------------------------------------- |
| `frame-ancestors 'none'` | Clickjacking                              |
| `object-src 'none'`      | Legacy plugin injection                   |
| `base-uri 'self'`        | Base-tag hijacking of every relative URL  |
| `form-action 'self'`     | Form exfiltration to an attacker's origin |
| `connect-src` allowlist  | Beaconing to arbitrary hosts              |

**To harden it:** drop next-intl's middleware or wait for it to forward request headers, switch to
`NextResponse.next({ request: { headers } })`, and replace `'unsafe-inline'` with
`'nonce-…' 'strict-dynamic'`. Then re-run the nonce check before trusting it — count the script
tags and confirm every one carries the nonce.

### Adding a third-party origin

Add it to the right directive **and exercise the feature**. A runtime-injected script never appears
in the initial HTML, so a missing origin only surfaces when someone actually uses that feature —
often in production (`csp.ts:35-37`).

The Firebase entries in `connect-src` are for push. Drop them with the rest of `lib/firebase/` if
you are not using it.

## Other headers

`staticSecurityHeaders` (`csp.ts:79`):

| Header                       | Value                                         | Note                                                 |
| ---------------------------- | --------------------------------------------- | ---------------------------------------------------- |
| `X-Content-Type-Options`     | `nosniff`                                     |                                                      |
| `Referrer-Policy`            | `strict-origin-when-cross-origin`             |                                                      |
| `Permissions-Policy`         | camera, mic, geolocation, browsing-topics off | Add back only what you use                           |
| `Cross-Origin-Opener-Policy` | `same-origin`                                 | Relax to `same-origin-allow-popups` for OAuth popups |
| `Strict-Transport-Security`  | 2 years, preload — **production only**        | Would pin `localhost` to HTTPS for a year            |

HSTS is omitted in development for that last reason, and it is a genuinely painful mistake to make
locally.

## Tokens and cookies

Covered in [04](./04-auth-and-session.md); the security-relevant rules:

- **Nothing sensitive in `localStorage`.** Anything readable by JS from storage is readable by any
  XSS payload, and a bearer token is the worst thing to leave there. The auth store persists
  nothing (`auth-store.ts:9-12`).
- **The token cookie is `sameSite: "strict"`** so it never rides along on a cross-site request.
- **`secure` derives from the actual protocol**, not `NODE_ENV` (`cookie.ts:23`).
- **Cookies are readable by JS by design** here, because the client needs them. The stronger end
  state is an `httpOnly` session cookie issued by the backend, with only display fields left
  client-readable.
- **Cookie contents are parsed, never cast** — they are user-editable input.

## Environment variables

`lib/env.ts` parses `process.env` with zod at import, so a missing or misspelled variable is a
**build-time error naming the variable** rather than a runtime failure on a page nobody visits
until launch day.

**Every variable here is `NEXT_PUBLIC_`, and that is a decision, not an accident.** Nothing in this
app runs on a server holding credentials, so every value is a URL or a public key.

**A secret in a `NEXT_PUBLIC_` variable is inlined into the JavaScript bundle and is therefore
public, whatever it is named.** If you add a server-only secret, put it in a separate `serverSchema`
and parse it only when `typeof window === "undefined"` (`env.ts:16-23`).

Two details worth preserving:

- **Variables are read explicitly, one by one** (`env.ts:86`). Next replaces
  `process.env.NEXT_PUBLIC_X` with a literal at build time only when it sees the full static
  expression — spreading `process.env` in client code yields an empty object.
- **Optional groups are all-or-nothing** (`env.ts:59-77`). Half a Firebase config fails deep inside
  the SDK rather than at startup, so `superRefine` requires the project id and VAPID key once the
  API key is present.

## Rules

- No `dangerouslySetInnerHTML` without a sanitiser and a comment naming the source of the HTML.
- No secret in a `NEXT_PUBLIC_` variable, ever.
- No sensitive value in `localStorage`, `sessionStorage`, or a persisted store.
- Never log a token, password, or full auth cookie — `logger/` is not exempt.
- Treat cookies, URL params and API responses as untrusted input; parse them with zod.
- `proxy.ts` is not authorization — see [04](./04-auth-and-session.md).
- Do not add a dependency without a reason; every one is added supply-chain surface.

## Before production

Checklist for anyone taking this to a real deployment:

- [ ] `hasValidSession` verifies a real JWT (`jose`, which works on the Edge runtime)
- [ ] Session token moved to an `httpOnly` cookie
- [ ] Authorization enforced at the data source, not only in middleware
- [ ] CSP nonce migration attempted, and the script-tag count re-checked
- [ ] `NEXT_PUBLIC_SITE_URL` set — canonical URLs and OG images depend on it
- [ ] Unused optional integrations removed (Firebase, socket) along with their CSP entries
- [ ] `npm audit` clean, lockfile committed
- [ ] Server-only secrets, if any, in a `serverSchema` and never `NEXT_PUBLIC_`

## Anti-patterns

| Pattern                                  | What goes wrong                                          |
| ---------------------------------------- | -------------------------------------------------------- |
| Token in `localStorage`                  | Readable by any XSS payload                              |
| Secret in a `NEXT_PUBLIC_` variable      | Inlined into the client bundle                           |
| `secure` keyed off `NODE_ENV`            | Cookie dropped over HTTP locally; looks like a login bug |
| Adding a CSP origin without testing it   | Fails only when the feature is exercised, often in prod  |
| `dangerouslySetInnerHTML` on API content | Stored XSS                                               |
| Casting cookie or param contents         | Trusting user-editable input                             |
| Relying on middleware for authorization  | Bypassable — CVE-2025-29927 class                        |
| Logging a token                          | Secret in log aggregation, retained indefinitely         |
| Spreading `process.env` in client code   | Empty object; config silently missing                    |

## Cost & when to revisit

**The cost is that two protections are weaker than they look** — the CSP and the session check.
Both are documented at their definition, both have a written migration path, and both are
acceptable only while there is no real data behind them.

**Revisit the moment a real backend exists.** That is the trigger for both gaps, and neither should
outlive the mock.

## Checklist

- [ ] No secret in any `NEXT_PUBLIC_` variable
- [ ] Nothing sensitive in `localStorage` or a persisted store
- [ ] New third-party origins added to CSP _and_ exercised
- [ ] Cookie flags unchanged: `strict` for the token, protocol-derived `secure`
- [ ] External input parsed with zod, not cast
- [ ] No `dangerouslySetInnerHTML` without sanitisation
- [ ] No tokens or credentials in logs
- [ ] New env vars added to the schema _and_ `.env.example`
