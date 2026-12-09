# Operations

Cloudflare inventory, offline CI, isolated PR previews, serialized production deploys (`cf@1.0.0`), per-Worker secrets, weekly `age`-encrypted R2 D1 backups with automated restore verification, and D1 Time Travel recovery for `rushuploads`.

## Cloudflare inventory

| Item              | Current state                                                                                                                                       |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Account           | Supplied via GitHub Actions variable `CLOUDFLARE_ACCOUNT_ID` (never hardcoded in `cloudflare.config.ts`)                                            |
| Production Worker | `rushuploads` (`workersDev: true` until a custom domain is attached; health check at `/api/health`)                                                 |
| Production D1     | Binding `DB` — database `rushuploads`, UUID `6bad79b5-7868-487c-9ad6-62e297c7e4c5` (canonical in [`cloudflare.config.ts`](../cloudflare.config.ts)) |
| Production R2     | Binding `R2` — bucket `rushuploads` (configure a 1-day lifecycle rule to abort incomplete multipart uploads before accepting user uploads)          |
| Preview resources | Dedicated preview D1 (`CLOUDFLARE_PREVIEW_D1_ID`) and preview R2 (`CLOUDFLARE_PREVIEW_R2_BUCKET`, default `rushuploads-preview`)                    |
| API tokens        | Deploy token (`CLOUDFLARE_API_TOKEN`) · Least-privilege D1 Export token (`CLOUDFLARE_D1_BACKUP_TOKEN`, D1 Edit only)                                |

`cloudflare.config.ts` enforces a hard guard: preview builds throw immediately if `CLOUDFLARE_PREVIEW_D1_ID` matches the production D1 UUID or `CLOUDFLARE_PREVIEW_R2_BUCKET` matches the production R2 bucket.

## CI, PR previews, and production deploys

[`.github/workflows/check.yml`](../.github/workflows/check.yml) runs on every push to `main`, pull request, and manual `workflow_dispatch`:

1. **`check` (100% offline, zero Cloudflare tokens):**
   - Runs `vp run ready` (`cf workers types`, `vp check`, `check:tokens`, `vp test run` via `@cloudflare/vitest-plugin@1.11.1`, `vp build`, and `cf deploy --prebuilt --dry-run`).
   - Applies local D1 migrations (`vp run db:migrate:local`).
   - Builds preview output (`vp run build:preview`) and verifies `cf previews deploy --prebuilt --dry-run`.
2. **`preview` (non-fork pull requests only, `environment: preview`):**
   - Applies Drizzle SQL migrations in `db/migrations/` to the dedicated preview D1 UUID (`CLOUDFLARE_PREVIEW_D1_ID`).
   - Builds Preview Build Output with `CLOUDFLARE_PREVIEW_BUILD=true vp build --mode preview` (working around `cloudflare/cf#532`).
   - Deploys the isolated branch preview via `pnpm cf previews deploy --prebuilt` (optionally passing `--secrets-file` from `PREVIEW_SECRETS_JSON`).
   - On PR close, [`.github/workflows/preview-cleanup.yml`](../.github/workflows/preview-cleanup.yml) removes the preview via `pnpm cf previews delete <branch> --worker rushuploads --force` (passing `--worker` explicitly per `cloudflare/cf#948` and tolerating 404s).
3. **`deploy` (`main` push or `workflow_dispatch` on `main` tip, serialized `concurrency: production`, `environment: production`):**
   - Verifies `github.sha` matches `origin/main` tip so stale reruns cannot regress production.
   - Builds production Build Output via `vp build` (working around `cloudflare/cf#532`).
   - Captures a D1 Time Travel bookmark via `pnpm cf d1 time-travel get-bookmark 6bad79b5-7868-487c-9ad6-62e297c7e4c5` and writes it to the workflow summary.
   - Applies backward-compatible SQL migrations by UUID via `pnpm cf d1 migrations apply 6bad79b5-7868-487c-9ad6-62e297c7e4c5 --dir ./db/migrations`.
   - Deploys the prebuilt output via `pnpm cf deploy --prebuilt --force`.
   - Verifies `${PRODUCTION_URL}/api/health` when `PRODUCTION_URL` is configured.

> **Workers Builds note:** If Cloudflare Workers Builds is ever enabled on this repo, override its legacy `wrangler` defaults explicitly: Build command `vp build`, Deploy command `pnpm cf deploy --prebuilt`, Preview command `pnpm cf previews deploy` (letting `cf previews deploy` invoke a preview build).

## Secrets management

Production secrets use GA per-Worker secrets via `cf workers secrets`:

```sh
# Set or rotate a single secret interactively
pnpm cf workers secrets update <SECRET_NAME> --worker rushuploads

# Non-interactive / scripted update
printf '%s' "$SECRET_VALUE" | pnpm cf workers secrets update <SECRET_NAME> --worker rushuploads --type secret_text

# Bulk update from a local JSON file (never commit)
pnpm cf workers secrets bulk-edit --worker rushuploads --file ./secrets.json
```

Local development loads secrets from gitignored `.dev.vars` or `.env`. Preview deploys accept an optional `PREVIEW_SECRETS_JSON` GitHub environment secret written to a `0600` temp file and passed to `cf previews deploy --secrets-file`.

### Required GitHub Actions settings

- **Repository variables:** `CLOUDFLARE_ACCOUNT_ID`
- **`preview` environment:**
  - Secret: `CLOUDFLARE_API_TOKEN` (scoped to preview Worker + preview D1/R2), optional `PREVIEW_SECRETS_JSON`
  - Variables: `CLOUDFLARE_PREVIEW_D1_ID` (required for live previews), optional `CLOUDFLARE_PREVIEW_R2_BUCKET`
- **`production` environment:**
  - Secret: `CLOUDFLARE_API_TOKEN` (Workers/D1/R2 deploy token)
  - Variable: optional `PRODUCTION_URL` (for post-deploy `/api/health` verification)
- **`backup-write` environment (write-only backup credential; no decryption key, no R2 admin key):**
  - Secrets: `CLOUDFLARE_D1_BACKUP_TOKEN` (D1 Edit only), `R2_BACKUP_ACCESS_KEY_ID` & `R2_BACKUP_SECRET_ACCESS_KEY` (bucket-scoped `Object Read & Write`)
  - Variables: `BACKUP_AGE_PUBLIC_KEY` (`age1...` or `age1pq1...`), `R2_BACKUP_ENDPOINT`, `R2_BACKUP_BUCKET`
- **`backup-restore-verify` environment (separate read-only R2 credential + `age` private key):**
  - Secrets: `BACKUP_AGE_PRIVATE_KEY`, `R2_RESTORE_ACCESS_KEY_ID`, `R2_RESTORE_SECRET_ACCESS_KEY` (`Object Read Only`)
  - Variables: `R2_BACKUP_ENDPOINT`, `R2_BACKUP_BUCKET`

## Weekly D1 backups and off-host restore verification

[`.github/workflows/backup.yml`](../.github/workflows/backup.yml) runs every Sunday at `01:53 UTC` (and on manual `workflow_dispatch`) in two isolated jobs:

1. **`backup` ([`.github/scripts/backup-d1.sh`](../.github/scripts/backup-d1.sh)):**
   - Reads the production D1 UUID (`6bad79b5-7868-487c-9ad6-62e297c7e4c5`) from `cloudflare.config.ts`.
   - Polls Cloudflare's D1 Export REST API into a private `0700` `mktemp -d` directory cleaned by `trap`.
   - Encrypts the SQL dump with `age` `v1.4.0` using **only** `BACKUP_AGE_PUBLIC_KEY` and deletes the plaintext SQL immediately.
   - Uploads `d1/rushuploads/<YYYY-MM-DDTHH-MM-SSZ>-<uuid>.sql.age` via `rclone` with `no_check_bucket = true` (mandatory for bucket-scoped `Object Read & Write` R2 tokens) into the Bucket-Locked R2 backups bucket.
2. **`verify-restore` ([`.github/scripts/verify-d1-restore.sh`](../.github/scripts/verify-d1-restore.sh)):**
   - Runs in the separate `backup-restore-verify` environment holding read-only R2 credentials and `BACKUP_AGE_PRIVATE_KEY`.
   - Downloads the uploaded `.sql.age` object via `rclone` (`no_check_bucket = true`), decrypts with `age --decrypt`, imports the SQL into a fresh local `sqlite3` database, and verifies `PRAGMA integrity_check` returns `ok`.

### Manual restore to Cloudflare D1

1. Download the desired `.sql.age` object from the locked R2 bucket using a read-only R2 credential.
2. Decrypt locally with the offline `age` private identity:
   ```sh
   age --decrypt --identity ./age-identity.txt --output rushuploads.sql rushuploads.sql.age
   ```
3. Verify locally in SQLite first:
   ```sh
   sqlite3 /tmp/verify.sqlite < rushuploads.sql && sqlite3 /tmp/verify.sqlite "PRAGMA integrity_check;"
   ```
4. Apply to a throwaway or target D1 database (create a fresh database with `pnpm cf d1 create rushuploads-restore-test`, or restore in place using D1 Time Travel when within the 30-day window).

## Recover from a failed D1 migration

Every production deploy records a pre-migration Time Travel bookmark in the GitHub Actions job summary. To revert the database to that bookmark:

```sh
pnpm cf d1 time-travel restore 6bad79b5-7868-487c-9ad6-62e297c7e4c5 --bookmark <BOOKMARK> --force
```

Restoring discards writes after the bookmark and rewinds `d1_migrations`. Roll back Worker code first if the deployed Worker expects the newer schema, then fix the migration before re-deploying.

## Dependency updates

[`renovate.json`](../renovate.json) schedules grouped weekly PRs on Mondays before `04:00 UTC` with a 3-day `minimumReleaseAge` across five streams: Vite+ (`group:vitePlus`), Cloudflare toolchain (`cf`, `@cloudflare/vite-plugin`, `@cloudflare/vitest-plugin`), Node.js LTS, GitHub Actions, and other non-major npm updates.

## Accepted risks

| Risk                                                    | Mitigation                                                                                                                                          |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| No off-Cloudflare R2 object-storage duplication in v1   | Backups cover databases (D1) only; revisit off-site object replication before storing irreplaceable customer media                                  |
| Incomplete R2 multipart uploads consuming storage quota | Configure a 1-day R2 bucket lifecycle rule to abort incomplete multipart uploads                                                                    |
| R2 Bucket Lock modification by admin keys               | Strict credential separation: `Admin Read & Write` keys never touch CI or hosts; backup jobs use bucket-scoped `Object Read & Write` + `age` pubkey |
| Unexpected metered usage                                | Monitor Workers Paid billing alerts and review D1/R2 usage monthly                                                                                  |
