# Coding standards

The judgement calls a reviewer checks. Anything mechanical is a check instead and runs via `vp run ready`: `vp check` (formatting, type-aware linting, typechecking), `scripts/check-tokens.mjs` (no raw colour or arbitrary value outside `src/styles.css`, spacing on the 4px grid), unit/integration tests, and the production build.

## Sources of truth

Check [`AGENTS.md`](AGENTS.md) guardrails first, then GitHub Issues, `docs/adr/`, and `GLOSSARY.md` (created lazily by the domain-modeling skill when the first term is resolved). Code is never one. Name things with the glossary's terms and none of its _Avoid_ words. A change that contradicts an ADR waits for approval.

## Stack first

Use Cloudflare (Workers, D1, R2, Workers AI, Queues, Email Sending, Analytics Engine, Cron), TanStack Start, Void, and shadcn before writing code or adding a library. Custom code that stays carries a one-line comment explaining why the stack cannot do it. A package a shadcn component imports as written stays while that component does.

## Design

- shadcn first: a component shadcn has is added with its CLI (`vp exec shadcn add <component>`) and used as written; customize only through the tokens in `src/styles.css` and component variants.
- Type in one scale: a page's title `text-2xl`, a section's `text-lg`, both weight 600; numbers and money in tabular figures.
- A link that goes to a page is a link. A button is the one action on the screen. A row of buttons that only navigate is a list of links.
- One primary action a screen; a loading, an empty, and an error state for every list.

## Shape

- Routes and server functions validate inputs and delegate business rules, permission checks, and persistence to domain/lib modules (`src/lib/` or `src/domain/`). Never leave unvalidated pass-through validators on untrusted RPC inputs.
- An abstraction earns its place by removing duplication in three or more places (exceptions: shadcn primitives, security/auth boundaries, and documented test seams).
- Config states only what differs from a default.
- A write that depends on what it read carries that condition into the write.
- Log application errors with `console.error` and refused/auth warnings with `console.warn` using one structured object (`{ what, ...ids, error }`) for Cloudflare Workers Logs. Cron handlers rethrow after logging so Workers Cron observability marks failed runs.

## Data and migrations

Every D1 migration must work with the currently live Worker, because Void applies migrations before the new Worker goes live and rollbacks do not reverse them. Add a column or table first, deploy code that uses it, and drop or tighten the old one in a later deploy. Destructive changes (drop column/table, rename, new tightening constraint on existing rows) span two deploys. See [migration recovery](docs/operations.md#recover-from-a-failed-d1-migration) if a migration fails.

When writing to R2 before updating D1, wrap the D1 write in `try/catch` and delete the R2 object on failure. Log every failed R2 deletion with a structured `console.error` object rather than swallowing errors. Serve HTTP `Range` requests with `R2Bucket.get(key, { range })`.

## Tests

- Drive public functions, HTTP responses, and rendered screens, and assert what a caller can observe.
- Never read private internals, test a fake or a framework, or re-assert a type.
- Near-duplicates become one table-driven test.
- When Playwright E2E specs are added, cover every primary route with `@axe-core/playwright` in light, dark, and `320px` phone viewports against `vp preview`.

## Commits

One concern per commit, and `vp run ready` passes after each.
