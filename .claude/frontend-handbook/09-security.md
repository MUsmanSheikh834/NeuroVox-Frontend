# 09 — Security

> The frontend attack surface: XSS, CSRF, CSP, token storage, and the auth mistakes that show up
> in real incident reports.

**Status:** Verified July 2026.

---

## Overview

**The frontend security mental model:** everything that runs in the browser is under the user's
control, and potentially under an attacker's control. The client is not a trust boundary. Your
job on the frontend is to (a) not introduce injection vulnerabilities, (b) not leak secrets, and
(c) make the server's job easier — never to _be_ the security boundary.

**The three things that account for most real frontend incidents:**

1. **XSS** — still the number-one web vulnerability class, and modern frameworks reduced but did
   not eliminate it.
2. **Token storage in `localStorage`** — makes every XSS a full account takeover.
3. **Authorization implemented in the wrong place** — in the UI, in middleware, or in a layout,
   rather than next to the data.

Add to that the fastest-growing category: **supply chain**. The npm dependency you added for a
one-line utility is now executing in your build and possibly in your users' browsers.

---

## Core Concepts

### 1. XSS (Cross-Site Scripting)

**What.** Attacker-controlled content is executed as code in a victim's browser, in your origin.
The attacker then has everything the user has: cookies (if readable), tokens, session, DOM
access, and the ability to make authenticated requests.

**The three types:**

| Type          | Vector                                                                                 |
| ------------- | -------------------------------------------------------------------------------------- |
| **Stored**    | Malicious input persisted server-side, served to other users. Worst — affects everyone |
| **Reflected** | Malicious input echoed back in the response (query params, error messages)             |
| **DOM-based** | Entirely client-side: `location.hash` → `innerHTML`. The server never sees it          |

**DOM XSS sinks — the complete list to grep for:**

```js
element.innerHTML = x           element.outerHTML = x
element.insertAdjacentHTML(_, x)
document.write(x)               document.writeln(x)
eval(x)                         new Function(x)
setTimeout(x) / setInterval(x)  // when x is a STRING
location = x                    location.href = x     // javascript: URLs
element.setAttribute('href', x) // javascript: URLs
$(x)                            // jQuery — selector or HTML depending on input
new Worker(x)                   // blob: / data: URLs
```

**In React specifically:**

```tsx
// ✅ Safe — JSX escapes interpolated values
<div>{userInput}</div>

// ⛔ The main React XSS vector
<div dangerouslySetInnerHTML={{ __html: userInput }} />

// ⛔ javascript: URL — React does NOT block this
<a href={userProvidedUrl}>Link</a>

// ✅ Validate the protocol
function safeUrl(url: string): string {
  try {
    const u = new URL(url, window.location.origin);
    return ['http:', 'https:', 'mailto:'].includes(u.protocol) ? u.href : '#';
  } catch { return '#'; }
}
```

**When you must render HTML — sanitize server-side and client-side:**

```ts
import DOMPurify from "isomorphic-dompurify";

const clean = DOMPurify.sanitize(dirty, {
  ALLOWED_TAGS: ["p", "strong", "em", "a", "ul", "ol", "li", "code", "pre", "blockquote"],
  ALLOWED_ATTR: ["href", "title"],
  ALLOWED_URI_REGEXP: /^(?:https?|mailto):/i,
  FORBID_TAGS: ["style", "script", "iframe", "object", "embed"],
});
```

**Better than sanitizing: don't produce HTML at all.** Render Markdown to a React tree
(`react-markdown` with a restricted schema) so no HTML string ever exists. There's no sink to
exploit.

**Type-level defense** — brand sanitized strings so a raw one can't be passed
(see [02 — TypeScript](./02-typescript.md)):

```ts
type SafeHtml = string & { readonly __brand: 'SafeHtml' };
const sanitize = (dirty: string): SafeHtml => DOMPurify.sanitize(dirty) as SafeHtml;

function RichText({ html }: { html: SafeHtml }) {         // raw string won't compile
  return <div dangerouslySetInnerHTML={{ __html: html }} />;
}
```

**Other XSS surfaces people forget:**

- **SVG uploads.** SVGs can contain `<script>`. Sanitize them, or serve from a separate origin
  with `Content-Disposition: attachment`.
- **File uploads served from your origin** — an uploaded `.html` file is stored XSS. Serve user
  content from a distinct origin (`usercontent.example.com`), never your app origin.
- **`postMessage` handlers** that don't validate `event.origin`.
- **Markdown links** — `[click](javascript:alert(1))` is valid Markdown.
- **CSS injection** via `style` attributes — can exfiltrate data via `background-image: url(...)`.

---

### 2. Content Security Policy

**What.** A response header telling the browser which sources of script, style, image, etc. are
permitted. It's your _second_ line of defense — it turns "XSS is a total compromise" into "XSS
is blocked."

**A strong, modern CSP:**

```
Content-Security-Policy:
  default-src 'self';
  script-src 'self' 'nonce-{RANDOM}' 'strict-dynamic';
  style-src 'self' 'unsafe-inline';
  img-src 'self' data: blob: https:;
  font-src 'self';
  connect-src 'self' https://api.example.com;
  frame-ancestors 'none';
  form-action 'self';
  base-uri 'self';
  object-src 'none';
  upgrade-insecure-requests;
```

**Key points:**

- **`'nonce-{random}'` + `'strict-dynamic'`** is the modern approach. `strict-dynamic` means
  "scripts loaded by a trusted script are also trusted," which lets bundlers and dynamic imports
  work without allowlisting every CDN. The nonce must be **cryptographically random and unique
  per response**.
- **Allowlist-based CSPs (`script-src https://cdn.foo.com`) are widely bypassable** — Google's
  research found the majority of them are. Nonce + `strict-dynamic` is strictly better.
- **`'unsafe-inline'` in `script-src` makes CSP nearly worthless.** It's the whole thing you're
  defending against.
- **`style-src 'unsafe-inline'`** is a pragmatic concession — Tailwind, styled-jsx, and inline
  style attributes need it. It's much lower risk than script.
- **`object-src 'none'` and `base-uri 'self'`** are cheap and close real bypass vectors.
- **`frame-ancestors 'none'`** replaces `X-Frame-Options` and prevents clickjacking.

**Deploy in report-only mode first:**

```
Content-Security-Policy-Report-Only: ...; report-uri /api/csp-report
```

Collect violations for a week, fix the legitimate ones, then enforce. Deploying a strict CSP
straight to enforce mode will break your site.

**Trusted Types** ✅ (Chromium) — the strongest XSS defense available. It makes DOM sinks throw
unless the value passed through a registered policy:

```
Content-Security-Policy: require-trusted-types-for 'script'; trusted-types default dompurify;
```

```js
if (window.trustedTypes?.createPolicy) {
  window.trustedTypes.createPolicy("default", {
    createHTML: (s) => DOMPurify.sanitize(s, { RETURN_TRUSTED_TYPE: false }),
  });
}
```

This structurally eliminates DOM XSS rather than relying on developers remembering to sanitize.
Google deployed it across their products for exactly that reason. Not yet in Safari/Firefox, so
treat it as defense-in-depth, not a replacement for sanitization.

**Full security header set:**

```
Strict-Transport-Security: max-age=63072000; includeSubDomains; preload
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=(), interest-cohort=()
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Resource-Policy: same-origin
X-Frame-Options: DENY               # legacy, but harmless alongside frame-ancestors
```

---

### 3. CSRF (Cross-Site Request Forgery)

**What.** An attacker's site causes the victim's browser to make an authenticated request to your
site. The browser attaches cookies automatically; the attacker never needs to read the response.

**Defenses, in order of preference:**

1. **`SameSite` cookies** ✅ — the primary modern defense.

| Value    | Behavior                                                                                 |
| -------- | ---------------------------------------------------------------------------------------- |
| `Strict` | Never sent cross-site. Breaks OAuth returns and inbound links to authenticated pages     |
| `Lax` ✅ | Sent on top-level GET navigations only. **The right default**                            |
| `None`   | Always sent. **Requires `Secure`.** Only for genuine cross-site needs (embedded widgets) |

`Lax` blocks CSRF for POST/PUT/DELETE, which covers essentially all state-changing requests —
_provided_ your GETs don't change state.

2. **Anti-CSRF tokens** ✅ for defense-in-depth on sensitive operations. The double-submit
   pattern: a token in a cookie and in the request body/header; the server checks they match.
   Next.js Server Actions have built-in Origin/Host checking.

3. **Check `Origin`/`Sec-Fetch-Site` headers** server-side:

```ts
const site = request.headers.get("sec-fetch-site");
if (site && !["same-origin", "same-site", "none"].includes(site)) {
  return new Response("Forbidden", { status: 403 });
}
```

4. **Never make GET requests state-changing.** `GET /delete-account?id=1` is a CSRF waiting to
   happen (and will be triggered by a link prefetcher eventually).

**Note:** if you use `Authorization: Bearer` headers rather than cookies, you're not vulnerable to
classic CSRF — the browser doesn't attach those automatically. But then you have the token
storage problem instead. See below.

---

### 4. Token Storage — the decision that matters most

| Storage                                       | XSS-readable          | CSRF-vulnerable         | Verdict                                                                 |
| --------------------------------------------- | --------------------- | ----------------------- | ----------------------------------------------------------------------- |
| **`httpOnly` + `Secure` + `SameSite` cookie** | ❌ No                 | Mitigated by `SameSite` | ✅ **The right answer**                                                 |
| `localStorage`                                | ✅ **Yes**            | No                      | ⛔ Any XSS = account takeover                                           |
| `sessionStorage`                              | ✅ **Yes**            | No                      | ⛔ Same problem, shorter window                                         |
| In-memory (JS variable)                       | ✅ Yes (same context) | No                      | 🟡 Acceptable for short-lived access tokens with a cookie-based refresh |

**The argument you'll hear for `localStorage`:** "if you have XSS you're compromised anyway."
This is wrong in an important way. With `httpOnly` cookies, XSS lets an attacker make requests
_as the user, while the user is on your site_. With `localStorage`, the attacker **exfiltrates
the token** and has persistent, offline access from their own machine, surviving your session
invalidation and often lasting until the token expires. The difference is a contained incident
versus a permanent account takeover.

**The recommended pattern:**

```ts
// Refresh token: httpOnly cookie, long-lived, scoped to the refresh endpoint
cookies().set("refresh_token", token, {
  httpOnly: true,
  secure: true,
  sameSite: "lax",
  path: "/api/auth/refresh", // ← scope it; not sent with every request
  maxAge: 60 * 60 * 24 * 30,
});

// Access token: short-lived (5–15 min), httpOnly cookie OR in-memory
cookies().set("access_token", token, {
  httpOnly: true,
  secure: true,
  sameSite: "lax",
  path: "/",
  maxAge: 60 * 15,
});
```

---

### 5. JWT — what people get wrong

**JWTs are not encrypted, they're signed.** Anyone can decode the payload
(`atob(token.split('.')[1])`). Never put anything sensitive in a JWT.

**The critical vulnerabilities:**

| Issue                                                                       | Fix                                                                                                    |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `alg: none` accepted                                                        | **Never** trust the header's `alg`. Pin the expected algorithm server-side                             |
| Algorithm confusion (RS256 → HS256, using the public key as an HMAC secret) | Pin the algorithm; use separate verification paths                                                     |
| No expiry check                                                             | Always validate `exp`, `nbf`, `iss`, `aud`                                                             |
| Weak HMAC secret                                                            | ≥256 bits of entropy, from a CSPRNG                                                                    |
| **Cannot be revoked**                                                       | This is inherent. Use short expiry + a refresh token + a server-side denylist for critical revocations |

**The revocation problem is the main reason to question JWTs.** A stateless token is valid until
it expires — if you need "log out all devices now" or immediate permission revocation, you need
server-side state anyway, at which point a plain session ID in a cookie is simpler and safer.

**Verdict:** for a first-party web app, **server-side sessions with an opaque session ID in an
`httpOnly` cookie** are simpler and more secure than JWTs. Reach for JWTs when you genuinely need
statelessness across services or a token consumed by a third party.

**Never verify a JWT on the client for authorization purposes.** The client can be modified.
Client-side decoding is fine for _UI_ decisions (show the admin menu); the server must
independently authorize every request.

---

### 6. OAuth 2.0 / OIDC

**Use the Authorization Code flow with PKCE** ✅ — for all clients, including confidential ones.
The Implicit flow ⛔ and the Resource Owner Password Credentials flow ⛔ are deprecated by the
OAuth 2.0 Security BCP.

```
1. Client generates code_verifier (random 43–128 chars) and code_challenge = S256(verifier)
2. Redirect to /authorize with code_challenge, state, nonce, redirect_uri
3. User authenticates and consents
4. Provider redirects back with code (+ the same state)
5. Client VERIFIES state matches (CSRF protection)
6. Client exchanges code + code_verifier at /token
7. Provider verifies S256(verifier) == challenge, returns tokens
```

**The checklist:**

- ✅ Always PKCE, always S256 (never `plain`).
- ✅ Validate `state` on return — this is the CSRF defense for the flow. Store it in an
  `httpOnly` cookie, not `localStorage`.
- ✅ Validate `nonce` in the ID token (replay protection).
- ✅ **Exact-match** `redirect_uri` on the provider. Wildcards and open redirects are how
  authorization codes get stolen.
- ✅ Exchange the code on the **server**, never in the browser (the client secret must not ship).
- ✅ Validate the ID token signature against the provider's JWKS, plus `iss`, `aud`, `exp`.
- ⛔ Never put tokens in URL fragments or query strings in your own app — they leak via
  `Referer`, browser history, and logs.

---

### 7. Environment Variables & Secrets

**The rule:** anything prefixed `NEXT_PUBLIC_` / `VITE_` / `PUBLIC_` is **compiled into the
client bundle**. It is a published constant, not a secret. This is the single most common
accidental secret leak in frontend codebases.

```ts
// ⛔ This ships to every browser and is trivially readable
NEXT_PUBLIC_STRIPE_SECRET_KEY=sk_live_...

// ✅ Server-only
STRIPE_SECRET_KEY=sk_live_...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_...   // publishable keys are DESIGNED to be public
```

**Enforce the split with types:**

```ts
import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

export const env = createEnv({
  server: {
    DATABASE_URL: z.string().url(),
    STRIPE_SECRET_KEY: z.string().startsWith("sk_"),
    AUTH_SECRET: z.string().min(32),
  },
  client: {
    NEXT_PUBLIC_APP_URL: z.string().url(),
  },
  runtimeEnv: {
    /* … */
  },
  emptyStringAsUndefined: true,
});
// Referencing env.STRIPE_SECRET_KEY from a Client Component is a BUILD ERROR
```

**Also:**

- ✅ `import 'server-only'` at the top of every module touching secrets.
- ✅ `.env*` in `.gitignore`; commit `.env.example` with placeholder values.
- ✅ Secret scanning in CI (GitHub secret scanning, `gitleaks`, `trufflehog`).
- ✅ Rotate anything that ever touched a git history — it's in the reflog and in every clone.
- ⛔ Never log environment objects. `console.log(process.env)` in a server log is a breach.

---

### 8. Authentication & Authorization Architecture

**The rule: authorize as close to the data as possible.**

```
UI              → shows/hides based on permissions. CONVENIENCE ONLY. Not security.
Proxy/Middleware → optimistic redirect. Cheap. Bypassable. Not security.
Route/Page      → session read for rendering decisions. Not sufficient alone.
Data Access Layer → ✅ THE SECURITY BOUNDARY. Every query checks the caller.
Database (RLS)  → ✅ Defense in depth. Postgres RLS / Supabase policies.
```

**Why middleware is not enough** — CVE-2025-29927 in Next.js allowed a crafted internal header to
skip middleware entirely. Every app that put its only auth check there was exposed. The
apps that authorized in the data layer were not. That's the whole argument.

```ts
// lib/dal.ts — the security boundary
import "server-only";
import { cache } from "react";

export const requireSession = cache(async () => {
  const session = await decrypt((await cookies()).get("session")?.value);
  if (!session?.userId) redirect("/login");
  return session;
});

export async function getInvoice(id: string) {
  const { userId } = await requireSession();
  return db.invoice.findFirst({
    where: { id, organization: { members: { some: { userId } } } }, // ← scoped IN the query
    select: { id: true, amount: true, status: true }, // ← explicit DTO
  });
}
```

**IDOR (Insecure Direct Object Reference)** is the vulnerability this prevents. `GET /api/invoice/123`
that returns the invoice without checking ownership is the single most common authorization bug
in web applications. **Never trust an ID from the client to be one the user may access.**

**Common authorization mistakes:**

- Checking auth in the UI only.
- Checking `if (user.role === 'admin')` on the client and trusting it server-side.
- Filtering results in the client instead of the query (the data was still sent).
- Sequential integer IDs that make enumeration trivial (use UUIDv4/ULID — not security by
  itself, but it removes an easy attack).
- Forgetting authorization on "unimportant" endpoints — the export endpoint, the search endpoint,
  the autocomplete endpoint.

---

### 9. Supply Chain Security

This is the fastest-growing risk category, and frontend is the most exposed part of most stacks.

**The threats:** typosquatting, dependency confusion, compromised maintainer accounts, malicious
post-install scripts, and legitimate packages that get sold and then updated maliciously.

**The defenses:**

```bash
npm ci                          # ALWAYS in CI — respects the lockfile exactly
npm audit --audit-level=high
npm config set ignore-scripts true   # then explicitly allow the few packages that need them
```

- ✅ **Commit the lockfile.** Always.
- ✅ **Pin exact versions for critical dependencies.** `"latest"` in a `package.json` (this repo
  has several) means your build is not reproducible and a compromised release lands
  automatically.
- ✅ **Dependabot/Renovate** with grouped PRs and automated tests.
- ✅ **Socket.dev** or similar to detect _behavioral_ changes (a package that suddenly adds
  network access or filesystem writes), which CVE-based scanners miss entirely.
- ✅ **Audit before adding.** Check downloads, last publish, maintainer count, dependency count,
  and whether you actually need it. `left-pad` is the meme; the real cost is 40 transitive
  dependencies for a 5-line function.
- ✅ **Subresource Integrity (SRI)** on any script loaded from a CDN.
- ✅ **Pin GitHub Actions to a commit SHA**, not a tag — tags are mutable.

> **Note for this repository:** `package.json` uses `"latest"` for `@reduxjs/toolkit`,
> `@tanstack/react-query`, `axios`, `zod` (partially), `react-hook-form`, `redux`,
> `redux-persist`, `socket.io-client`, `next-themes`, `@vercel/analytics`, and `geist`. The
> lockfile pins actual resolutions, but `"latest"` means any lockfile regeneration silently
> takes new majors. Pinning these to explicit ranges is a low-effort, real improvement.

---

### 10. Other Frontend-Specific Risks

**Clickjacking** — your page framed inside an attacker's site with an invisible overlay.
Fix: `frame-ancestors 'none'` (or an explicit allowlist).

**`window.opener` / tabnabbing** — a link opened with `target="_blank"` can control the opener's
`location`. Modern browsers default to `noopener`, but be explicit:

```html
<a href="{external}" target="_blank" rel="noopener noreferrer">…</a>
```

**Open redirects** — `/login?next=https://evil.com` used for phishing:

```ts
const next = params.get("next") ?? "/";
// Only allow same-origin relative paths, and reject protocol-relative URLs
const safe = next.startsWith("/") && !next.startsWith("//") ? next : "/";
```

**`postMessage`** — validate origin AND structure:

```js
window.addEventListener("message", (e) => {
  if (e.origin !== "https://trusted.example.com") return; // ← never skip this
  const parsed = MessageSchema.safeParse(e.data);
  if (!parsed.success) return;
  handle(parsed.data);
});
```

**CORS misconfiguration** — `Access-Control-Allow-Origin: *` combined with
`Access-Control-Allow-Credentials: true` is invalid but frequently attempted; reflecting the
`Origin` header without an allowlist is the dangerous, common version. Use an explicit allowlist.

**Rate limiting** — every mutation endpoint, every auth endpoint, every search endpoint:

```ts
import { Ratelimit } from "@upstash/ratelimit";
const limiter = new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(10, "10 s") });
const { success } = await limiter.limit(`login:${ip}`);
if (!success) return new Response("Too many requests", { status: 429 });
```

**PII in logs and analytics** — the most common quiet privacy violation. Never log full request
bodies, tokens, emails, or session cookies. Scrub before sending to Sentry (its `beforeSend` hook
exists for this).

---

## Best Practices

- ✅ `httpOnly` + `Secure` + `SameSite=Lax` cookies for auth. Never `localStorage`.
- ✅ Strict CSP with nonce + `strict-dynamic`; deploy report-only first.
- ✅ Trusted Types where supported.
- ✅ Authorize in the data layer, on every query; RLS as defense in depth.
- ✅ Validate all input server-side with a schema. Client validation is UX only.
- ✅ Explicit `select` / DTOs — never return raw DB rows to the client.
- ✅ Sanitize with DOMPurify, or avoid HTML entirely.
- ✅ Validate URL protocols before rendering links.
- ✅ Type-enforced env var split; secrets never in `NEXT_PUBLIC_*`.
- ✅ `import 'server-only'` on secret-touching modules.
- ✅ Rate limit auth, mutations, and search.
- ✅ Lockfile committed, `npm ci` in CI, automated dependency updates, secret scanning.
- ✅ Serve user-uploaded content from a separate origin.
- ✅ Keep the framework patched — treat security releases as urgent.

---

## Anti-patterns

| Anti-pattern                                         | Consequence                                               |
| ---------------------------------------------------- | --------------------------------------------------------- |
| ⛔ JWT in `localStorage`                             | Any XSS → permanent, exfiltratable account takeover       |
| ⛔ Authorization only in UI or middleware            | Trivially bypassed; CVE-2025-29927 class                  |
| ⛔ `dangerouslySetInnerHTML` with unsanitized input  | Stored XSS                                                |
| ⛔ Trusting client-side validation                   | Attackers don't use your UI                               |
| ⛔ Secrets in `NEXT_PUBLIC_*`                        | Published in the bundle                                   |
| ⛔ `eval` / `new Function` on dynamic input          | RCE in the browser                                        |
| ⛔ `Access-Control-Allow-Origin` reflecting `Origin` | Any site can read authenticated responses                 |
| ⛔ State-changing GET requests                       | CSRF + triggered by prefetchers/crawlers                  |
| ⛔ `'unsafe-inline'` in `script-src`                 | CSP provides almost no protection                         |
| ⛔ Returning whole DB rows to the client             | Leaks password hashes, internal flags, other users' data  |
| ⛔ Serving user uploads from your app origin         | Stored XSS via uploaded HTML/SVG                          |
| ⚠️ `"latest"` in `package.json`                      | Non-reproducible builds; auto-adopts compromised releases |
| ⚠️ No rate limiting                                  | Credential stuffing, enumeration, scraping, cost attacks  |
| ⚠️ Sequential integer IDs                            | Trivial enumeration                                       |
| ⚠️ Logging request bodies                            | PII/token leakage into log aggregators                    |

---

## Architecture

**Defense in depth — every layer independently sufficient:**

```
1. Network       CDN/WAF, DDoS protection, TLS 1.3, HSTS preload
2. Headers       CSP + Trusted Types, HSTS, COOP/CORP, Permissions-Policy
3. Transport     httpOnly + Secure + SameSite cookies
4. Application   Input validation (schema), output encoding, rate limiting
5. Authorization Data Access Layer — every query scoped to the caller
6. Data          RLS, encryption at rest, least-privilege DB user
7. Monitoring    Audit logs, anomaly alerts, CSP violation reports
```

**Threat modeling — do this once per feature, it takes 20 minutes.** For each new feature ask:

- What data does it expose? Who should see it? How is that enforced _in the query_?
- What input does it accept? What happens if that input is hostile?
- What does it do that's irreversible? Is it rate limited? Is it logged?
- What happens if the user is not who they claim?

**Security review triggers** — require a security review for PRs that touch: authentication,
authorization, `dangerouslySetInnerHTML`, file upload, CORS, CSP, cookies, cryptography, or any
new third-party script. Encode this in `CODEOWNERS`.

---

## Performance

Security and performance interact in a few concrete places:

- **CSP nonces make full-page HTML caching harder** — the nonce must be unique per response. Use
  PPR/streaming so only the dynamic shell is uncacheable, or use hashes for static inline scripts.
- **Rate limiting adds a hop** — use an edge-colocated store (Upstash, Cloudflare KV) rather than
  a round trip to your primary database.
- **Cache keys must include the auth dimension.** A shared cache serving an authenticated response
  to the wrong user is a data breach dressed as a caching bug. `Cache-Control: private` on
  anything user-specific, always.
- **Bcrypt/Argon2 work factors** are a deliberate performance cost. Don't tune them down.

---

## Examples

**A hardened Next.js `proxy.ts` with CSP nonce and security headers:**

```ts
// proxy.ts
import { NextResponse, type NextRequest } from "next/server";

export default function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");

  const csp = [
    `default-src 'self'`,
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' ${process.env.NODE_ENV === "development" ? "'unsafe-eval'" : ""}`,
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' blob: data: https:`,
    `font-src 'self'`,
    `connect-src 'self' ${process.env.NEXT_PUBLIC_API_URL ?? ""}`,
    `frame-ancestors 'none'`,
    `form-action 'self'`,
    `base-uri 'self'`,
    `object-src 'none'`,
    `upgrade-insecure-requests`,
  ].join("; ");

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  response.headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  response.headers.set("Cross-Origin-Opener-Policy", "same-origin");
  return response;
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
```

**A Server Action with the full security pipeline:**

```ts
"use server";
import { z } from "zod";
import { requireSession } from "@/lib/dal";
import { ratelimit } from "@/lib/ratelimit";

const Schema = z.object({
  invoiceId: z.string().uuid(),
  amount: z.number().int().positive().max(1_000_000),
});

export async function updateInvoice(input: unknown) {
  // 1. Authenticate
  const { userId, orgId } = await requireSession();

  // 2. Rate limit (per user, not per IP — IPs are shared)
  const { success } = await ratelimit.limit(`invoice:update:${userId}`);
  if (!success) return { error: "Too many requests. Try again shortly." };

  // 3. Validate — never trust the shape
  const parsed = Schema.safeParse(input);
  if (!parsed.success) return { error: "Invalid input" };

  // 4. Authorize IN THE QUERY — prevents IDOR
  const invoice = await db.invoice.findFirst({
    where: { id: parsed.data.invoiceId, organizationId: orgId },
  });
  if (!invoice) return { error: "Not found" }; // same message as unauthorized — no enumeration

  // 5. Mutate
  await db.invoice.update({ where: { id: invoice.id }, data: { amount: parsed.data.amount } });

  // 6. Audit log
  await auditLog({ action: "invoice.update", actorId: userId, targetId: invoice.id });

  updateTag(`invoice:${invoice.id}`);
  return { error: null };
}
```

Note step 4's error message: returning "Not found" for both "doesn't exist" and "not yours"
prevents an attacker from enumerating which invoice IDs are valid.

---

## Production Example

**Google's CSP research** (Lukas Weichselbaum et al., "CSP Is Dead, Long Live CSP!") is why the
industry moved from allowlist CSPs to nonce + `strict-dynamic`. They found the large majority of
real-world allowlist CSPs were bypassable via JSONP endpoints or unsafe libraries on allowlisted
domains. Google then developed **Trusted Types** to address DOM XSS structurally, and deployed it
across their products.

**GitHub's** engineering blog documents their incremental CSP rollout and their subresource
integrity approach — a good model for how to deploy a strict policy on a large legacy app without
breaking it.

**Next.js CVE-2025-29927** is the best recent object lesson in defense-in-depth for frontend
engineers: a middleware bypass turned every "auth in middleware only" app into an open door.
The Next.js team's response and their subsequent emphasis on the Data Access Layer pattern in the
official docs is the correction worth internalizing.

**Stripe's** approach to publishable vs secret keys is the clearest public example of designing an
API where the client-side credential is _safe by construction_ — worth studying when you design
your own multi-tier keys.

**Better Auth** and **Auth.js** are both worth reading as source: their cookie handling, CSRF
token implementation, and OAuth state/PKCE handling are reference implementations.

---

## Interview Notes

**Q: Where do you store a JWT and why?**
`httpOnly` cookie. Explain the exfiltration difference: `localStorage` means XSS gives the
attacker a portable token; `httpOnly` means XSS is limited to same-session, on-page requests.
Bonus: short-lived access token + scoped-path refresh token.

**Q: How does CSP protect against XSS, and what makes a weak CSP?**
It restricts script sources. Weak: `'unsafe-inline'`, allowlist-based policies (bypassable via
JSONP on allowlisted CDNs), missing `object-src`/`base-uri`. Strong: nonce + `strict-dynamic`,
deployed report-only first.

**Q: React escapes output — is XSS solved?**
No. `dangerouslySetInnerHTML`, `javascript:` URLs in `href`, `eval`, third-party scripts, and
`postMessage` handlers are all still live vectors. Plus SVG and file uploads.

**Q: What is CSRF and how do `SameSite` cookies stop it?**
The browser auto-attaches cookies to cross-site requests. `SameSite=Lax` withholds them on
cross-site POST/PUT/DELETE, which covers state-changing requests — provided GETs don't mutate
state. Add token-based defense for sensitive operations.

**Q: You get `GET /api/orders/123`. What could go wrong?**
IDOR: is the caller authorized for order 123? The check must be in the query
(`where: { id, userId }`), not a post-fetch comparison, and not in the client. Also: is the ID
enumerable? Is the endpoint rate limited? Does the response include fields the client shouldn't
see?

**Q: How do you handle secrets in a frontend app?**
You don't — the frontend has no secrets. Public keys and IDs only. Everything sensitive stays
server-side, behind `server-only`, with a type-enforced env split so it can't accidentally cross.

**Q: What's your supply chain strategy?**
Lockfile + `npm ci`, pinned versions, Dependabot/Renovate with tests, `npm audit` in CI,
behavioral scanning (Socket), SRI for CDN scripts, SHA-pinned GitHub Actions, and a real review
before adding any dependency.

---

## Checklist

**Headers**

- [ ] CSP with nonce + `strict-dynamic`, no `'unsafe-inline'` in `script-src`
- [ ] `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`
- [ ] HSTS with `includeSubDomains` and `preload`
- [ ] `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, COOP
- [ ] CSP violation reporting enabled

**Auth**

- [ ] Tokens in `httpOnly` + `Secure` + `SameSite` cookies
- [ ] Nothing sensitive in `localStorage`/`sessionStorage`
- [ ] Authorization in the Data Access Layer, scoped in every query
- [ ] Session invalidation on logout, everywhere
- [ ] OAuth: PKCE (S256), `state` validated, exact `redirect_uri`, server-side code exchange
- [ ] Rate limiting on auth endpoints

**Input/Output**

- [ ] All input validated server-side with a schema
- [ ] No unsanitized `dangerouslySetInnerHTML`
- [ ] URL protocols validated before rendering links
- [ ] Explicit `select` on every query feeding the client
- [ ] User uploads served from a separate origin
- [ ] `postMessage` handlers validate origin and payload

**Secrets**

- [ ] No secrets in `NEXT_PUBLIC_*`
- [ ] Env validated at boot with server/client split enforced
- [ ] `import 'server-only'` on secret-touching modules
- [ ] Secret scanning in CI; `.env*` gitignored
- [ ] No PII/tokens in logs or error reports

**Supply chain**

- [ ] Lockfile committed; `npm ci` in CI
- [ ] No `"latest"` in `package.json`
- [ ] Dependabot/Renovate active
- [ ] `npm audit` gating CI
- [ ] GitHub Actions pinned to SHAs
- [ ] Framework security advisories monitored

---

## References

**Standards & Guidance**

- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [OWASP Cheat Sheet Series](https://cheatsheetseries.owasp.org/) — XSS Prevention, CSRF Prevention, JWT, Node.js Security
- [MDN — Content Security Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/CSP)
- [MDN — HTTP Cookies](https://developer.mozilla.org/en-US/docs/Web/HTTP/Cookies)
- [web.dev — Trusted Types](https://web.dev/articles/trusted-types)
- [web.dev — Strict CSP](https://web.dev/articles/strict-csp)
- [OAuth 2.0 Security Best Current Practice (RFC 9700)](https://datatracker.ietf.org/doc/rfc9700/)

**Framework-Specific**

- [Next.js — Security in Server Components & Actions](https://nextjs.org/blog/security-nextjs-server-components-actions)
- [Next.js — Authentication guide](https://nextjs.org/docs/app/guides/authentication)
- [React — `dangerouslySetInnerHTML`](https://react.dev/reference/react-dom/components/common#dangerously-setting-the-inner-html)

**Tools**

- [DOMPurify](https://github.com/cure53/DOMPurify) · [Snyk](https://snyk.io/) · [Socket](https://socket.dev/)
- [securityheaders.com](https://securityheaders.com/) · [Mozilla Observatory](https://developer.mozilla.org/en-US/observatory)
- [`@upstash/ratelimit`](https://github.com/upstash/ratelimit) · [`@t3-oss/env-nextjs`](https://env.t3.gg/)
- [gitleaks](https://github.com/gitleaks/gitleaks) · [trufflehog](https://github.com/trufflesecurity/trufflehog)
