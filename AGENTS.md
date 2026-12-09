## Agent skills

### Issue tracker

Issues live in this repo's GitHub Issues (via `gh`). See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` + `docs/adr/` at the repo root. See `docs/agents/domain.md`.

### Checks and review

Every commit passes the checks CI runs (`vp run ready` and `vp run db:migrate:local`; see `README.md`). Review applies `CODING_STANDARDS.md`, which holds only judgement calls; a rule a check can enforce becomes a check.

## Stack

- Prefer upstream-supported defaults and public APIs. Keep a different approach only for a product requirement or an upstream limitation, and record the reason in `README.md`, `docs/operations.md`, or an ADR. Preserve deployed Cloudflare resource identities and migration history when changing tooling.
- **Cloudflare toolchain (`cf` 1.0):** `rushuploads` targets Cloudflare Workers exclusively via `cf@1.0.0`, typed `cloudflare.config.ts` (`cf/config`), `@cloudflare/vite-plugin@2.0.0`, and `@cloudflare/vitest-plugin@1.11.1`. Do not reintroduce `void` or `wrangler`.
- **Day-1 `cf` 1.0 guardrails:**
  - Keep `worker.entrypoint` as a string path (`"@tanstack/react-start/server-entry"` or a relative server module path) in `cloudflare.config.ts` to avoid TypeScript 6/7 circular `Env` errors (`cloudflare/workers-sdk#17421`), and omit `entrypoint` when `mode === "test"` so `@cloudflare/vitest-plugin` loads `cloudflare.config.ts` directly without resolving bare package specifiers as relative paths.
  - Build production and mode-specific bundles with `vp build` (and `CLOUDFLARE_PREVIEW_BUILD=true vp build --mode preview` for previews) rather than `cf build --mode` (`cloudflare/cf#532`), then deploy with `cf deploy --prebuilt` or `cf previews deploy --prebuilt`.
  - Pass `--worker rushuploads` explicitly on `cf previews delete` (`cloudflare/cf#948`), pass explicit D1 UUIDs (with `--local` locally) on `cf d1 migrations apply`, and capture a Time Travel bookmark via `cf d1 time-travel get-bookmark` before remote migrations.
- **Vite+ (`vp` 1.9.0):** Vite+ owns development, build, formatting, linting, typechecking, and unit tests. Declare explicit `cache.env` for env-dependent cached tasks and `cache: false` on deploy/migration tasks in `vite.config.ts`. Never duplicate `run.tasks` names in `package.json` scripts.
- **Database & secrets:** Use stable `drizzle-orm@0.45.4` + `drizzle-kit@0.31.11` with flat SQL migrations in `db/migrations/`. Use GA per-Worker secrets (`cf workers secrets`) for production secrets and `.dev.vars` / `.env` locally (gitignored). Preview builds must never bind to production D1 or R2 resources.
- **UI & TanStack Start:** TanStack Start `1.0` owns routing and SSR. Follow the installed package's guidance before changing TanStack, Vite+, or shadcn conventions. Use the locally installed shadcn CLI; preserve generated UI components and product tokens rather than regenerating or redesigning them.
