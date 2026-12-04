import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { voidPlugin } from "void";
import { configDefaults, defineConfig, lazyPlugins } from "vite-plus";

export default defineConfig({
  staged: {
    "*": "vp check --fix",
  },
  fmt: {
    ignorePatterns: [
      ".agents/**",
      ".claude/**",
      "**/routeTree.gen.ts",
      "**/db/migrations/meta/**",
      "void.lock.json",
    ],
  },
  lint: {
    categories: {
      correctness: "error",
    },
    ignorePatterns: [
      ".agents/**",
      ".claude/**",
      "src/components/ui/**",
      "**/routeTree.gen.ts",
      "**/db/migrations/meta/**",
    ],
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    rules: { "vite-plus/prefer-vite-plus-imports": "error" },
    options: {
      typeAware: true,
      typeCheck: true,
    },
    overrides: [
      {
        files: ["src/**"],
        plugins: ["react"],
      },
      {
        files: ["**/*.test.ts", "**/*.test.tsx"],
        plugins: ["vitest"],
        rules: {
          "vitest/expect-expect": ["warn", { assertFunctionNames: ["expect", "expect*"] }],
        },
      },
    ],
  },
  test: {
    exclude: [...configDefaults.exclude, "tests/e2e/**"],
  },
  run: {
    tasks: {
      "check:tokens": "node scripts/check-tokens.mjs",
      // A deploy must always run, never be replayed from the task cache.
      deploy: {
        command: "WORKER_TARGET=production void deploy --platform cloudflare",
        cache: false,
      },
      "deploy:staging": {
        command: "WORKER_TARGET=staging void deploy --platform cloudflare",
        cache: false,
      },
      "deploy:production": {
        command: "WORKER_TARGET=production void deploy --platform cloudflare",
        cache: false,
      },
    },
  },
  resolve: { tsconfigPaths: true },
  server: { port: 3000 },
  // Lazy, so `vp check`, `vp lint`, and `vp fmt` read this file without
  // starting the plugins. voidPlugin must come before the framework plugin
  // and stays disabled under Vitest.
  plugins: lazyPlugins(() => [
    ...(process.env.VITEST ? [] : [voidPlugin()]),
    tailwindcss(),
    tanstackStart(),
    viteReact(),
  ]),
});
