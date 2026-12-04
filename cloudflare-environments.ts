/** Local / staging / production Worker targets. Void forbids Wrangler named envs
 * (`CLOUDFLARE_ENV`); pick one flattened top-level target via `WORKER_TARGET`. */

export const WORKER_SHARED = {
  observability: {
    enabled: true,
  },
};

export const WORKER_ENVIRONMENTS = {
  local: {
    name: "rushuploads",
    vars: {
      APP_NAME: "rushuploads",
      ENVIRONMENT: "local",
    },
    d1_databases: [
      {
        binding: "DB",
        database_name: "rushuploads",
        migrations_dir: "./db/migrations",
      },
    ],
    r2_buckets: [
      {
        binding: "R2",
        bucket_name: "rushuploads",
      },
    ],
  },
  staging: {
    name: "rushuploads-staging",
    // No custom domain yet; served on workers.dev.
    workers_dev: true,
    vars: {
      APP_NAME: "rushuploads",
      ENVIRONMENT: "staging",
    },
    d1_databases: [
      {
        binding: "DB",
        database_name: "rushuploads-staging",
        migrations_dir: "./db/migrations",
      },
    ],
    r2_buckets: [
      {
        binding: "R2",
        bucket_name: "rushuploads-staging",
      },
    ],
  },
  production: {
    name: "rushuploads",
    // No custom domain yet; served on workers.dev.
    workers_dev: true,
    vars: {
      APP_NAME: "rushuploads",
      ENVIRONMENT: "production",
    },
    d1_databases: [
      {
        binding: "DB",
        database_name: "rushuploads",
        migrations_dir: "./db/migrations",
      },
    ],
    r2_buckets: [
      {
        binding: "R2",
        bucket_name: "rushuploads",
      },
    ],
  },
};

export type WorkerEnvironmentName = keyof typeof WORKER_ENVIRONMENTS;

export function resolveWorkerEnvironmentName(
  workerTarget = process.env.WORKER_TARGET,
): WorkerEnvironmentName {
  if (workerTarget === "staging" || workerTarget === "production") return workerTarget;
  return "local";
}
