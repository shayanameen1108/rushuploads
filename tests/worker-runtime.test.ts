import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { readMeta, writeMeta } from "@/lib/meta";

describe("Worker runtime bindings (Miniflare via cloudflare.config.ts)", () => {
  it("loads Worker text bindings from cloudflare.config.ts in test mode", () => {
    expect(env.APP_NAME).toBe("rushuploads");
    expect(env.APP_ENV).toBe("test");
  });

  it("persists and reads metadata in D1 via Drizzle ORM using applied SQL migrations", async () => {
    const now = new Date("2026-12-08T12:00:00.000Z");
    await writeMeta(env.DB, "canary.version", "cf-1.0.0", now);

    const record = await readMeta(env.DB, "canary.version");
    expect(record).toEqual({
      key: "canary.version",
      value: "cf-1.0.0",
      updatedAt: now,
    });
  });

  it("round-trips objects through the R2 binding offline", async () => {
    await env.R2.put("canary/ping.txt", "ok", {
      httpMetadata: { contentType: "text/plain" },
    });

    const object = await env.R2.get("canary/ping.txt");
    expect(object).not.toBeNull();
    expect(await object?.text()).toBe("ok");
  });
});
