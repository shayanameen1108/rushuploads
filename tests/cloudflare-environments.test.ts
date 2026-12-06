import { readFileSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";
import {
  resolveWorkerEnvironmentName,
  WORKER_ENVIRONMENTS,
  WORKER_SHARED,
} from "../cloudflare-environments.ts";

describe("cloudflare-environments", () => {
  it.each([
    [undefined, "local"],
    ["", "local"],
    ["local", "local"],
    ["staging", "staging"],
    ["production", "production"],
    ["preview", "local"],
  ] as const)("resolves WORKER_TARGET=%s to %s", (input, expected) => {
    expect(resolveWorkerEnvironmentName(input)).toBe(expected);
  });

  it("keeps DB and R2 bindings per target without hardcoding account_id", () => {
    expect("account_id" in WORKER_SHARED).toBe(false);
    expect(WORKER_SHARED.observability.enabled).toBe(true);

    for (const [name, config] of Object.entries(WORKER_ENVIRONMENTS)) {
      expect("account_id" in config).toBe(false);
      expect(config.vars.ENVIRONMENT).toBe(name);
      expect(config.d1_databases.map((db) => db.binding)).toEqual(["DB"]);
      expect(config.r2_buckets.map((bucket) => bucket.binding)).toEqual(["R2"]);
    }
  });

  it("preserves production Worker, D1, and R2 resource names from void.lock.json", () => {
    const lock = JSON.parse(readFileSync("void.lock.json", "utf8")) as {
      resolved: {
        name: string;
        d1_databases: Array<{ binding: string; database_name: string; database_id?: string }>;
        r2_buckets: Array<{ binding: string; bucket_name: string }>;
      };
    };

    expect(WORKER_ENVIRONMENTS.production.name).toBe(lock.resolved.name);
    expect(WORKER_ENVIRONMENTS.production.d1_databases[0]?.database_name).toBe(
      lock.resolved.d1_databases.find((db) => db.binding === "DB")?.database_name,
    );
    expect(WORKER_ENVIRONMENTS.production.r2_buckets[0]?.bucket_name).toBe(
      lock.resolved.r2_buckets.find((bucket) => bucket.binding === "R2")?.bucket_name,
    );
    expect(lock.resolved.d1_databases.find((db) => db.binding === "DB")?.database_id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
  });
});
