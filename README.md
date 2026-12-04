# rushuploads

TanStack Start on Cloudflare Workers, with Tailwind CSS v4 and shadcn/ui (Base UI). Deploys with Void; Vite+ owns development, build, formatting, linting, typechecking, and unit tests.

## Prerequisites

- Node `26.14.0` (`.node-version`) — installed by `setup-vp` in CI, or any version manager locally
- `pnpm` 12 — managed via `devEngines.packageManager`
- `vp` (Vite+) — see https://viteplus.dev

## Setup

```sh
vp install
```

`postinstall` runs `void prepare` (generating `.void/` types) and `prepare` runs `vp config` (configuring `.vite-hooks/pre-commit`).

## Scripts

```sh
vp run ready              # canonical CI gate: vp check, check:tokens, vp test run, vp build
vp dev                    # Vite + Workers runtime on http://localhost:3000
vp build                  # production client + worker
vp preview                # preview the production build locally
vp check                  # format + lint + typecheck
vp test run               # unit tests
vp run db:migrate:local   # apply D1 migrations locally via void db migrate
vp run deploy:staging     # void deploy (WORKER_TARGET=staging) to Cloudflare
vp run deploy:production  # void deploy (WORKER_TARGET=production) to Cloudflare
```

## Cloudflare

Bindings and per-environment targets (`local`, `staging`, `production` via `WORKER_TARGET`) live in [`cloudflare-environments.ts`](cloudflare-environments.ts) and [`void.config.ts`](void.config.ts). Typed server secrets live in [`env.ts`](env.ts) (`void secret put`).

| Binding       | Resource                                        |
| ------------- | ----------------------------------------------- |
| `DB`          | D1 (`rushuploads` / `-staging`)                 |
| `R2`          | R2 bucket (`rushuploads` / `-staging`)          |
| `ASSETS`      | Workers Assets (Vite injects dir)               |
| `APP_NAME`    | Worker var (`rushuploads`)                      |
| `ENVIRONMENT` | Worker var (`local` / `staging` / `production`) |

Production D1 `rushuploads` is provisioned with `database_id` `6bad79b5-7868-487c-9ad6-62e297c7e4c5` in [`void.lock.json`](void.lock.json). Apply and inspect D1 migrations with Void:

```sh
vp run db:migrate:local
vp exec void db status
vp run deploy:staging
```

See [`docs/operations.md`](docs/operations.md) for Cloudflare inventory, staging-to-production CI deploys, weekly GPG-encrypted D1 backups and restore, Time Travel recovery, and accepted risks.

## UI

shadcn/ui is initialized as **base-nova** (Base UI, not Radix). Paths in `components.json` match this Start app (`src/styles.css`, `@/components`). Use the locally installed CLI:

```sh
vp exec shadcn add card
```

Add TanStack Query, Form, and Table when a route needs them:

```sh
vp add @tanstack/react-query @tanstack/react-form @tanstack/react-table
```
