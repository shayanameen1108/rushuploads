# Agents

`rushuploads` — customer-facing TanStack Start file-upload application on Cloudflare Workers, D1, and R2, built with Vite+ and deployed with Void.

## Guardrails

Stop and ask if a task would break any of these:

- **Cloudflare first-party only**: Workers, D1, R2, Cron Triggers, Analytics Engine, Email Sending, Rate Limiting, Images, Access, Turnstile, Workers AI. Never introduce paid or third-party app backends; GitHub Actions and Renovate are repository/CI tooling only.
- **Latest stable versions and upstream defaults**: depart only for a product requirement or upstream limitation, and record why (issue, code comment, or ADR). Preserve deployed resource identities (`void.lock.json`) and D1 migration history.
- **Void deploys only**: deploy via `void deploy --platform cloudflare` from CI on `main` (`staging` auto-deploy, then manual-approval `production`). Never switch to Wrangler/Workers Builds, deploy with `--atomic`, hardcode `account_id` in `void.config.ts`, or commit manual `wrangler.jsonc` / `wrangler.toml` files.
- **Offline verification**: `vp run ready` must run locally and in PR CI without `CLOUDFLARE_API_TOKEN` or live network access.
- **Exportable data & secrets**: store persistent data in D1 and R2 (production D1 recorded in `void.lock.json` is auto-enrolled in weekly GPG-encrypted backups; v1 R2 has no off-Cloudflare backup — accepted risk in [`docs/operations.md`](docs/operations.md#accepted-risks)). Keep secrets in Worker secrets (`void secret put`) or GitHub Actions secrets, never in code or config.
- **External changes**: Get owner approval before pushing branches, opening or merging pull requests, changing GitHub or Cloudflare settings, or triggering live deployments. Also ask before destructive data or migration changes and changes to deployed resource identities.

## Commands

See [`package.json`](package.json) and [`README.md`](README.md) for all scripts.

- `vp run ready` — canonical CI gate (`vp check`, `check:tokens`, `vp test run`, `vp build`); every commit must pass it.
- `vp dev` — local dev server on `http://localhost:3000`.
- `vp run db:migrate:local` — apply pending D1 migrations locally via `void db migrate`.
- `vp exec void ...` — run the local Void CLI (`void db`, `void env`, `void secret`, `void deploy`).

## Stack & references

- **Void resources, config, env, deploy**: read `node_modules/void/docs/` (`guide/quickstart.md`, `integrations/frameworks/tanstack-start.md`, `guide/env-vars.md`, `guide/deployment.md`, `reference/cli.md`) before changing Void config or deployment. Void owns resources, migrations, and deploy; TanStack Start owns routing, SSR, and server functions.
- **Vite+, TanStack, shadcn**: follow `node_modules/vite-plus/docs/`. Add UI primitives with `vp exec shadcn add <component>` and keep generated `src/components/ui/` files as written.
- **Implementation, design, shape, D1 migrations & review**: [`CODING_STANDARDS.md`](CODING_STANDARDS.md).
- **Cloudflare inventory, deploys, Renovate, D1 backup/restore & migration recovery**: [`docs/operations.md`](docs/operations.md).

## Agent skills

### Issue tracker

Issues live in this repo's GitHub Issues (via `gh`). See [`docs/agents/issue-tracker.md`](docs/agents/issue-tracker.md).

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See [`docs/agents/triage-labels.md`](docs/agents/triage-labels.md).

### Domain docs

Single-context: root `GLOSSARY.md` and `docs/adr/` (created lazily when terms or decisions are resolved). See [`docs/agents/domain.md`](docs/agents/domain.md).
