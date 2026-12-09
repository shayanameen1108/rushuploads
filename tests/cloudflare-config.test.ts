import { afterEach, describe, expect, it } from "vite-plus/test";
import configFn, {
  PRODUCTION_D1_ID,
  PRODUCTION_R2_BUCKET,
  WORKER_NAME,
} from "../cloudflare.config";

const ENV_KEYS = [
  "CLOUDFLARE_PREVIEW_D1_ID",
  "CLOUDFLARE_PREVIEW_R2_BUCKET",
  "CLOUDFLARE_STAGING_D1_ID",
  "CLOUDFLARE_STAGING_R2_BUCKET",
] as const;

const ORIGINAL_ENV = Object.fromEntries(ENV_KEYS.map((key) => [key, process.env[key]]));

afterEach(() => {
  for (const key of ENV_KEYS) {
    const value = ORIGINAL_ENV[key];
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
});

describe("cloudflare.config.ts environment and isolation", () => {
  it("preserves the recorded production D1 UUID, R2 bucket, and Send Email binding", () => {
    const resolved = configFn({ mode: "production", isPreview: false });

    expect(resolved.worker.name).toBe(WORKER_NAME);
    expect(resolved.worker.entrypoint).toBe("@tanstack/react-start/server-entry");
    expect(resolved.worker.env?.DB).toEqual({
      type: "d1",
      id: PRODUCTION_D1_ID,
      name: "rushuploads",
    });
    expect(resolved.worker.env?.R2).toEqual({
      type: "r2",
      name: PRODUCTION_R2_BUCKET,
    });
    expect(resolved.worker.env?.SEND_EMAIL).toEqual({
      type: "send-email",
    });
    expect(resolved.worker.env?.APP_ENV).toEqual({ type: "text", value: "production" });
  });

  it("isolates preview builds onto dedicated preview D1 and R2 bindings", () => {
    process.env.CLOUDFLARE_PREVIEW_D1_ID = "11111111-2222-3333-4444-555555555555";
    process.env.CLOUDFLARE_PREVIEW_R2_BUCKET = "rushuploads-pr-preview";

    const resolved = configFn({ mode: "preview", isPreview: true });

    expect(resolved.worker.env?.APP_ENV).toEqual({ type: "text", value: "preview" });
    expect(resolved.worker.env?.DB).toEqual({
      type: "d1",
      id: "11111111-2222-3333-4444-555555555555",
      name: "rushuploads-preview",
    });
    expect(resolved.worker.env?.R2).toEqual({
      type: "r2",
      name: "rushuploads-pr-preview",
    });
    expect(resolved.worker.env?.SEND_EMAIL).toEqual({ type: "send-email" });
  });

  it("isolates staging builds onto a dedicated staging Worker, D1, and R2", () => {
    process.env.CLOUDFLARE_STAGING_D1_ID = "22222222-3333-4444-5555-666666666666";
    process.env.CLOUDFLARE_STAGING_R2_BUCKET = "rushuploads-staging";

    const resolved = configFn({ mode: "staging", isPreview: false });

    expect(resolved.worker.name).toBe("rushuploads-staging");
    expect(resolved.worker.env?.APP_ENV).toEqual({ type: "text", value: "staging" });
    expect(resolved.worker.env?.DB).toEqual({
      type: "d1",
      id: "22222222-3333-4444-5555-666666666666",
      name: "rushuploads-staging",
    });
    expect(resolved.worker.env?.R2).toEqual({
      type: "r2",
      name: "rushuploads-staging",
    });
  });

  it.each([
    {
      label: "preview D1",
      mode: "preview",
      isPreview: true,
      envKey: "CLOUDFLARE_PREVIEW_D1_ID" as const,
      value: PRODUCTION_D1_ID,
      pattern: /production D1/i,
    },
    {
      label: "preview R2",
      mode: "preview",
      isPreview: true,
      envKey: "CLOUDFLARE_PREVIEW_R2_BUCKET" as const,
      value: PRODUCTION_R2_BUCKET,
      pattern: /production R2/i,
    },
    {
      label: "staging D1",
      mode: "staging",
      isPreview: false,
      envKey: "CLOUDFLARE_STAGING_D1_ID" as const,
      value: PRODUCTION_D1_ID,
      pattern: /production D1/i,
    },
    {
      label: "staging R2",
      mode: "staging",
      isPreview: false,
      envKey: "CLOUDFLARE_STAGING_R2_BUCKET" as const,
      value: PRODUCTION_R2_BUCKET,
      pattern: /production R2/i,
    },
  ])(
    "rejects $label configs targeting production resources",
    ({ mode, isPreview, envKey, value, pattern }) => {
      process.env[envKey] = value;
      expect(() => configFn({ mode, isPreview })).toThrow(pattern);
    },
  );
});
