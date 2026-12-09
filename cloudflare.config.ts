import { bindings, defineConfig } from "cf/config";

export const WORKER_NAME = "rushuploads";
export const PRODUCTION_D1_ID = "6bad79b5-7868-487c-9ad6-62e297c7e4c5";
export const PRODUCTION_R2_BUCKET = "rushuploads";

export default defineConfig(({ mode, isPreview }) => {
  const preview = isPreview || mode === "preview";
  const previewD1Id = process.env.CLOUDFLARE_PREVIEW_D1_ID?.trim();
  const previewR2Bucket = process.env.CLOUDFLARE_PREVIEW_R2_BUCKET?.trim() || "rushuploads-preview";

  if (preview) {
    if (previewD1Id === PRODUCTION_D1_ID) {
      throw new Error(
        "Preview deployments cannot bind to the production D1 database. Set CLOUDFLARE_PREVIEW_D1_ID to a dedicated preview D1 UUID.",
      );
    }
    if (previewR2Bucket === PRODUCTION_R2_BUCKET) {
      throw new Error(
        "Preview deployments cannot bind to the production R2 bucket. Set CLOUDFLARE_PREVIEW_R2_BUCKET to a dedicated preview bucket.",
      );
    }
  }

  return {
    worker: {
      name: WORKER_NAME,
      // String entrypoint avoids circular Env typecheck errors under TS 6/7
      // (cloudflare/workers-sdk#17421). Omit in test mode because
      // @cloudflare/vitest-plugin resolves string entrypoints relative to disk
      // rather than bare package specifiers like @tanstack/react-start/server-entry.
      entrypoint: mode === "test" ? undefined : "@tanstack/react-start/server-entry",
      compatibilityDate: "2026-12-01",
      compatibilityFlags: ["nodejs_compat"],
      // No custom domain yet; served on workers.dev.
      workersDev: true,
      observability: {
        enabled: true,
      },
      env: {
        APP_NAME: bindings.text("rushuploads"),
        APP_ENV: bindings.text(preview ? "preview" : mode === "test" ? "test" : "production"),
        DB: preview
          ? bindings.d1(
              previewD1Id
                ? { id: previewD1Id, name: "rushuploads-preview" }
                : { name: "rushuploads-preview" },
            )
          : bindings.d1({
              id: PRODUCTION_D1_ID,
              name: "rushuploads",
            }),
        R2: bindings.r2({
          name: preview ? previewR2Bucket : PRODUCTION_R2_BUCKET,
        }),
      },
    },
  };
});
