# 04 — Next.js

> App Router, Cache Components, Server Actions, and the production architecture decisions that
> matter once you're past the tutorial.

**Status:** Verified July 2026. Baseline: **Next.js 16.x** (16.0 released Oct 2025), React 19.2,
Turbopack default, Node.js 20.9+.

---

## Overview

Next.js 16 is a substantially different framework from Next.js 13/14, and most content online is
still describing the old caching model. The four changes that redefine how you build:

1. **Caching is now opt-in, not opt-out.** This is the big one. In Next 14, `fetch` was cached by
   default and the resulting "why is my data stale" confusion was the single loudest complaint
   about the App Router. In Next 16 with **Cache Components** (`cacheComponents: true`), all
   dynamic code runs at request time by default and you opt into caching with `"use cache"`.
2. **`middleware.ts` → `proxy.ts`.** Renamed to make the network boundary explicit, and it runs
   on the **Node.js runtime** (not Edge). `middleware.ts` still works for Edge use cases but is
   ⛔ deprecated and will be removed.
3. **Turbopack is the default bundler** for both `next dev` and `next build`. 2–5× faster
   production builds, up to 10× faster Fast Refresh. Opt out with `--webpack`.
4. **Everything request-scoped is async.** `params`, `searchParams`, `cookies()`, `headers()`,
   `draftMode()` are all Promises now. This is not optional — the sync forms are removed.

**Also removed in 16 (⛔ do not use):** AMP support, `next lint`, `serverRuntimeConfig` /
`publicRuntimeConfig`, `experimental.ppr` (folded into Cache Components),
`experimental.dynamicIO` (renamed `cacheComponents`), sync `params`/`cookies`/`headers`.

---

## Core Concepts

### 1. App Router File Conventions

```
app/
  layout.tsx          # root layout — required, wraps everything. Must render <html>/<body>
  page.tsx            # route UI. A folder is only routable if it has one
  loading.tsx         # auto-wraps page in <Suspense>. The easiest streaming win available
  error.tsx           # error boundary for this segment. MUST be "use client"
  global-error.tsx    # catches errors in the ROOT layout. Must render its own <html>/<body>
  not-found.tsx       # 404 UI, triggered by notFound()
  forbidden.tsx       # 403, triggered by forbidden()
  unauthorized.tsx    # 401, triggered by unauthorized()
  template.tsx        # like layout, but remounts on navigation (use sparingly — kills state)
  default.tsx         # REQUIRED for every parallel route slot in Next 16 (builds fail without)
  route.ts            # API route handler (GET/POST/...). Cannot coexist with page.tsx
  (marketing)/        # route group — organizes without affecting the URL
  [slug]/             # dynamic segment
  [...slug]/          # catch-all
  [[...slug]]/        # optional catch-all
  @modal/             # parallel route slot
  (.)photo/           # intercepting route — same level
  _internal/          # private folder — never routable
```

**Layouts vs templates:** a layout preserves state and does NOT re-render on navigation within
its segment. A template remounts. Default to layout; reach for template only when you genuinely
need per-navigation state reset (e.g. an enter animation).

**⚠️ Layouts do not re-render on navigation.** This means you cannot read `searchParams` in a
layout, and auth checks in a layout are not re-evaluated per navigation. Never rely on a layout
for authorization — see _Security_ below.

---

### 2. Rendering & Caching — the Next 16 model

**The core idea:** dynamic by default, cached by explicit declaration.

```ts
// next.config.ts
const nextConfig = {
  cacheComponents: true, // opt into the Cache Components model
  reactCompiler: true, // stable in 16; not on by default (Babel adds build time)
};
export default nextConfig;
```

**`"use cache"`** ✅ — cache a page, layout, component, or function. The compiler generates the
cache key from the closure's inputs automatically:

```tsx
// Cache a whole function
async function getProducts(category: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(`products:${category}`);
  return db.product.findMany({ where: { category } });
}

// Cache a component — its output is cached, but it can still render dynamic children
async function ProductGrid({ category }: { category: string }) {
  "use cache";
  const products = await getProducts(category);
  return <Grid products={products} />;
}
```

**Partial Prerendering (PPR)** is now the natural consequence of this model, not a separate
flag: the static shell is prerendered and served from the edge/CDN instantly, while anything
inside a `<Suspense>` boundary that reads dynamic data streams in.

```tsx
export default async function Page() {
  return (
    <>
      <StaticHeader /> {/* prerendered, in the shell */}
      <Suspense fallback={<CartSkeleton />}>
        <Cart /> {/* reads cookies() → dynamic → streams in */}
      </Suspense>
    </>
  );
}
```

**Cache invalidation APIs — pick the right one:**

| API                              | Where                   | Semantics                                                                                | Use for                                                                        |
| -------------------------------- | ----------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `revalidateTag(tag, profile)` ✅ | Anywhere                | Stale-while-revalidate. **Profile is now required** — `'max'` is the recommended default | Content updates that tolerate eventual consistency (CMS webhooks, blog posts)  |
| `updateTag(tag)` ✅              | **Server Actions only** | **Read-your-writes** — expires and re-reads in the same request                          | Forms, settings, anything where the user must see their own change immediately |
| `refresh()` ✅                   | **Server Actions only** | Refreshes **uncached** data only; doesn't touch the cache                                | Notification counts, live metrics after an action                              |
| `revalidatePath(path)` ✅        | Anywhere                | Invalidates a route's cache                                                              | Broad invalidation when you don't have granular tags                           |
| `router.refresh()` ✅            | Client                  | Re-fetches the current route's RSC payload, preserves client state                       | Client-side triggered refresh                                                  |

```ts
// ⚠️ Deprecated in 16 — single-argument form
revalidateTag('posts');

// ✅ SWR behavior
revalidateTag('posts', 'max');
revalidateTag('products', { expire: 3600 });

// ✅ In a Server Action where the user must see their own edit immediately
'use server';
export async function updateProfile(data: Profile) {
  await db.user.update(...);
  updateTag(`user:${userId}`);   // read-your-writes
}
```

**`cacheLife` profiles:** built-ins are `'seconds' | 'minutes' | 'hours' | 'days' | 'weeks' |
'max'`. Define custom ones in `next.config.ts`. Recommendation: `'max'` for content that changes
via explicit invalidation, a time profile for content that drifts.

**Route segment config** (still available, per-route):

```ts
export const dynamic = 'force-static' | 'force-dynamic' | 'auto' | 'error';
export const revalidate = 3600;          // ISR window in seconds
export const runtime = 'nodejs' | 'edge';
export const fetchCache = 'default-cache' | 'force-no-store' | ...;
export const dynamicParams = true;       // allow params not in generateStaticParams
```

**Migration note:** if you're coming from Next 14, the mental flip is _stop reaching for
`{ cache: 'no-store' }`_. That was fighting a default that no longer exists. Now you reach for
`"use cache"` when you want caching.

---

### 3. `proxy.ts` (formerly middleware)

**What.** Runs before a request completes. Node.js runtime. One file at the project root (or
`src/`). This repository already uses `proxy.ts`.

```ts
// proxy.ts
import { NextResponse, type NextRequest } from "next/server";

export default function proxy(request: NextRequest) {
  const token = request.cookies.get("session")?.value;
  const isAuthPage = request.nextUrl.pathname.startsWith("/login");

  if (!token && !isAuthPage) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", request.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  // Exclude static assets — matching them is pure waste on every request
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|webp)$).*)"],
};
```

**What proxy is FOR:** redirects, rewrites, A/B splits, geo/locale routing, setting headers
(including CSP nonces), rate-limit gating, and **optimistic** auth checks.

**What proxy is NOT for:**

- ⛔ **Authorization as your only check.** Proxy runs before your route; it should do a cheap
  cookie-presence check to redirect early. The _actual_ authorization must happen in the data
  layer (see _Security_). The CVE-2025-29927 middleware-bypass vulnerability is the object
  lesson: a crafted header could skip middleware entirely. If middleware was your only gate, you
  were wide open.
- ⛔ Database queries or heavy computation — it runs on every matched request and adds latency to
  everything.
- ⛔ Session decryption on every request if you can avoid it.

**Migration codemod:** `npx @next/codemod@canary upgrade latest` renames the file and the
exported function.

---

### 4. Server Actions

**What.** Async functions marked `'use server'` that run on the server and can be called from
Client Components or used directly as a form `action`.

**The single most important thing to understand:** **a Server Action is a public HTTP endpoint.**
Next.js generates an ID for it and exposes it. The fact that you only _call_ it from an
authenticated page means nothing — anyone can POST to it directly.

```ts
"use server";
import { z } from "zod";
import { updateTag } from "next/cache";

const Schema = z.object({ postId: z.string().uuid(), title: z.string().min(1).max(200) });

export async function updatePost(formData: FormData) {
  // 1. AUTHENTICATE — every single action, no exceptions
  const session = await auth();
  if (!session) throw new Error("Unauthorized");

  // 2. VALIDATE — never trust the payload shape
  const parsed = Schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  // 3. AUTHORIZE — does THIS user own THIS resource?
  const post = await db.post.findUnique({ where: { id: parsed.data.postId } });
  if (post?.authorId !== session.user.id) throw new Error("Forbidden");

  // 4. Mutate
  await db.post.update({ where: { id: post.id }, data: { title: parsed.data.title } });

  // 5. Invalidate
  updateTag(`post:${post.id}`);
}
```

**Client-side integration:**

```tsx
"use client";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";

function SubmitButton() {
  const { pending } = useFormStatus(); // must be a CHILD of <form>, not a sibling
  return <button disabled={pending}>{pending ? "Saving…" : "Save"}</button>;
}

export function PostForm({ post }: { post: Post }) {
  const [state, action, isPending] = useActionState(updatePost, { error: null });
  return (
    <form action={action}>
      <input name="title" defaultValue={post.title} />
      <SubmitButton />
      {state.error && <p role="alert">{state.error}</p>}
    </form>
  );
}
```

**Actions vs Route Handlers — the decision:**

| Use Server Actions                                 | Use Route Handlers (`route.ts`)                     |
| -------------------------------------------------- | --------------------------------------------------- |
| Form submissions and mutations from your own UI    | Webhooks (Stripe, GitHub, CMS)                      |
| Progressive enhancement matters (works without JS) | Public/third-party API consumers                    |
| You want type-safe args without an API layer       | You need custom HTTP methods, headers, status codes |
| Same-origin only                                   | Mobile apps / external clients                      |
|                                                    | Streaming responses, file downloads, OG images      |

**Server Action limitations to know:**

- They are **sequential** by design — Next queues them to avoid race conditions on revalidation.
  Don't use them for parallel data fetching.
- Arguments and return values must be serializable.
- Not for reads. Use Server Components for reading data; Actions are for writes.
- `next-safe-action` or `zsa` are ✅ worth adopting for typed input/output, middleware, and
  consistent error shapes — the boilerplate above times fifty endpoints gets old.

---

### 5. Data Fetching Patterns

**The hierarchy, best to worst:**

```
1. Server Component awaits data directly              ← default, zero client cost
2. Server Component starts promises, passes to Suspense boundaries ← streaming
3. Server Action for mutations
4. Route Handler + TanStack Query for genuinely client-driven data (polling, infinite scroll)
5. useEffect + fetch                                  ← ⛔ never
```

**Request deduplication:** React's `cache()` dedupes identical calls within a single render pass,
so you can call `getUser()` in a layout and a page without two queries:

```ts
import { cache } from "react";
export const getUser = cache(async (id: string) => db.user.findUnique({ where: { id } }));
```

`fetch()` is deduped automatically within a request. Non-fetch data sources (Prisma, Drizzle) need
`cache()`.

**Preloading to kill waterfalls:**

```ts
export const preloadUser = (id: string) => { void getUser(id); };  // fire, don't await

// In a layout or a parent — starts the query before the child needs it
preloadUser(id);
return <Suspense><Profile id={id} /></Suspense>;
```

---

### 6. Metadata & SEO

```tsx
// Static
export const metadata: Metadata = {
  title: { default: "Acme", template: "%s | Acme" },
  description: "…",
  metadataBase: new URL("https://acme.com"), // REQUIRED for correct absolute OG URLs
  alternates: { canonical: "/", languages: { "en-US": "/en", "de-DE": "/de" } },
  openGraph: { type: "website", siteName: "Acme", images: ["/og.png"] },
  twitter: { card: "summary_large_image" },
  robots: { index: true, follow: true },
};

// Dynamic — runs on the server, deduped with the page's own fetch
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params; // async in Next 16
  const post = await getPost(slug); // deduped via cache()
  if (!post) return { title: "Not found" };
  return {
    title: post.title,
    description: post.excerpt,
    openGraph: { images: [{ url: post.image, width: 1200, height: 630 }] },
  };
}
```

**File-based metadata** ✅ — prefer these over manual tags: `app/icon.png`, `app/apple-icon.png`,
`app/opengraph-image.tsx`, `app/sitemap.ts`, `app/robots.ts`, `app/manifest.ts`.

**Dynamic OG images** with `next/og`:

```tsx
// app/blog/[slug]/opengraph-image.tsx
import { ImageResponse } from "next/og";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }) {
  const post = await getPost((await params).slug);
  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          fontSize: 64,
          background: "#fff",
          width: "100%",
          height: "100%",
          padding: 80,
        }}
      >
        {post.title}
      </div>
    ),
    size
  );
}
```

**SEO checklist:** one `<h1>` per page, `metadataBase` set, canonical URLs, `sitemap.ts` with
`lastModified`, JSON-LD structured data via a `<script type="application/ld+json">`, and
`generateStaticParams` for content routes so they prerender.

---

### 7. Image Optimization

**Next 16 default changes you must know:**

| Setting                          | Old           | New in 16                                                      |
| -------------------------------- | ------------- | -------------------------------------------------------------- |
| `images.minimumCacheTTL`         | 60s           | **4 hours** (14400s)                                           |
| `images.qualities`               | `[1..100]`    | **`[75]`** — `quality` is coerced to the nearest allowed value |
| `images.imageSizes`              | included `16` | `16` removed                                                   |
| `images.maximumRedirects`        | unlimited     | **3**                                                          |
| `images.dangerouslyAllowLocalIP` | n/a           | **blocks local IPs by default**                                |
| Local `src` with query strings   | allowed       | **requires `images.localPatterns`** (enumeration-attack fix)   |
| `images.domains`                 | ✅            | ⚠️ deprecated → use `remotePatterns`                           |

```tsx
// Above the fold — priority disables lazy loading and preloads. This directly moves LCP.
<Image src={hero} alt="" priority width={1200} height={600} />

// Fill + sizes for responsive containers. Getting `sizes` wrong is the most common
// next/image mistake — without it the browser downloads the largest candidate.
<div className="relative aspect-video">
  <Image src={url} alt="" fill sizes="(max-width: 768px) 100vw, 50vw" className="object-cover" />
</div>

// Blur placeholder — static imports get it free; remote images need a generated blurDataURL
<Image src={photo} alt="" placeholder="blur" />
```

**Rules:**

- Always set `width`/`height` (or `fill` + a sized container). This is what prevents CLS.
- `priority` on exactly one image: the LCP element. More than one and you're competing for
  bandwidth.
- Always set `sizes` with `fill`.
- Use `remotePatterns`, never `domains`.
- `alt=""` for decorative images (correct), never omit the attribute.

---

### 8. Authentication

**The layered model** — this is the architecture, not a library recommendation:

```
proxy.ts        → cheap cookie-presence check, redirect unauthenticated users early (optimistic)
Layout/Page     → session read for UI (show the right nav)
Data Access Layer → ✅ THE ACTUAL AUTHORIZATION. Every query checks the caller.
```

**The Data Access Layer pattern** ✅ — Next.js's own recommended approach and the thing that
makes the CVE-2025-29927 class of bug non-exploitable:

```ts
// lib/dal.ts
import "server-only";
import { cache } from "react";

export const verifySession = cache(async () => {
  const cookie = (await cookies()).get("session")?.value;
  const session = await decrypt(cookie);
  if (!session?.userId) redirect("/login");
  return { userId: session.userId, role: session.role };
});

// Every data function goes through it — no exceptions
export const getUserPosts = cache(async () => {
  const { userId } = await verifySession();
  return db.post.findMany({
    where: { authorId: userId }, // scoped at the query level
    select: { id: true, title: true }, // explicit select — never `include: all`
  });
});
```

**Why `select` matters:** anything returned from a Server Component and passed to a Client
Component ends up in the RSC payload, visible in the browser. `select` is your DTO layer.

**Library choice in 2026:**

| Library                      | Best for                                    | Notes                                                                   |
| ---------------------------- | ------------------------------------------- | ----------------------------------------------------------------------- |
| **Better Auth** ✅           | New projects, self-hosted, TypeScript-first | Fastest-growing; own your DB, great plugin story (2FA, orgs, passkeys)  |
| **Auth.js (NextAuth v5)** ✅ | Many OAuth providers, established projects  | Mature, huge provider list; App Router support is solid                 |
| **Clerk** ✅                 | Ship fast, don't want to own auth           | Managed, excellent DX, costs money at scale                             |
| **Supabase Auth** ✅         | Already using Supabase                      | RLS integration is the real value                                       |
| **Lucia**                    | ⚠️                                          | Deprecated as a library; now a _learning resource_ for rolling your own |

**Cookie settings — non-negotiable:**

```ts
(await cookies()).set("session", token, {
  httpOnly: true, // JS cannot read it → XSS can't steal it
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax", // 'strict' breaks OAuth redirects
  path: "/",
  maxAge: 60 * 60 * 24 * 7,
});
```

---

### 9. Internationalization

This repository uses `next-intl` ✅ — the mainstream choice for App Router i18n.

```
app/
  [locale]/
    layout.tsx
    page.tsx
i18n/
  routing.ts        # locales, defaultLocale, pathnames
  request.ts        # per-request config
messages/
  en.json
  de.json
```

```tsx
// Server Component — no client bundle cost for translations
import { getTranslations } from "next-intl/server";
const t = await getTranslations("HomePage");
return <h1>{t("title")}</h1>;

// Client Component
("use client");
import { useTranslations } from "next-intl";
const t = useTranslations("HomePage");
```

**Practices:**

- Prefer server-side translation. Sending all messages to the client is a bundle cost that grows
  with your locale count. Scope client messages with `NextIntlClientProvider` per subtree.
- `generateStaticParams` over locales so each locale prerenders.
- Set `hreflang` via `alternates.languages` in metadata.
- Use ICU message format for plurals and gender — do not concatenate translated fragments.
- Type your message keys (`next-intl` supports this via a global type declaration) so a typo is
  a compile error.
- **RTL**: use CSS logical properties (`margin-inline-start`, not `margin-left`) so RTL works
  without a second stylesheet. See [05 — CSS](./05-css.md).

---

### 10. Runtimes & Deployment

**Node.js runtime** ✅ — the default and the right choice for almost everything in Next 16. Full
Node API, all npm packages, no size cap.

**Edge runtime** 🟡 — narrower Web-standard API subset, small size cap, no native Node modules,
and DB access from the edge is often _slower_ than from a region near your database (you save
latency to the user but pay it back per query). Use edge for: geolocation logic, A/B assignment,
lightweight redirects, streaming AI proxies. Don't use it as a default.

> Note: `proxy.ts` runs on **Node.js only**. If you need edge middleware, you must keep the
> deprecated `middleware.ts`.

**Deployment targets:**

| Target                  | Notes                                                                                                          |
| ----------------------- | -------------------------------------------------------------------------------------------------------------- |
| **Vercel** ✅           | Zero-config, all features work, ISR/PPR/image optimization native. The reference platform                      |
| **Self-host (Node)** ✅ | `output: 'standalone'` + Docker. Fully supported. You own ISR cache config, image optimization, and scaling    |
| **OpenNext** ✅         | Adapter for AWS/Cloudflare. Mature; check feature parity for PPR                                               |
| **Static export** 🟡    | `output: 'export'` — no SSR, no Server Actions, no ISR, no image optimization. Only for genuinely static sites |

**Self-hosting checklist:** `output: 'standalone'`, a shared cache handler
(`cacheHandler` in config, backed by Redis) if you run multiple instances — otherwise ISR is
inconsistent across pods — a CDN in front, and `sharp` installed for image optimization.

---

## Best Practices

- ✅ `cacheComponents: true` + explicit `"use cache"`. Stop fighting implicit caching.
- ✅ Server Components by default; `"use client"` at the leaves.
- ✅ A Data Access Layer with `import 'server-only'` and authorization on every query.
- ✅ `loading.tsx` on every slow route — it's a one-file streaming win.
- ✅ `Promise.all` or promise-passing instead of sequential `await`s.
- ✅ `cache()` around non-fetch data functions for request deduplication.
- ✅ Validate env vars at boot (`@t3-oss/env-nextjs` ✅ — enforces the server/client split).
- ✅ `generateStaticParams` for content routes.
- ✅ `next/image` with explicit dimensions and correct `sizes`.
- ✅ `next/font` — self-hosts fonts, eliminates a render-blocking request and layout shift.
- ✅ `@next/bundle-analyzer` in CI with a size budget.
- ✅ `typedRoutes: true` for compile-time-checked `<Link href>`.

---

## Anti-patterns

| Anti-pattern                                       | Why                                                     | Fix                                             |
| -------------------------------------------------- | ------------------------------------------------------- | ----------------------------------------------- |
| ⛔ Authorization only in `proxy.ts`                | Bypassable (CVE-2025-29927 class); layouts don't re-run | Authorize in the Data Access Layer              |
| ⛔ Server Action without authn/authz/validation    | It's a public endpoint                                  | The 5-step pattern above                        |
| ⛔ Passing whole DB records to Client Components   | Password hashes and internal fields ship to the browser | Explicit `select` / DTO                         |
| ⛔ `"use client"` in the root layout               | Ships the entire app                                    | Push to leaves                                  |
| ⛔ Secrets in `NEXT_PUBLIC_*`                      | Inlined into the client bundle, publicly readable       | Server-only env + `server-only`                 |
| ⛔ Sequential `await`s in a page                   | Waterfall                                               | `Promise.all` / pass promises to Suspense       |
| ⛔ Sync `params` / `cookies()`                     | Removed in Next 16                                      | `await` them                                    |
| ⚠️ `middleware.ts` in Next 16                      | Deprecated                                              | Rename to `proxy.ts` (codemod available)        |
| ⚠️ `images.domains`                                | Deprecated, weaker security                             | `images.remotePatterns`                         |
| ⚠️ `revalidateTag(tag)` single-arg                 | Deprecated                                              | `revalidateTag(tag, 'max')` or `updateTag(tag)` |
| ⚠️ Fetching in a Client Component with `useEffect` | Waterfall, no cache                                     | Server Component or TanStack Query              |
| ⚠️ Heavy work in `proxy.ts`                        | Latency on every request                                | Move to the route                               |
| ⚠️ Edge runtime by default                         | Often slower for DB-backed pages                        | Node.js runtime unless you have a reason        |

---

## Architecture

**A production App Router structure:**

```
app/
  (marketing)/           # public — route group, no URL impact
    layout.tsx
    page.tsx
  (app)/                 # authenticated
    layout.tsx           # session read for UI only
    dashboard/
      page.tsx
      loading.tsx
      error.tsx
  api/
    webhooks/stripe/route.ts     # webhooks are Route Handlers, not Actions
  layout.tsx
  opengraph-image.tsx
  sitemap.ts
  robots.ts

features/                # the real code lives here, not in app/
  billing/
    components/
    actions.ts           # 'use server'
    queries.ts           # 'server-only', goes through the DAL
    schemas.ts           # zod — single source of truth for types
    index.ts             # public surface

components/ui/           # shadcn/ui primitives
lib/
  dal.ts                 # verifySession + authorized data functions
  env.ts                 # validated environment
  db.ts                  # 'server-only'
proxy.ts
```

**The principle:** `app/` contains routing, and nothing else of substance. A `page.tsx` should be
~20 lines that composes feature components. This keeps your business logic testable without a
framework and makes an eventual framework migration survivable.

**Route Handlers vs Server Actions vs tRPC:**

- Internal mutations from your own UI → Server Actions.
- External/public API → Route Handlers.
- Large TypeScript monorepo with a separate client (mobile, another app) → tRPC still earns its
  place; Server Actions do not replace it for non-web clients.

---

## Performance

**The levers, in order of typical impact:**

1. **Server-render and stream.** `loading.tsx` + Suspense boundaries. Biggest LCP/TTFB win.
2. **Kill data waterfalls.** Parallel fetches, preloading, `cache()` dedup.
3. **Cache correctly.** `"use cache"` + `cacheLife` on anything that isn't per-user.
4. **`generateStaticParams`** so content routes prerender.
5. **Shrink the client bundle.** `"use client"` at leaves, `next/dynamic` for heavy widgets,
   `optimizePackageImports` for icon/util libraries.
6. **`next/font`** — removes a render-blocking network request and font-swap CLS.
7. **`next/image`** with `priority` on the LCP image and correct `sizes`.
8. **Enable `reactCompiler`** once you've measured the build-time cost is acceptable.

```ts
// next.config.ts — the config lines with the best ratio
const nextConfig = {
  cacheComponents: true,
  reactCompiler: true,
  experimental: {
    optimizePackageImports: ["lucide-react", "date-fns", "@radix-ui/react-icons"],
    turbopackFileSystemCacheForDev: true, // beta — much faster restarts on big repos
  },
  images: { remotePatterns: [{ protocol: "https", hostname: "cdn.example.com" }] },
  poweredByHeader: false,
};
```

**Measure:** `@next/bundle-analyzer`, `next build` output (route-by-route First Load JS),
Vercel Speed Insights or `web-vitals` → your analytics, and Lighthouse CI in the PR pipeline.

**Next.js DevTools MCP** ✅ (new in 16) — exposes routing/caching/rendering context and unified
browser+server logs to AI agents for debugging. Worth enabling if you use AI tooling.

---

## Security

Full treatment in [09 — Security](./09-security.md). Next.js-specific:

**Environment variables.** `NEXT_PUBLIC_*` is **inlined into the client bundle at build time**.
It is not a secret, it is a published constant. Everything else is server-only. Validate both
with a schema that enforces the split:

```ts
// lib/env.ts — @t3-oss/env-nextjs makes leakage a build error
export const env = createEnv({
  server: { DATABASE_URL: z.string().url(), STRIPE_SECRET_KEY: z.string().min(1) },
  client: { NEXT_PUBLIC_APP_URL: z.string().url() },
  runtimeEnv: {
    /* ... */
  },
});
```

**Content Security Policy with a nonce**, set in `proxy.ts`:

```ts
const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
const csp = [
  `default-src 'self'`,
  `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`,
  `style-src 'self' 'unsafe-inline'`, // Tailwind/styled-jsx need this today
  `img-src 'self' blob: data:`,
  `frame-ancestors 'none'`,
  `object-src 'none'`,
  `base-uri 'self'`,
].join("; ");

const headers = new Headers(request.headers);
headers.set("x-nonce", nonce);
const res = NextResponse.next({ request: { headers } });
res.headers.set("Content-Security-Policy", csp);
```

**Keep Next.js patched.** CVE-2025-29927 (middleware auth bypass via a crafted internal header)
is the reason "defense in depth" is not optional advice here. Subscribe to the Next.js security
advisories and treat framework patches as urgent.

**Other essentials:**

- `import 'server-only'` in every module touching secrets or the DB.
- Server Actions: authn + authz + validation, every time.
- Explicit `select` on every query that feeds a Client Component.
- Security headers: `X-Frame-Options`/`frame-ancestors`, `Strict-Transport-Security`,
  `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`.
- Rate-limit Server Actions and Route Handlers (`@upstash/ratelimit` ✅).
- `poweredByHeader: false`.

---

## Accessibility

- **Announce route changes.** Next.js does move focus on navigation, but verify with a screen
  reader — SPAs routinely regress here.
- **`loading.tsx` skeletons need `role="status"` and an `aria-label`**, otherwise the loading
  state is silent to assistive tech.
- **`error.tsx`** should render a focusable heading and move focus to it.
- **`<Link>` prefetch** doesn't affect a11y, but ensure link text is descriptive — "click here"
  fails in a screen reader's link list.
- Skip-to-content link in the root layout.

---

## Examples

**Route Handler for a Stripe webhook** — signature verification is the whole point:

```ts
// app/api/webhooks/stripe/route.ts
import { headers } from "next/headers";
import Stripe from "stripe";

export async function POST(req: Request) {
  const body = await req.text(); // RAW body, not json()
  const sig = (await headers()).get("stripe-signature");
  if (!sig) return new Response("Missing signature", { status: 400 });

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, sig, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch {
    return new Response("Invalid signature", { status: 400 }); // never process unverified
  }

  // Idempotency — webhooks WILL be delivered more than once
  const seen = await db.webhookEvent.findUnique({ where: { id: event.id } });
  if (seen) return new Response("ok");
  await db.webhookEvent.create({ data: { id: event.id } });

  switch (event.type) {
    case "checkout.session.completed":
      await fulfillOrder(event.data.object);
      break;
  }
  return new Response("ok");
}
```

**Streaming a dashboard with independent boundaries:**

```tsx
export default async function Dashboard() {
  // No awaits at the top — the shell renders immediately
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <Suspense fallback={<Card.Skeleton />}>
        <Revenue />
      </Suspense>
      <Suspense fallback={<Card.Skeleton />}>
        <ActiveUsers />
      </Suspense>
      <Suspense fallback={<Table.Skeleton rows={10} />}>
        <RecentOrders />
      </Suspense>
    </div>
  );
}

async function Revenue() {
  "use cache";
  cacheLife("minutes");
  cacheTag("revenue");
  const data = await getRevenue();
  return <Card title="Revenue" value={data.total} />;
}
```

---

## Production Example

**Cal.com** (open source, Next.js App Router, large scale) — worth reading for: a real monorepo
layout (`apps/web`, `packages/features`, `packages/ui`), tRPC + Server Actions coexisting,
i18n at scale, and a genuinely complex permissions model implemented in the data layer rather
than in middleware.

**Dub.co** — the reference for a modern link/analytics product on Next.js: edge usage where it
genuinely helps (redirects), Tinybird for analytics, and a clean separation between the
marketing site and the app in route groups.

**Vercel's own `vercel/commerce` and the Next.js `examples/` directory** are the canonical
sources for boundary placement and caching patterns — and they're updated with each release,
unlike blog posts.

**Payload CMS 3.x** ships _inside_ a Next.js app (`/app/(payload)`) rather than as a separate
server — an interesting architectural demonstration of how far the App Router can be pushed as a
full-stack platform.

---

## Interview Notes

**Q: Explain the Next.js 16 caching model vs Next 14.**
Next 14: `fetch` cached by default (opt-out with `no-store`), which caused widespread staleness
confusion. Next 16 with Cache Components: dynamic by default, opt-in with `"use cache"` +
`cacheLife`/`cacheTag`. PPR is the natural result: static shell + streamed dynamic holes.

**Q: When would you use `updateTag` vs `revalidateTag`?**
`updateTag` in a Server Action when the user must immediately see their own write
(read-your-writes). `revalidateTag(tag, 'max')` for SWR — serve stale, revalidate in background —
which is right for CMS content.

**Q: Why is auth in middleware/proxy insufficient?**
It's an optimistic check, it's bypassable (CVE-2025-29927), it doesn't run on every data access,
and layouts don't re-render on navigation. Authorization belongs in the data layer, next to the
query.

**Q: What actually crosses the RSC boundary?**
Serialized props in the RSC payload — visible in the browser. So a Server Component passing a
full user record to a Client Component leaks every field. Hence explicit `select`.

**Q: Server Actions vs Route Handlers?**
Actions: internal mutations, progressive enhancement, type-safe args, same-origin. Handlers:
webhooks, public APIs, custom HTTP semantics, external clients. Both need the same security
discipline.

**Q: How do you eliminate a waterfall in an App Router page?**
Don't await sequentially. Either `Promise.all`, or don't await at the top at all — start the
promises, pass them into Suspense-wrapped children so each resolves independently. Add `preload`
in a parent. Use `cache()` to dedupe.

**Q: Edge vs Node runtime?**
Node is the default and usually correct. Edge trades a limited API surface and a size cap for
lower TTFB on lightweight logic — but if the route hits a database in one region, edge often
makes it slower. In Next 16, `proxy.ts` is Node-only.

---

## Checklist

**Architecture**

- [ ] `app/` contains routing only; logic lives in `features/`
- [ ] Data Access Layer with `import 'server-only'`
- [ ] `"use client"` at leaves; verified in the bundle analyzer
- [ ] Route groups separate public/authenticated concerns
- [ ] Every parallel route slot has a `default.js` (required in 16)

**Caching**

- [ ] `cacheComponents: true`
- [ ] `"use cache"` + `cacheLife` + `cacheTag` on cacheable work
- [ ] `updateTag` in Actions where read-your-writes is needed
- [ ] No deprecated single-arg `revalidateTag`

**Performance**

- [ ] `loading.tsx` on every slow route
- [ ] Suspense per independent region
- [ ] No sequential `await`s
- [ ] `generateStaticParams` on content routes
- [ ] `next/font` + `next/image` with `priority` and `sizes`
- [ ] Bundle analyzed; First Load JS budget enforced in CI

**Security**

- [ ] Authorization in the DAL, not proxy
- [ ] Every Server Action: authn → validate → authz → mutate → invalidate
- [ ] Explicit `select` on queries feeding Client Components
- [ ] No secrets in `NEXT_PUBLIC_*`; env validated at boot
- [ ] CSP with nonce set in `proxy.ts`
- [ ] Security headers configured
- [ ] Rate limiting on mutations
- [ ] Next.js version current (security advisories monitored)

**Migration to 16**

- [ ] `middleware.ts` → `proxy.ts`
- [ ] All `params`/`searchParams`/`cookies()`/`headers()` awaited
- [ ] `images.domains` → `remotePatterns`
- [ ] `next lint` replaced with direct ESLint/Biome invocation
- [ ] `serverRuntimeConfig`/`publicRuntimeConfig` replaced with env vars

---

## References

**Official**

- [Next.js Docs](https://nextjs.org/docs)
- [Next.js 16 release](https://nextjs.org/blog/next-16)
- [Upgrading: Version 16](https://nextjs.org/docs/app/guides/upgrading/version-16)
- [Cache Components](https://nextjs.org/docs/app/api-reference/config/next-config-js/cacheComponents)
- [Renaming Middleware to Proxy](https://nextjs.org/docs/messages/middleware-to-proxy)
- [Authentication guide](https://nextjs.org/docs/app/guides/authentication) — the DAL pattern
- [Security in Next.js (Sebastian Markbåge)](https://nextjs.org/blog/security-nextjs-server-components-actions)
- [Turbopack in 16.2](https://nextjs.org/blog/next-16-2-turbopack) · [16.3](https://nextjs.org/blog/next-16-3-turbopack)

**RFCs & Discussions**

- [Build Adapters RFC](https://github.com/vercel/next.js/discussions/77740)
- [vercel/next.js Discussions](https://github.com/vercel/next.js/discussions)

**Production Repos**

- [cal.com](https://github.com/calcom/cal.com) · [dubinc/dub](https://github.com/dubinc/dub)
- [vercel/commerce](https://github.com/vercel/commerce) · [Next.js examples](https://github.com/vercel/next.js/tree/canary/examples)
- [payloadcms/payload](https://github.com/payloadcms/payload)

**Practitioners**

- [Lee Robinson](https://leerob.com/) — Next.js/Vercel perspective
- [Delba Oliveira](https://delba.dev/) — Next.js docs team
- [Sebastian Markbåge](https://github.com/sebmarkbage) — RSC architecture
