# 03 — Forms & Validation

**Anchors:** `lib/schemas/auth.ts` · `lib/schemas/resolver.ts` · `components/ui/form.tsx` ·
`app/[locale]/(auth)/login/_components/login-form.tsx`

## The shape

```
lib/schemas/auth.ts        zod schema — messages are translation KEYS, not sentences
      ↓  authResolver(schema, t)
lib/schemas/resolver.ts    wraps zodResolver, translates keys per render, per locale
      ↓
components/ui/form.tsx     Form / FormField / FormItem / FormLabel / FormControl / FormMessage
      ↓
<feature>-form.tsx         useForm + onSubmit, in the route's _components/
```

`login-form.tsx` is the reference implementation. Copy it rather than starting fresh.

## The problem this layer solves

A zod schema is built **once, at module scope, at import time** — when no locale exists. A
validation message must be in the **user's** language, which is only known at render, per user.

Those two facts are irreconcilable if the message is a sentence. So every `message` in
`lib/schemas/auth.ts` is a translation key under `auth.validation`:

```ts
const email = z
  .string()
  .trim()
  .min(1, { message: "emailRequired" })
  .email({ message: "emailInvalid" });
```

`localizedResolver` (`resolver.ts:77`) then walks the resolver's error tree at render time and
translates each key through the caller's `t`. That seam is what lets the schema stay a plain
module. Put an English sentence in the schema and Urdu and Arabic users get English validation
errors — with no test failing, because the key-parity test only checks catalogues.

Two details in `resolver.ts` worth knowing before you touch it:

- **A message containing a space is treated as already-final** (`resolver.ts:35`) and passed
  through untranslated. Schema keys are single camelCase tokens; library defaults are sentences.
  That heuristic is what stops a zod built-in message from crashing the lookup.
- **A missing key surfaces the key, not a blank** (`resolver.ts:41-43`). An empty error message is
  a worse failure than a visible `emailRequird`.

## Rules

**Every form uses react-hook-form + zod.** Never hand-roll form state with `useState`. The
primitives in `components/ui/form.tsx` wire `htmlFor`, `aria-invalid` and `aria-describedby`
between label, control and message — building fields by hand loses all three silently, and axe will
catch it only if that form is in `a11y.test.tsx`.

**The schema lives in `lib/schemas/`, not beside the component.** The same schema validates the
form _and_ the request payload sent by the service (`auth.ts:19`). One definition means the two
cannot disagree about what a valid password is.

**Messages are keys.** Single camelCase tokens. Add the matching key to all three locales under
`auth.validation`.

**Quote the rule from the constant, not by hand.** `PASSWORD_MIN_LENGTH`, `NAME_MAX_LENGTH` and
`OTP_LENGTH` are exported (`auth.ts:24-34`) and passed to every lookup as message params
(`auth.ts:97`), so a message reading "at least {min} characters" stays in sync with the schema that
enforces it. `OTP_LENGTH` also drives how many boxes the OTP input renders — one constant, two
consumers, no drift.

**`defaultValues` lists every field.** react-hook-form treats a field missing from `defaultValues`
as uncontrolled, and React warns the first time it receives a value (`login-form.tsx:38`).

**`mode: "onBlur"`.** Validating on every keystroke shouts at someone halfway through typing an
email address. Blur is the repo default; deviate only with a reason.

**`noValidate` on the `<form>`.** Browser-native validation bubbles are untranslatable and
unstyleable, and they fire before zod does.

## Handling a failed submit

`login-form.tsx:41-61` is the pattern, and it makes three separate decisions:

**1. Translate through `apiErrorKey`, not `error.message`.** The server's message is written for a
developer, in the backend's language.

**2. Override the generic message where the route changes its meaning.** A 401 on the login
endpoint means _wrong credentials_ — not, as it would anywhere else, _your session expired_. So
this form special-cases `kind === "auth"` rather than telling someone signing in to sign in.

**3. Put the error on the form, not only in a toast.** A toast disappears; the failure should not.
It goes to `form.setError("root", …)` and renders in a `role="alert"` region
(`login-form.tsx:100-104`).

Note what it deliberately does **not** do: it never says _which_ of email or password was wrong.
That is account enumeration, and the vaguer message is the correct one.

For a `kind: "validation"` failure the server's `fieldErrors` are already keyed by field name —
map them onto the inputs with `form.setError(field, …)` rather than flattening them into one
sentence.

## Extending it

1. Add the schema to `lib/schemas/<feature>.ts`, messages as keys, shared rules as exported
   constants.
2. Export a `<feature>Resolver` wrapper if the schema needs message params, mirroring
   `authResolver` (`auth.ts:107`). Otherwise call `localizedResolver` directly.
3. Add the message keys to `i18n/messages/{en,ur,ar}/`.
4. Build the form from the `components/ui/form.tsx` primitives.
5. Derive the input type with `z.infer` (`auth.ts:114-118`) — never declare it twice.

Cross-field rules go in `.refine()` with an explicit `path`, so the message renders against the
field the user has to fix rather than at the form root (`auth.ts:86-89`).

## Anti-patterns

| Pattern                                  | What goes wrong                                                 |
| ---------------------------------------- | --------------------------------------------------------------- |
| `useState` per field + manual validation | Loses a11y wiring, re-implements touched/dirty/submitting badly |
| English sentence as a zod `message`      | Non-English users get English errors; nothing fails             |
| Schema declared next to the component    | Form and request payload drift apart                            |
| Hand-built `<label>` + `<input>`         | `aria-describedby` / `aria-invalid` silently missing            |
| Field absent from `defaultValues`        | React uncontrolled-to-controlled warning                        |
| `mode: "onChange"` by default            | Errors shouted mid-typing                                       |
| Showing `error.message` from the API     | Backend-language, developer-facing text in the UI               |
| "Email not found" vs "wrong password"    | Account enumeration                                             |
| Re-declaring `type LoginInput` by hand   | Drifts from the schema                                          |

## Cost & when to revisit

**The cost is indirection**: a message you can read in the UI is not greppable in the schema — you
land on `emailRequired` and have to open the catalogue. That is the price of one schema serving
three locales.

**Revisit if** you adopt Server Actions. zod schemas are reusable server-side as-is, but the
resolver seam is client-only, and progressive enhancement would change how errors come back.

**Note the login/signup asymmetry** (`auth.ts:56-58`): `loginSchema` deliberately does _not_ apply
the full password rule. An existing account may predate the current policy, and telling a returning
user their real password is "too short" at the login screen is a bug. Preserve that asymmetry if
you tighten the policy.

## Checklist

- [ ] react-hook-form + zod; no hand-rolled `useState` form state
- [ ] Schema in `lib/schemas/`, shared with the service that sends the payload
- [ ] Every `message` is a translation key, present in all three locales
- [ ] Shared rules exported as constants and passed as message params
- [ ] Fields built from `components/ui/form.tsx` primitives
- [ ] `defaultValues` lists every field; `mode: "onBlur"`; `noValidate` on the form
- [ ] Submit failures go through `apiErrorKey()`, and land on the form, not only a toast
- [ ] `fieldErrors` from a validation failure are mapped onto their fields
- [ ] Auth failures do not reveal which field was wrong
- [ ] Input type derived with `z.infer`
