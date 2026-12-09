import { sql } from "drizzle-orm";
import { createDb } from "@/db";

export interface HealthEnv {
  APP_NAME: string;
  APP_ENV: string;
  DB: D1Database;
}

export async function createHealthResponse(env: HealthEnv): Promise<Response> {
  const headers = {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  };

  try {
    const db = createDb(env.DB);
    await db.get(sql`select 1`);
    return new Response(
      JSON.stringify({
        ok: true,
        appName: env.APP_NAME,
        env: env.APP_ENV,
        database: "ok",
      }),
      { status: 200, headers },
    );
  } catch {
    return new Response(
      JSON.stringify({
        ok: false,
        appName: env.APP_NAME,
        env: env.APP_ENV,
        database: "error",
      }),
      { status: 503, headers },
    );
  }
}
