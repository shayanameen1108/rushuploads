import path from "node:path";
import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { configDefaults, defineConfig } from "vite-plus";

export default defineConfig(async () => {
  const migrationsPath = path.join(import.meta.dirname, "db/migrations");
  const migrations = await readD1Migrations(migrationsPath);

  return {
    resolve: { tsconfigPaths: true },
    plugins: [
      cloudflareTest({
        config: true,
        miniflare: {
          bindings: { TEST_MIGRATIONS: migrations },
        },
      }),
    ],
    test: {
      exclude: [...configDefaults.exclude, "tests/e2e/**"],
      setupFiles: ["./tests/apply-migrations.ts"],
    },
  };
});
