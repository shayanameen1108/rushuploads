import serverEntry from "@tanstack/react-start/server-entry";
import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vite-plus/test";
import { createDb, schema } from "@/db";

describe("HTTP Worker entrypoint (TanStack Start SSR)", () => {
  it("serves GET / with Worker-rendered HTML from @tanstack/react-start/server-entry", async () => {
    const response = await serverEntry.fetch(new Request("https://rushuploads.example/"));
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/html");
    expect(html).toContain("<h1");
    expect(html).toContain("rushuploads");
    expect(html).toContain("Ping server");
  });

  it("returns 404 for unknown routes", async () => {
    const response = await serverEntry.fetch(
      new Request("https://rushuploads.example/does-not-exist"),
    );

    expect(response.status).toBe(404);
  });
});

describe("Drizzle D1 migrations", () => {
  it("applies committed SQL migrations and enforces the uploads schema in Miniflare D1", async () => {
    const db = createDb(env.DB);
    const createdAt = new Date("2026-12-08T12:00:00.000Z");

    await db.insert(schema.uploads).values({
      id: "upl_01",
      objectKey: "uploads/2026/sample.pdf",
      filename: "sample.pdf",
      contentType: "application/pdf",
      sizeBytes: 4096,
      createdAt,
    });

    const rows = await db
      .select()
      .from(schema.uploads)
      .where(eq(schema.uploads.id, "upl_01"))
      .limit(1);

    expect(rows).toEqual([
      {
        id: "upl_01",
        objectKey: "uploads/2026/sample.pdf",
        filename: "sample.pdf",
        contentType: "application/pdf",
        sizeBytes: 4096,
        createdAt,
      },
    ]);

    let duplicateError: unknown;
    try {
      await db.insert(schema.uploads).values({
        id: "upl_02",
        objectKey: "uploads/2026/sample.pdf",
        filename: "duplicate.pdf",
        contentType: "application/pdf",
        sizeBytes: 128,
        createdAt,
      });
    } catch (error) {
      duplicateError = error;
    }

    expect(duplicateError).toBeInstanceOf(Error);
    expect(String((duplicateError as { cause?: unknown }).cause ?? duplicateError)).toMatch(
      /UNIQUE/i,
    );
  });
});
