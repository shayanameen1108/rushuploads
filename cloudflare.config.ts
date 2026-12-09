import { bindings, defineConfig } from "cf/config";
import cloudflareResources from "./cloudflare.resources.json" with { type: "json" };

export const WORKER_NAME = cloudflareResources.workerName;
export const PRODUCTION_D1_ID = cloudflareResources.productionD1Id;
export const PRODUCTION_R2_BUCKET = cloudflareResources.productionR2Bucket;

function assertIsolatedResources(
  target: "Preview" | "Staging",
  d1Id: string | undefined,
  r2Bucket: string,
  d1EnvVar: string,
  r2EnvVar: string,
): void {
  if (d1Id === PRODUCTION_D1_ID) {
    throw new Error(
      `${target} deployments cannot bind to the production D1 database. Set ${d1EnvVar} to a dedicated ${target.toLowerCase()} D1 UUID.`,
    );
  }
  if (r2Bucket === PRODUCTION_R2_BUCKET) {
    throw new Error(
      `${target} deployments cannot bind to the production R2 bucket. Set ${r2EnvVar} to a dedicated ${target.toLowerCase()} bucket.`,
    );
  }
}

export default defineConfig(({ mode, isPreview }) => {
  const preview = isPreview || mode === "preview";
  const staging = !preview && mode === "staging";

  const previewD1Id = process.env.CLOUDFLARE_PREVIEW_D1_ID?.trim();
  const previewR2Bucket =
    process.env.CLOUDFLARE_PREVIEW_R2_BUCKET?.trim() || cloudflareResources.previewR2Bucket;

  const stagingD1Id = process.env.CLOUDFLARE_STAGING_D1_ID?.trim();
  const stagingR2Bucket =
    process.env.CLOUDFLARE_STAGING_R2_BUCKET?.trim() || cloudflareResources.stagingR2Bucket;

  if (preview) {
    assertIsolatedResources(
      "Preview",
      previewD1Id,
      previewR2Bucket,
      "CLOUDFLARE_PREVIEW_D1_ID",
      "CLOUDFLARE_PREVIEW_R2_BUCKET",
    );
  } else if (staging) {
    assertIsolatedResources(
      "Staging",
      stagingD1Id,
      stagingR2Bucket,
      "CLOUDFLARE_STAGING_D1_ID",
      "CLOUDFLARE_STAGING_R2_BUCKET",
    );
  }

  const dbBinding = preview
    ? bindings.d1(
        previewD1Id
          ? { id: previewD1Id, name: cloudflareResources.previewD1Name }
          : { name: cloudflareResources.previewD1Name },
      )
    : staging
      ? bindings.d1(
          stagingD1Id
            ? { id: stagingD1Id, name: cloudflareResources.stagingD1Name }
            : { name: cloudflareResources.stagingD1Name },
        )
      : bindings.d1({
          id: PRODUCTION_D1_ID,
          name: WORKER_NAME,
        });

  const r2Bucket = preview ? previewR2Bucket : staging ? stagingR2Bucket : PRODUCTION_R2_BUCKET;

  const appEnv = preview
    ? "preview"
    : staging
      ? "staging"
      : mode === "test"
        ? "test"
        : "production";

  return {
    worker: {
      name: staging ? cloudflareResources.stagingWorkerName : WORKER_NAME,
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
        APP_NAME: bindings.text(WORKER_NAME),
        APP_ENV: bindings.text(appEnv),
        DB: dbBinding,
        R2: bindings.r2({
          name: r2Bucket,
        }),
        SEND_EMAIL: bindings.sendEmail(),
      },
    },
  };
});
