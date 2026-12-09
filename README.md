# rushuploads

TanStack Start `1.0` on Cloudflare Workers, with Tailwind CSS v4, shadcn/ui (Base UI), and Drizzle ORM (`0.45.4`) on Cloudflare D1 + R2 + Email Sending. Configured with typed `cloudflare.config.ts`, built with Vite+ `1.9.0` + `@cloudflare/vite-plugin@2.0.0`, tested offline with `@cloudflare/vitest-plugin@1.11.1`, and deployed with `cf@1.0.0`.

## Prerequisites

- Node `26` LTS (`.node-version`) — installed by `setup-vp` in CI, or any version manager locally
- `pnpm` 12 — via `devEngines.packageManager` in `package.json`
- `vp` (Vite+ `1.9.0`) — see https://viteplus.dev

## Setup

```sh
pnpm install
```

`postinstall` runs `cf workers types`, generating `.cloudflare/types/index.d.ts` (typed `Cloudflare.Env` and `workerd` runtime types) 100% offline with zero Cloudflare tokens required.

## Scripts

```sh
vp dev                    # Vite + local Workers runtime on http://localhost:3000
vp run ready              # cf:types + vp check + check:tokens + vp test run + vp build + dry-run deploy
vp check                  # format + lint + typecheck
vp run check:tokens       # verify UI tokens and 4px spacing grid
vp test run               # offline Miniflare tests via @cloudflare/vitest-plugin (loads cloudflare.config.ts)
vp build                  # production client + Worker Build Output (.cloudflare/output/v1/)
vp run build:preview      # isolated preview Build Output (CLOUDFLARE_PREVIEW_BUILD=true)
vp run build:staging      # isolated staging Build Output (vp build --mode staging)
vp preview                # preview the production build locally on http://localhost:4173
pnpm run db:generate      # generate Drizzle SQL migrations into db/migrations/
vp run db:migrate:local   # apply db/migrations/ to local Miniflare D1 (.cloudflare/state)
vp run deploy             # deploy prebuilt production output via `cf deploy --prebuilt`
vp run deploy:preview     # deploy prebuilt preview output via `cf previews deploy --prebuilt`
```

## Cloudflare

Worker configuration lives in [`cloudflare.config.ts`](./cloudflare.config.ts) using `cf/config`, with canonical resource identities in [`cloudflare.resources.json`](./cloudflare.resources.json). Secrets are managed per Worker via `cf workers secrets` (local development reads gitignored `.dev.vars` / `.env`).

| Binding      | Production resource                                        | Staging / Preview resource                                                                     |
| ------------ | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `DB`         | D1 (`rushuploads`, `6bad79b5-7868-487c-9ad6-62e297c7e4c5`) | Dedicated staging (`CLOUDFLARE_STAGING_D1_ID`) or preview (`CLOUDFLARE_PREVIEW_D1_ID`) D1      |
| `R2`         | R2 bucket (`rushuploads`)                                  | Dedicated staging (`CLOUDFLARE_STAGING_R2_BUCKET`) or preview (`CLOUDFLARE_PREVIEW_R2_BUCKET`) |
| `SEND_EMAIL` | Cloudflare Email Sending (`bindings.sendEmail()`)          | Cloudflare Email Sending (`bindings.sendEmail()`)                                              |
| `APP_NAME`   | Text var (`"rushuploads"`)                                 | Text var (`"rushuploads"`)                                                                     |
| `APP_ENV`    | Text var (`"production"`, `"test"` under Vitest)           | Text var (`"staging"` or `"preview"`)                                                          |

### Common `cf` commands

```sh
# Generate a new Drizzle SQL migration from src/db/schema.ts
pnpm run db:generate

# Apply migrations locally (stored in .cloudflare/state)
vp run db:migrate:local

# Manage production Worker secrets (GA per-Worker secrets)
pnpm cf workers secrets update <SECRET_NAME> --worker rushuploads
pnpm cf workers secrets list --worker rushuploads

# Inspect prebuilt production bundle without uploading (100% offline)
vp build && pnpm cf deploy --prebuilt --dry-run
```

See [`docs/operations.md`](./docs/operations.md) for CI/CD, PR previews, `staging` -> `production` deploys, D1 Time Travel recovery, and weekly `age`-encrypted R2 backups + restore verification.

## UI

shadcn/ui is initialized as **base-nova** (Base UI, not Radix). Paths in `components.json` match this Start app (`src/styles.css`, `@/components`). Use the locally installed CLI:

```sh
pnpm exec shadcn add card
```

Add TanStack Query, Form, and Table when a route needs them:

```sh
pnpm add @tanstack/react-query @tanstack/react-form @tanstack/react-table
```
