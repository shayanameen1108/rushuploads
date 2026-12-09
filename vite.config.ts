import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig, lazyPlugins } from "vite-plus";
import cloudflareResources from "./cloudflare.resources.json" with { type: "json" };

export default defineConfig({
  staged: {
    "*": "vp check --fix",
  },
  fmt: {
    ignorePatterns: [
      ".agents/**",
      ".claude/**",
      ".cloudflare/**",
      "db/migrations/**",
      "**/routeTree.gen.ts",
    ],
  },
  lint: {
    plugins: ["typescript", "react", "unicorn", "oxc", "import", "vitest", "jsx-a11y"],
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    // A correctness finding fails the check; a warning would not.
    categories: {
      correctness: "error",
    },
    rules: {
      "vite-plus/prefer-vite-plus-imports": "error",
    },
    ignorePatterns: [".agents/**", ".claude/**", ".cloudflare/**", "**/routeTree.gen.ts"],
    options: {
      typeAware: true,
      typeCheck: true,
    },
  },
  run: {
    tasks: {
      "check:tokens": {
        command: "node scripts/check-tokens.mjs",
      },
      "cf:types": {
        command: "pnpm cf workers types",
        cache: {
          env: [
            "CLOUDFLARE_PREVIEW_BUILD",
            "CLOUDFLARE_PREVIEW_D1_ID",
            "CLOUDFLARE_PREVIEW_R2_BUCKET",
            "CLOUDFLARE_STAGING_D1_ID",
            "CLOUDFLARE_STAGING_R2_BUCKET",
          ],
          untrackedEnv: ["CF_SEND_TELEMETRY"],
        },
      },
      build: {
        command: "vp build",
        cache: {
          env: [
            "CLOUDFLARE_PREVIEW_BUILD",
            "CLOUDFLARE_PREVIEW_D1_ID",
            "CLOUDFLARE_PREVIEW_R2_BUCKET",
            "CLOUDFLARE_STAGING_D1_ID",
            "CLOUDFLARE_STAGING_R2_BUCKET",
          ],
        },
      },
      "build:preview": {
        command: "CLOUDFLARE_PREVIEW_BUILD=true vp build --mode preview",
        cache: {
          env: ["CLOUDFLARE_PREVIEW_D1_ID", "CLOUDFLARE_PREVIEW_R2_BUCKET"],
        },
      },
      "build:staging": {
        command: "vp build --mode staging",
        cache: {
          env: ["CLOUDFLARE_STAGING_D1_ID", "CLOUDFLARE_STAGING_R2_BUCKET"],
        },
      },
      deploy: {
        command: "pnpm cf deploy --prebuilt",
        cache: false,
      },
      "deploy:preview": {
        command: "pnpm cf previews deploy --prebuilt",
        cache: false,
      },
      "db:migrate:local": {
        command: `pnpm cf d1 migrations apply ${cloudflareResources.productionD1Id} --local --dir ./db/migrations`,
        cache: false,
      },
    },
  },
  resolve: { tsconfigPaths: true },
  server: { port: 3000 },
  preview: { port: 4173 },
  // Lazy, so `vp check`, `vp lint`, and `vp fmt` read this file without
  // starting the plugins. `cloudflare()` must come before the framework plugin.
  plugins: lazyPlugins(() => [
    cloudflare({ viteEnvironment: { name: "ssr" } }),
    tailwindcss(),
    tanstackStart(),
    viteReact(),
  ]),
});
