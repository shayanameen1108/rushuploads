import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { createHealthResponse } from "@/lib/health";

describe("GET /api/health handler", () => {
  it("returns 200 JSON confirming D1 reachability and environment metadata", async () => {
    const response = await createHealthResponse(env);

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/json");
    expect(response.headers.get("cache-control")).toBe("no-store");

    const body = await response.json();
    expect(body).toEqual({
      ok: true,
      appName: "rushuploads",
      env: "test",
      database: "ok",
    });
  });

  it("returns 503 JSON when D1 queries fail", async () => {
    const brokenDb = {
      prepare() {
        throw new Error("D1 unavailable");
      },
    } as unknown as D1Database;

    const response = await createHealthResponse({
      ...env,
      DB: brokenDb,
    });

    expect(response.status).toBe(503);
    const body = await response.json();
    expect(body).toEqual({
      ok: false,
      appName: "rushuploads",
      env: "test",
      database: "error",
    });
  });
});
