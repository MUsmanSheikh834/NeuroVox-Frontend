# 02 — TypeScript

> Strictness, the type-level language, and how to keep a 500k-line codebase type-checking in
> under a minute.

**Status:** Verified July 2026. TypeScript **7.0 (native Go port) shipped GA on 8 July 2026**;
5.9/6.x remain the widely-deployed versions.

---

## Overview

**The 2026 landscape shift.** TypeScript 7.0 is a native Go port of the compiler (`tsgo`),
delivering roughly **8–12× faster full builds** and dramatically faster editor responsiveness
via shared-memory multithreading. TypeScript 6.x is the JS-based bridge release that aligns
behavior and deprecations with 7.0.

Practical migration guidance:

| Situation                                                                         | Do                                                                                                                                     |
| --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| New project, July 2026+                                                           | Start on **TS 7.0** ✅                                                                                                                 |
| Existing project                                                                  | Move to **6.x first** (it warns on everything 7.0 removes), then 7.0                                                                   |
| You depend on the compiler API (custom transformers, ts-morph, some ESLint rules) | ⚠️ Wait — the stable programmatic API lands in **7.1**, not 7.0. Keep 5.9/6.x for tooling, or run `tsgo` only for `tsc --noEmit` in CI |
| Monorepo with project references                                                  | 7.0 is where you get the biggest win — this is the primary pain point it solves                                                        |

A pragmatic hybrid many teams run today: `tsgo --noEmit` for fast CI type-checking and local
editor, with the JS compiler retained wherever a plugin still requires it.

**The philosophy that matters more than any version:** TypeScript's job is to make illegal
states unrepresentable. If your types merely describe what the code already does, you have
documentation. If they make bad code fail to compile, you have a safety system.

---

## Core Concepts

### 1. Strictness — the non-negotiable baseline

**`strict: true` is not optional.** ✅ Every flag it enables catches a class of production bug.
Beyond `strict`, these are the flags that pay for themselves:

```jsonc
{
  "compilerOptions": {
    "strict": true,

    // Beyond strict — enable these deliberately
    "noUncheckedIndexedAccess": true, // arr[0] is T | undefined. THE highest-value non-strict flag
    "exactOptionalPropertyTypes": true, // { a?: string } ≠ { a: undefined }
    "noImplicitOverride": true, // must write `override`
    "noFallthroughCasesInSwitch": true,
    "noImplicitReturns": true,
    "noPropertyAccessFromIndexSignature": true, // forces obj["key"] for index signatures
    "verbatimModuleSyntax": true, // import type is explicit; no surprise elision
    "isolatedModules": true, // required for esbuild/swc/Turbopack correctness
    "erasableSyntaxOnly": true, // TS 5.8+: bans enums/namespaces/param props so Node can strip types natively

    "target": "ES2022",
    "module": "preserve", // TS 5.4+: the right answer for bundler-based apps
    "moduleResolution": "bundler",
    "skipLibCheck": true, // pragmatic: don't type-check node_modules
    "moduleDetection": "force",
  },
}
```

**`noUncheckedIndexedAccess` deserves special attention.** Without it, TypeScript lies:

```ts
const users: User[] = [];
const first = users[0]; // typed User — but it's actually undefined at runtime
first.name; // 💥 TypeError in production, zero compile errors

// With the flag: first is User | undefined, and you're forced to handle it
```

It is noisy to turn on in an existing codebase. Turn it on anyway; the noise _is_ the bug list.

**`skipLibCheck: true` is a deliberate tradeoff.** You give up type-checking `.d.ts` files in
`node_modules` in exchange for a large build-time win and immunity to broken third-party types.
Essentially every large codebase runs it. It is ✅ despite feeling like cheating.

---

### 2. `any` vs `unknown` vs `never`

| Type      | Meaning                                  | Use when                                                                            |
| --------- | ---------------------------------------- | ----------------------------------------------------------------------------------- |
| `any`     | Turn off the type system here            | ⛔ Almost never. Each `any` is a hole that propagates                               |
| `unknown` | I don't know this yet; narrow before use | ✅ All external input: API responses, `JSON.parse`, `catch` bindings, `postMessage` |
| `never`   | This cannot happen                       | ✅ Exhaustiveness checks, impossible branches, functions that always throw          |

```ts
// Exhaustiveness: adding a variant becomes a COMPILE error, not a runtime surprise
function assertNever(x: never): never {
  throw new Error(`Unhandled variant: ${JSON.stringify(x)}`);
}

switch (action.type) {
  case "add":
    return add(action);
  case "remove":
    return remove(action);
  default:
    return assertNever(action); // 💥 compile error if a case is added
}
```

Enable `useUnknownInCatchVariables` (included in `strict`) — `catch (e)` gives you `unknown`,
forcing you to narrow before assuming `e.message` exists.

**When `any` is genuinely acceptable:** in a generic _constraint_ position where the value is
never read (`extends (...args: any[]) => any`), and as a deliberate, commented escape hatch with
a TODO. Prefer `@ts-expect-error` over `@ts-ignore` — it errors when the underlying problem is
fixed, so it self-cleans.

---

### 3. Generics

**The rule:** a generic parameter must appear at least **twice** — once to receive information,
once to use it. If it appears once, you want `unknown` or a union, not a generic.

```ts
// USELESS generic — T appears once; this is just (x: unknown) => void
function log<T>(x: T): void {}

// USEFUL — T links input to output
function first<T>(arr: readonly T[]): T | undefined {
  return arr[0];
}

// USEFUL — constrains and preserves the literal key type
function pick<T extends object, K extends keyof T>(obj: T, keys: readonly K[]): Pick<T, K> {
  return Object.fromEntries(keys.map((k) => [k, obj[k]])) as Pick<T, K>;
}
```

**`const` type parameters** (TS 5.0+) ✅ — preserve literal types without forcing callers to
write `as const`:

```ts
declare function route<const T extends readonly string[]>(paths: T): T;
route(["/a", "/b"]); // readonly ["/a", "/b"] — not string[]
```

**`satisfies`** (TS 4.9+) ✅ — validate against a type while keeping the narrow inferred type.
This is one of the highest-value operators in modern TS:

```ts
// `as` LOSES information and permits lies
const config1 = { host: "localhost", port: 3000 } as Config;
config1.port; // number — literal 3000 lost

// `: Config` also widens
const config2: Config = { host: "localhost", port: 3000 };
config2.port; // number

// `satisfies` validates AND preserves
const config = { host: "localhost", port: 3000 } satisfies Config;
config.port; // 3000 — literal preserved, and a typo in a key is still a compile error
```

---

### 4. Utility Types — know these by heart

```ts
Partial<T>; // all props optional
Required<T>; // all props required
Readonly<T>; // all props readonly (shallow!)
Pick<T, K>; // subset by key
Omit<T, K>; // T minus keys K  ⚠️ Omit does NOT check that K exists on T
Record<K, V>; // map type
Exclude<T, U>; // remove members from union T
Extract<T, U>; // keep members of union T assignable to U
NonNullable<T>; // Exclude<T, null | undefined>
ReturnType<F>; // return type of function type F
Parameters<F>; // tuple of parameter types
Awaited<T>; // recursively unwrap Promise
InstanceType<C>; // instance type of a constructor
NoInfer<T>; // TS 5.4+: block a position from participating in inference
```

**`Omit`'s trap** — it silently accepts keys that don't exist, so a rename leaves dead code:

```ts
type User = { id: string; name: string };
type A = Omit<User, "nmae">; // no error! typo survives silently

// Safer, self-documenting version — put this in your shared types
type StrictOmit<T, K extends keyof T> = Omit<T, K>;
type B = StrictOmit<User, "nmae">; // ✅ compile error
```

**`NoInfer<T>`** ✅ — fixes the classic "default value widens my generic" problem:

```ts
declare function createSelect<T extends string>(
  options: T[],
  defaultValue?: NoInfer<T> // without NoInfer, passing an unlisted default silently widens T
): void;
createSelect(["a", "b"], "c"); // ✅ error, as it should be
```

---

### 5. Conditional Types & `infer`

**What.** `T extends U ? X : Y` — a type-level ternary. `infer` captures a type in the `extends`
clause and binds it as a variable.

```ts
type Awaited2<T> = T extends Promise<infer U> ? Awaited2<U> : T;
type ElementOf<T> = T extends readonly (infer U)[] ? U : never;
type Last<T extends readonly unknown[]> = T extends readonly [...unknown[], infer L] ? L : never;
```

**Distributive conditional types — the rule that trips everyone up.** When the checked type is a
_naked_ type parameter, the conditional distributes over union members:

```ts
type ToArray<T> = T extends any ? T[] : never;
type A = ToArray<string | number>; // string[] | number[]   (distributed)

// Wrap in a tuple to STOP distribution
type ToArrayNoDist<T> = [T] extends [any] ? T[] : never;
type B = ToArrayNoDist<string | number>; // (string | number)[]
```

This is exactly how `Exclude` works — and why `Exclude<string | number, string>` gives `number`.

**Practical conditional types you'll actually write:**

```ts
// Deep readonly (the built-in Readonly is shallow)
type DeepReadonly<T> = T extends (infer U)[]
  ? readonly DeepReadonly<U>[]
  : T extends object
    ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
    : T;

// Dot-notation paths into a nested object — powers type-safe i18n and form libraries
type Path<T, Prefix extends string = ""> = T extends object
  ? {
      [K in keyof T & string]: T[K] extends object
        ? `${Prefix}${K}` | Path<T[K], `${Prefix}${K}.`>
        : `${Prefix}${K}`;
    }[keyof T & string]
  : never;

type Keys = Path<{ user: { name: string; address: { city: string } } }>;
// "user" | "user.name" | "user.address" | "user.address.city"
```

⚠️ **Cost warning:** recursive conditional types like `Path` are exactly what makes IDEs slow.
See _Compiler Performance_ below.

---

### 6. Mapped Types & Key Remapping

```ts
// Basic mapping
type Optional<T> = { [K in keyof T]?: T[K] };

// Key remapping with `as` (TS 4.1+) — this is where mapped types get powerful
type Getters<T> = {
  [K in keyof T as `get${Capitalize<string & K>}`]: () => T[K];
};
type G = Getters<{ name: string; age: number }>;
// { getName: () => string; getAge: () => number }

// Filter keys by value type — map unwanted keys to `never` to remove them
type PickByType<T, V> = {
  [K in keyof T as T[K] extends V ? K : never]: T[K];
};
type Fns = PickByType<{ a: string; b: () => void }, Function>; // { b: () => void }

// Modifier manipulation: + and - add/remove readonly and ?
type Mutable<T> = { -readonly [K in keyof T]: T[K] };
type Concrete<T> = { [K in keyof T]-?: T[K] };
```

**Template literal types** ✅ — real type-level string manipulation:

```ts
type HttpMethod = "GET" | "POST" | "PUT" | "DELETE";
type Route = `/${string}`;
type Endpoint = `${HttpMethod} ${Route}`; // "GET /users" is valid, "FETCH /users" is not

// Extract params from a route string — this is how TanStack Router / Next typed routes work
type ExtractParams<T extends string> = T extends `${string}:${infer P}/${infer Rest}`
  ? P | ExtractParams<Rest>
  : T extends `${string}:${infer P}`
    ? P
    : never;

type P = ExtractParams<"/users/:userId/posts/:postId">; // "userId" | "postId"
```

---

### 7. Discriminated Unions — the most important pattern in the language

**What.** A union of object types sharing a literal-typed discriminant property. TypeScript
narrows the whole object when you check that one property.

**Why.** This is the tool for making illegal states unrepresentable. It replaces the
"boolean soup" that causes most UI state bugs.

```ts
// ❌ 2^3 = 8 states, of which only 4 are legal. `data` and `error` can both be set.
type BadState = { isLoading: boolean; data?: User; error?: Error };

// ✅ Exactly 4 states, all legal, all exhaustively checkable
type RequestState<T> =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; data: T }
  | { status: 'error'; error: Error };

function render(state: RequestState<User>) {
  switch (state.status) {
    case 'idle':    return <Idle />;
    case 'loading': return <Spinner />;
    case 'success': return <Profile user={state.data} />;  // data is guaranteed present
    case 'error':   return <ErrorView error={state.error} />;
    default:        return assertNever(state);
  }
}
```

**Where to reach for this in real apps:** async state, form field types, notification/event
payloads, feature-flag variants, API responses, Redux/reducer actions, WebSocket messages.

**Result types** — model expected failure as a value rather than an exception:

```ts
type Result<T, E = Error> = { ok: true; value: T } | { ok: false; error: E };

const r = await getUser(id);
if (!r.ok) return renderError(r.error);
use(r.value); // narrowed
```

🟡 Don't apply `Result` universally — it adds ceremony. Use it at boundaries where failure is a
normal, expected outcome (validation, parsing, external API calls) and let exceptions handle
genuinely exceptional conditions.

---

### 8. Type Predicates, Assertion Functions, and Branded Types

```ts
// Type predicate — narrows the caller's variable
function isUser(x: unknown): x is User {
  return typeof x === "object" && x !== null && "id" in x;
}

// TS 5.5+ INFERS predicates from simple returns — often you don't need to write them
const isDefined = <T>(x: T | undefined): x is T => x !== undefined;
const nums = [1, undefined, 3].filter(isDefined); // number[]

// Assertion function — narrows by throwing. Note: requires an explicit type annotation
// on the variable holding it if declared as a const arrow function.
function assertIsUser(x: unknown): asserts x is User {
  if (!isUser(x)) throw new TypeError("Not a User");
}
```

**Branded (nominal) types** ✅ — TypeScript is structural, so `UserId` and `PostId` are both
`string` and freely interchangeable. Brands fix that:

```ts
declare const brand: unique symbol;
type Brand<T, B> = T & { readonly [brand]: B };

type UserId = Brand<string, "UserId">;
type PostId = Brand<string, "PostId">;

const asUserId = (s: string): UserId => s as UserId;

declare function getUser(id: UserId): User;
getUser(postId); // ✅ compile error — exactly what you want
getUser(asUserId(raw)); // ok
```

Use for IDs, validated/sanitized strings (`SafeHtml`, `ValidatedEmail`), units (`Cents`,
`Milliseconds`). The runtime cost is zero.

---

### 9. Type-Safe APIs

**Rule: never trust a type assertion at an I/O boundary.** `await res.json() as User` is a lie —
it asserts a shape you haven't verified. The compiler believes you; production does not.

**The three-tier approach:**

| Tier                    | Tool                                                        | When                                                                         |
| ----------------------- | ----------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Runtime validation only | **Zod** ✅ (or Valibot for bundle size, ArkType for speed)  | Any external input: API responses, forms, env vars, webhooks, `localStorage` |
| Shared contract         | **OpenAPI + `openapi-typescript`**, or **tRPC** ✅          | Types generated from one source of truth                                     |
| End-to-end inference    | **tRPC** ✅ (TS monorepo) / **Server Actions** ✅ (Next.js) | No codegen step, no drift possible                                           |

```ts
import { z } from "zod";

const UserSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  role: z.enum(["admin", "user"]),
  createdAt: z.coerce.date(),
});
export type User = z.infer<typeof UserSchema>; // single source of truth

export async function getUser(id: string): Promise<User> {
  const res = await fetch(`/api/users/${id}`);
  if (!res.ok) throw new HttpError(res);
  return UserSchema.parse(await res.json()); // throws with a precise path on drift
}
```

**Validate environment variables at boot** — this converts a 3am production incident into a
failed deploy:

```ts
const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]),
  DATABASE_URL: z.string().url(),
  NEXT_PUBLIC_APP_URL: z.string().url(),
});
export const env = EnvSchema.parse(process.env);
```

(In Next.js, `@t3-oss/env-nextjs` adds the crucial extra guarantee that server-only vars can't
leak into the client bundle. See [04 — Next.js](./04-nextjs.md).)

**Zod v4 note:** v4 brought significant performance and bundle improvements plus `zod/mini` for
size-sensitive contexts. If you're on v3 and bundle size matters, evaluate **Valibot** — its
modular design tree-shakes to a fraction of Zod's footprint. All of these implement **Standard
Schema**, so form libraries and tRPC accept any of them interchangeably.

---

### 10. Type-Safe React

```tsx
// Props: prefer `type` for props (faster for the compiler, better error messages,
// and unions/intersections compose more predictably than interface extends)
type ButtonProps = {
  variant?: 'primary' | 'secondary';
  size?: 'sm' | 'md' | 'lg';
} & React.ComponentPropsWithoutRef<'button'>;   // ✅ inherits ALL native button props + ref-free

// ⛔ React.FC — avoid. It implied children (pre-18), complicates generics, adds nothing.
// ✅ Just annotate props:
function Button({ variant = 'primary', ...props }: ButtonProps) { ... }

// Children: React.ReactNode (accepts everything renderable), not JSX.Element
type CardProps = { children: React.ReactNode };

// Polymorphic components (the `as` prop) — verbose but this is the correct shape
type PolymorphicProps<E extends React.ElementType> = {
  as?: E;
} & Omit<React.ComponentPropsWithoutRef<E>, 'as'>;

function Text<E extends React.ElementType = 'span'>({ as, ...rest }: PolymorphicProps<E>) {
  const Component = as ?? 'span';
  return <Component {...rest} />;
}
```

> **Prefer composition to polymorphism.** Radix's `asChild` pattern (via `Slot`) achieves the
> same goal with far less type machinery and better runtime ergonomics. See
> [06 — UI Engineering](./06-ui-engineering.md).

```tsx
// Generic components — the trailing comma disambiguates from JSX in .tsx files
function List<T>({ items, render }: { items: T[]; render: (item: T) => React.ReactNode }) {
  return (
    <ul>
      {items.map((i, k) => (
        <li key={k}>{render(i)}</li>
      ))}
    </ul>
  );
}

// Typed context with a guard — never make consumers handle `undefined`
function createSafeContext<T>(name: string) {
  const Ctx = React.createContext<T | undefined>(undefined);
  function useCtx() {
    const v = React.useContext(Ctx);
    if (v === undefined) throw new Error(`use${name} must be used within <${name}Provider>`);
    return v;
  }
  return [Ctx.Provider, useCtx] as const;
}

// Discriminated union props — makes invalid prop combinations uncompilable
type AlertProps =
  | { variant: "error"; error: Error; onRetry: () => void }
  | { variant: "info"; message: string };
// <Alert variant="info" onRetry={...} /> → ✅ compile error
```

**React 19 type changes to know:**

- `ref` is now a regular prop for function components. `forwardRef` is ⚠️ no longer needed for
  new code (still works).
- `useRef` requires an argument: `useRef<T>(null)`.
- The `JSX` global namespace moved to `React.JSX`.
- Prefer `ComponentPropsWithoutRef<'button'>` over the removed `React.FC`-era helpers.

---

### 11. Compiler Performance in Large Projects

This is where staff-level TypeScript work actually happens. A codebase where `tsc` takes 6
minutes and the editor lags 3 seconds per keystroke is an engineering problem, not a nuisance.

**Diagnose first — never guess:**

```bash
tsgo --noEmit --extendedDiagnostics        # where is time going?
tsc --generateTrace ./trace                # then open in https://ui.perfetto.dev
npx @typescript/analyze-trace ./trace      # names the specific slow types
```

**The five things that actually make TypeScript slow, in order:**

| Cause                                                     | Symptom                                                          | Fix                                                            |
| --------------------------------------------------------- | ---------------------------------------------------------------- | -------------------------------------------------------------- |
| **Deep recursive conditional/mapped types**               | One file takes seconds; "Type instantiation is excessively deep" | Cap recursion depth; precompute unions; simplify               |
| **Large union types** (>1000 members)                     | Quadratic blowup on assignability checks                         | Use `string & {}` patterns, branded types, or narrow the union |
| **Barrel files**                                          | Every file loads the entire program graph                        | Direct imports (see [01](./01-javascript.md))                  |
| **Missing return type annotations on exported functions** | Compiler re-infers across the whole graph                        | Annotate exported/public API return types explicitly           |
| **No `skipLibCheck` / no project references**             | Whole `node_modules` type-checked; no incrementality             | `skipLibCheck: true`, `composite: true`, `incremental: true`   |

**Concrete rules:**

```ts
// ✅ Annotate return types on exported functions. Interfaces are lazily resolved and cached;
//    inferred anonymous object types are re-computed at every use site.
export function buildQuery(opts: Options): QueryResult { ... }

// ⚠️ Prefer interfaces for large object shapes that get extended — TS caches them better
//    than repeatedly-intersected type aliases. (For props and unions, `type` is still fine.)
interface Props extends BaseProps { extra: string }   // cheaper than BaseProps & { extra: string }

// ⚠️ Long intersection chains are expensive; each `&` creates work at every check
type Bad = A & B & C & D & E & F;
```

**Project references for monorepos** ✅ — the single biggest structural win. Each package gets
`composite: true`, builds independently, and emits `.d.ts` that consumers read instead of
re-parsing source:

```jsonc
// packages/app/tsconfig.json
{
  "compilerOptions": { "composite": true, "incremental": true },
  "references": [{ "path": "../ui" }, { "path": "../core" }],
}
```

**Editor-specific fixes:** `"typescript.tsserver.maxTsServerMemory": 8192` in VS Code settings;
`"disableSizeLimit": true` in `tsconfig` for large projects; exclude `dist`, `.next`, `coverage`
from `include`.

---

## Best Practices

- ✅ `strict: true` plus `noUncheckedIndexedAccess`. Non-negotiable.
- ✅ `unknown` at every boundary; validate with a schema before it enters your types.
- ✅ Discriminated unions over optional-property soup.
- ✅ `satisfies` over `as` for config objects.
- ✅ `as const` for literal preservation; `const` type parameters for library APIs.
- ✅ Branded types for IDs and validated values.
- ✅ Derive types, don't duplicate them: `z.infer`, `ReturnType`, `typeof`, `keyof`.
- ✅ Annotate return types on exported functions (both DX and compiler performance).
- ✅ `import type` explicitly (`verbatimModuleSyntax`).
- ✅ `@ts-expect-error` (self-cleaning) over `@ts-ignore` (permanent).

---

## Anti-patterns

| Anti-pattern                                    | Why                                                                                                   | Instead                                                |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| ⛔ `any` to silence an error                    | Propagates silently; the error was telling you something                                              | `unknown` + narrowing                                  |
| ⛔ `as` to force a shape                        | A lie the compiler must accept; fails at runtime                                                      | Validate, or fix the type                              |
| ⛔ `as any as T` (double assertion)             | Bypasses all safety, always                                                                           | Restructure                                            |
| ⛔ `enum`                                       | Generates runtime code, breaks `isolatedModules`/type-stripping, has surprising numeric-enum behavior | `as const` object + `typeof`, or a union of literals   |
| ⛔ `namespace`                                  | Pre-module legacy; banned by `erasableSyntaxOnly`                                                     | ES modules                                             |
| ⛔ `Function` type                              | Accepts anything callable, returns `any`                                                              | `(a: A) => B`                                          |
| ⛔ `object` / `{}` as "any object"              | `{}` means "anything non-nullish" — including `string`                                                | `Record<string, unknown>`                              |
| ⚠️ `React.FC`                                   | Adds nothing, complicates generics                                                                    | Plain props annotation                                 |
| ⚠️ Types duplicated from a schema               | Guaranteed to drift                                                                                   | `z.infer<typeof Schema>`                               |
| ⚠️ Optional props for mutually exclusive states | Illegal states become representable                                                                   | Discriminated union                                    |
| ⚠️ Over-clever type gymnastics in app code      | Unreadable errors, slow compiler, hard to maintain                                                    | Simple types; save the wizardry for library boundaries |

**On `enum` specifically** — this is now a settled maintainer position, not just an opinion.
`erasableSyntaxOnly` exists because Node's native type-stripping cannot handle enums.

```ts
// ✅ The modern replacement
const Status = { Active: "active", Archived: "archived" } as const;
type Status = (typeof Status)[keyof typeof Status]; // "active" | "archived"
```

---

## Architecture

**Type organization at scale:**

```
src/
  features/
    billing/
      types.ts          ← types owned by this feature (co-located)
      schemas.ts        ← zod schemas; export inferred types from here
  shared/
    types/
      brand.ts          ← Brand<T, B> helper
      result.ts         ← Result<T, E>
      utils.ts          ← StrictOmit, DeepReadonly, etc.
  types/
    api.d.ts            ← generated from OpenAPI. NEVER hand-edit
    env.d.ts            ← ambient env typing
```

**Rules:**

1. **Co-locate types with the code that owns them.** A global `types.ts` becomes a 3000-line
   dumping ground with an import graph nobody can reason about.
2. **Generated types are read-only** and live in a clearly marked directory. Regenerate in CI and
   fail the build on drift.
3. **One source of truth per concept.** If the DB schema is truth, generate from it (Prisma,
   Drizzle, Kysely). If the API is truth, generate from OpenAPI. Never maintain both by hand.
4. **Boundary types ≠ domain types.** The API's `user_created_at: string` should not leak into
   your domain's `createdAt: Date`. Map at the boundary.

---

## Performance

TypeScript adds **zero runtime cost** — with three exceptions, all of which you should avoid
anyway: `enum`, `namespace`, and parameter properties (`constructor(private x: T)`). Everything
else erases. `erasableSyntaxOnly: true` enforces this.

Build-time cost is real and manageable — see _Compiler Performance_ above. Target numbers for a
healthy codebase:

| Metric                         | Healthy            | Investigate |
| ------------------------------ | ------------------ | ----------- |
| Cold `tsc --noEmit` (100k LOC) | < 30s (TS 7: < 5s) | > 2 min     |
| Editor completion latency      | < 200ms            | > 1s        |
| Incremental check              | < 5s               | > 20s       |

---

## Security

- ✅ **Validate at every trust boundary.** Types are erased; only runtime validation protects you.
  A `User` type does nothing to stop a malicious payload.
- ✅ **Branded types for sanitized values.** `type SafeHtml = Brand<string, 'SafeHtml'>` means a
  raw string can never be passed to `dangerouslySetInnerHTML`. This turns an XSS class into a
  compile error — genuinely one of the best uses of the type system.
- ✅ **Type your env vars and split server/client.** Zod-validated, with server-only secrets
  guarded so they cannot appear in a `NEXT_PUBLIC_` bundle.
- ⚠️ **Don't trust `.d.ts` files from untrusted packages.** They can declare anything. This is
  another reason `skipLibCheck` is a tradeoff, not free safety.

---

## Examples

**A type-safe API client with route inference:**

```ts
type Routes = {
  "GET /users": { response: User[] };
  "GET /users/:id": { params: { id: string }; response: User };
  "POST /users": { body: CreateUser; response: User };
};

type RouteKey = keyof Routes;
type HasBody<K extends RouteKey> = Routes[K] extends { body: infer B } ? { body: B } : {};
type HasParams<K extends RouteKey> = Routes[K] extends { params: infer P } ? { params: P } : {};

async function api<K extends RouteKey>(
  route: K,
  ...args: keyof (HasBody<K> & HasParams<K>) extends never
    ? []
    : [options: HasBody<K> & HasParams<K>]
): Promise<Routes[K]["response"]> {
  /* ... */
}

await api("GET /users"); // ✅ no options needed
await api("GET /users/:id", { params: { id: "1" } }); // ✅ params required and typed
await api("POST /users"); // ✅ compile error: body missing
```

**Type-safe event emitter:**

```ts
type Events = {
  "user:login": { userId: string };
  "user:logout": void;
  error: { message: string; code: number };
};

class TypedEmitter<E extends Record<string, unknown>> {
  #listeners = new Map<keyof E, Set<(p: never) => void>>();

  on<K extends keyof E>(event: K, cb: (payload: E[K]) => void): () => void {
    const set = this.#listeners.get(event) ?? new Set();
    set.add(cb as never);
    this.#listeners.set(event, set);
    return () => set.delete(cb as never); // returns unsubscribe — always do this
  }

  emit<K extends keyof E>(event: K, ...args: E[K] extends void ? [] : [payload: E[K]]): void {
    this.#listeners.get(event)?.forEach((cb) => (cb as (p: unknown) => void)(args[0]));
  }
}

const bus = new TypedEmitter<Events>();
bus.emit("user:logout"); // ✅ no payload
bus.emit("user:login", { userId: "1" }); // ✅
bus.emit("user:login"); // ✅ compile error
```

---

## Production Example

**tRPC** is the reference implementation of end-to-end type inference with no code generation.
The core trick: the router is a value whose _type_ is inferred, and the client is typed as
`CreateTRPCClient<typeof appRouter>` — a purely type-level import that erases at build time.
Change a procedure's return type on the server and the client fails to compile immediately.

**TanStack Query / Router (Tanner Linsley)** push the type system as far as it goes in a library:
`queryOptions()` binds a key to a data type so `useQuery` and `queryClient.setQueryData` cannot
disagree; TanStack Router infers route params from the path string via template literal types.

**Total TypeScript (Matt Pocock)** is the most-cited practical source for the patterns above —
particularly `satisfies`, branded types, and the "generic must appear twice" rule.

**Microsoft's own guidance** — the [TypeScript Wiki's Performance
page](https://github.com/microsoft/TypeScript/wiki/Performance) is written by the compiler team
and is the authoritative source for the interfaces-over-intersections and annotate-return-types
advice.

---

## Interview Notes

**Q: `interface` vs `type`?**
Strong answer: interfaces support declaration merging and are cached more efficiently by the
compiler for extension-heavy shapes; type aliases can express unions, tuples, mapped and
conditional types. Practical rule: `interface` for object shapes that get extended, `type` for
everything else including React props. Then note the compiler-performance nuance — `interface
extends` is cheaper than intersection for large shapes.

**Q: `unknown` vs `any`?**
`any` disables checking and propagates. `unknown` is the type-safe top type — assignable _from_
everything, assignable _to_ nothing without narrowing. All external data should be `unknown`.

**Q: Explain distributive conditional types.**
Naked type parameter in the checked position distributes over unions. `[T] extends [U]` stops it.
`Exclude<T, U> = T extends U ? never : T` only works because of distribution.

**Q: How do you make illegal states unrepresentable?**
Discriminated unions + `never` exhaustiveness + branded types. Give the loading/success/error
example and show the boolean-soup version it replaces.

**Q: How would you speed up a slow TypeScript build?**
`--extendedDiagnostics` and `--generateTrace` first (never guess). Then: `skipLibCheck`, project
references, `incremental`, kill barrel files, annotate exported return types, simplify recursive
types, and — in 2026 — evaluate TS 7 / `tsgo`.

**Q: Why avoid `enum`?**
Emits runtime code, breaks `isolatedModules` and native type-stripping, numeric enums allow
arbitrary numbers, and `const enum` breaks under isolated compilation. `as const` objects give
you everything with zero runtime footprint.

**Q: How do you keep types and runtime in sync at an API boundary?**
Never assert. Validate with a schema and infer the type from it — one source of truth. Or
generate from OpenAPI/DB schema in CI and fail on drift.

---

## Checklist

**Config**

- [ ] `strict: true`
- [ ] `noUncheckedIndexedAccess: true`
- [ ] `verbatimModuleSyntax` + `isolatedModules`
- [ ] `erasableSyntaxOnly: true` (no enums/namespaces/param properties)
- [ ] `skipLibCheck: true`
- [ ] CI runs `tsc --noEmit` (or `tsgo --noEmit`) and fails the build

**Types**

- [ ] Zero `any` outside documented escape hatches
- [ ] `as` assertions justified in a comment or eliminated
- [ ] All external data validated (Zod/Valibot) before entering the type system
- [ ] Async/UI state modeled as a discriminated union, not optional booleans
- [ ] Exhaustive switches use `assertNever`
- [ ] IDs are branded, not bare `string`
- [ ] No type duplicated from a schema — inferred instead
- [ ] `@ts-expect-error` instead of `@ts-ignore`

**Performance**

- [ ] No barrel files inside the app
- [ ] Exported functions have explicit return types
- [ ] Recursive types depth-capped
- [ ] Project references configured in monorepos
- [ ] Build time measured, not assumed

---

## References

**Official**

- [TypeScript Handbook](https://www.typescriptlang.org/docs/handbook/intro.html)
- [Announcing TypeScript 7.0](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/)
- [Announcing TypeScript 6.0](https://devblogs.microsoft.com/typescript/announcing-typescript-6-0/)
- [microsoft/typescript-go](https://github.com/microsoft/typescript-go) — the native port
- [TypeScript Wiki — Performance](https://github.com/microsoft/TypeScript/wiki/Performance) ← read this one
- [TSConfig Reference](https://www.typescriptlang.org/tsconfig)

**Patterns & Learning**

- [Total TypeScript (Matt Pocock)](https://www.totaltypescript.com/)
- [type-challenges](https://github.com/type-challenges/type-challenges) — type-level exercises
- [type-fest](https://github.com/sindresorhus/type-fest) — production-grade utility types
- [React TypeScript Cheatsheet](https://react-typescript-cheatsheet.netlify.app/)

**Validation & Type-Safe APIs**

- [Zod](https://zod.dev/) · [Valibot](https://valibot.dev/) · [ArkType](https://arktype.io/)
- [Standard Schema](https://standardschema.dev/) — the shared interface all three implement
- [tRPC](https://trpc.io/)
- [openapi-typescript](https://openapi-ts.dev/)
