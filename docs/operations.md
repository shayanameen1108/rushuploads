# Operations

Cloudflare inventory, staging-to-production deploys, dependency updates, encrypted D1 backup/restore, and D1 migration recovery for `rushuploads`.

## Cloudflare inventory

| Item              | Current state                                                                                                                          |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Account           | **Work** (`CLOUDFLARE_ACCOUNT_ID` supplied via GitHub Actions repo variable; never hardcoded in `void.config.ts`)                      |
| Production Worker | `rushuploads` (currently served on `workers.dev`; switch `workers_dev: false` and `preview_urls: false` once a custom domain exists)   |
| Production D1     | Binding `DB` — database `rushuploads`, UUID `6bad79b5-7868-487c-9ad6-62e297c7e4c5` (recorded in [`void.lock.json`](../void.lock.json)) |
| Production R2     | Binding `R2` — bucket `rushuploads` (configure a 1-day lifecycle rule to abort incomplete multipart uploads before accepting uploads)  |
| Staging Worker    | `rushuploads-staging` (`WORKER_TARGET=staging`; D1 `rushuploads-staging`, R2 `rushuploads-staging` — provision before enabling)        |
| API tokens        | Deploy token (`CLOUDFLARE_API_TOKEN` secret) · Least-privilege D1 backup token (`CLOUDFLARE_D1_BACKUP_TOKEN` secret, D1 Edit only)     |

Multi-environment targets (`local`, `staging`, `production`) are selected via `WORKER_TARGET` in [`cloudflare-environments.ts`](../cloudflare-environments.ts) and loaded by [`void.config.ts`](../void.config.ts).

## CI and deploys

[`.github/workflows/check.yml`](../.github/workflows/check.yml) runs `vp run ready` on every push to `main`, pull request, and manual dispatch.

On `main` push or `workflow_dispatch`:

1. `deploy-staging` deploys `WORKER_TARGET=staging` via `vp run deploy:staging` (`environment: staging`, `concurrency: staging`, `cancel-in-progress: false`).
2. `deploy-production` runs after `deploy-staging` succeeds, waits for required-reviewer approval on GitHub Environment `production`, and deploys `WORKER_TARGET=production` via `vp run deploy:production` (`concurrency: production`, `cancel-in-progress: false`).

Both deploy jobs verify on `push` events that `$GITHUB_SHA` is still the tip of `main` before deploying, preventing a slower run or delayed manual approval from overwriting a newer release.

### Required GitHub Actions settings

- **Secrets**: `CLOUDFLARE_API_TOKEN` (Workers/D1/R2 deploy token), `CLOUDFLARE_D1_BACKUP_TOKEN` (D1 Edit only, never the deploy token).
- **Variables**: `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_WORKERS_SUBDOMAIN` (while `workers_dev: true`), `D1_BACKUP_PUBLIC_KEY` (ASCII-armored GPG public key for backup encryption).
- **Environments**: `staging` (auto-deploy from `main`) and `production` (required reviewer approval enabled).

## Dependency updates

The Hosted Mend Renovate GitHub App is configured by [`renovate.json`](../renovate.json) to open grouped pull requests weekly on Mondays before `04:00 UTC` with a 3-day `minimumReleaseAge` (`internalChecksFilter: "strict"`), staying clear of pnpm's 24-hour `minimumReleaseAge`.

Updates are grouped into five PR streams — Vite+ (`group:vitePlus`), `void` alone, Node.js LTS (`.node-version`, `engines.node`, and `@types/node`), GitHub Actions, and other non-major npm dependencies plus `pnpm` — with major updates in separate PRs. The Dependency Dashboard issue is disabled. Copied `shadcn` primitives and Workers `compatibility_date` bumps remain deliberate and manual.

## Weekly D1 backups and restore

[`.github/workflows/backup.yml`](../.github/workflows/backup.yml) runs every Sunday at `01:53 UTC` (and on manual `workflow_dispatch`) on `main`. It invokes [`.github/scripts/backup-d1.sh`](../.github/scripts/backup-d1.sh), which:

1. Reads the production D1 `database_id` from committed [`void.lock.json`](../void.lock.json) (skipping gracefully with `count=0` if no production UUID exists).
2. Polls Cloudflare's D1 Export REST API into a private `mktemp -d` directory cleaned by `trap`.
3. Encrypts the SQL dump with `D1_BACKUP_PUBLIC_KEY` (`gpg --no-options --batch --recipient-file ... --encrypt`).
4. Uploads only `.sql.gpg` files as a dated artifact `d1-backup-<YYYY-MM-DD>` retained for 84 days.

### Restore a backup

1. Download the encrypted artifact from GitHub Actions (`gh run download <run-id> --name d1-backup-<YYYY-MM-DD>`).
2. Decrypt locally with the private GPG key:
   ```sh
   gpg --decrypt --output rushuploads.sql rushuploads.sql.gpg
   ```
3. Prepare a throwaway or empty target database (the dump recreates every table):
   - **Throwaway verification**: `vp dlx wrangler d1 create rushuploads-restore-test`.
   - **Existing database**: keep the binding intact by listing objects with `vp dlx wrangler d1 execute rushuploads --remote --command "SELECT type, name FROM sqlite_master WHERE type IN ('view', 'table') AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%'"`, then drop views before dropping tables.
4. Import the decrypted SQL:
   ```sh
   vp dlx wrangler d1 execute <db> --remote --file rushuploads.sql
   ```
5. Delete any throwaway database when finished: `vp dlx wrangler d1 delete rushuploads-restore-test`.

First verified restore test: _Pending_ (run and record after `CLOUDFLARE_D1_BACKUP_TOKEN` and `D1_BACKUP_PUBLIC_KEY` are configured in GitHub Actions).

## Recover from a failed D1 migration

Void prints a Time Travel restore bookmark before applying migrations on deploy. Restore to that bookmark with:

```sh
WORKER_TARGET=production vp exec void db restore --bookmark <b> --platform cloudflare
```

Restoring discards writes after the bookmark and rewinds migration history. Roll back Worker code first (`vp exec void project rollback`) if the live Worker expects the newer schema, then fix the migration before deploying again (see `node_modules/void/docs/reference/cli/database.md`).

## Accepted risks

| Risk                                                    | Mitigation                                                                                                                                                     |
| ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No off-Cloudflare R2 backups in v1                      | Accepted for v1; review R2 usage monthly against the 10 GB Workers Paid free tier and revisit off-site replication before storing irreplaceable customer files |
| Incomplete R2 multipart uploads consuming storage quota | Configure a 1-day R2 bucket lifecycle rule to abort incomplete multipart uploads and clean stale upload rows/objects in maintenance jobs                       |
| Cloudflare account outage or suspension                 | Code in GitHub, weekly GPG-encrypted D1 backups (84-day artifacts), documented restore runbook                                                                 |
| Unexpected metered usage                                | Monitor Workers Paid billing alerts and review D1/R2 usage monthly                                                                                             |
