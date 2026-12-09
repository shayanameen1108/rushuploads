import { afterEach, describe, expect, it } from "vitest";
import configFn, {
  PRODUCTION_D1_ID,
  PRODUCTION_R2_BUCKET,
  WORKER_NAME,
} from "../cloudflare.config";

const ORIGINAL_PREVIEW_D1 = process.env.CLOUDFLARE_PREVIEW_D1_ID;
const ORIGINAL_PREVIEW_R2 = process.env.CLOUDFLARE_PREVIEW_R2_BUCKET;

afterEach(() => {
  if (ORIGINAL_PREVIEW_D1 === undefined) {
    delete process.env.CLOUDFLARE_PREVIEW_D1_ID;
  } else {
    process.env.CLOUDFLARE_PREVIEW_D1_ID = ORIGINAL_PREVIEW_D1;
  }
  if (ORIGINAL_PREVIEW_R2 === undefined) {
    delete process.env.CLOUDFLARE_PREVIEW_R2_BUCKET;
  } else {
    process.env.CLOUDFLARE_PREVIEW_R2_BUCKET = ORIGINAL_PREVIEW_R2;
  }
});

describe("cloudflare.config.ts environment and preview isolation", () => {
  it("preserves the recorded production D1 UUID and R2 bucket in production mode", () => {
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
  });

  it("rejects preview configs that point at the production D1 database or R2 bucket", () => {
    process.env.CLOUDFLARE_PREVIEW_D1_ID = PRODUCTION_D1_ID;
    expect(() => configFn({ mode: "preview", isPreview: true })).toThrow(/production D1/i);

    delete process.env.CLOUDFLARE_PREVIEW_D1_ID;
    process.env.CLOUDFLARE_PREVIEW_R2_BUCKET = PRODUCTION_R2_BUCKET;
    expect(() => configFn({ mode: "preview", isPreview: true })).toThrow(/production R2/i);
  });
});
