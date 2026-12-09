import { eq } from "drizzle-orm";
import { createDb, schema } from "@/db";

export interface MetaRecord {
  key: string;
  value: string;
  updatedAt: Date;
}

export async function writeMeta(
  d1: D1Database,
  key: string,
  value: string,
  updatedAt: Date = new Date(),
): Promise<MetaRecord> {
  const db = createDb(d1);
  await db.insert(schema.appMeta).values({ key, value, updatedAt }).onConflictDoUpdate({
    target: schema.appMeta.key,
    set: { value, updatedAt },
  });

  return { key, value, updatedAt };
}

export async function readMeta(d1: D1Database, key: string): Promise<MetaRecord | null> {
  const db = createDb(d1);
  const rows = await db.select().from(schema.appMeta).where(eq(schema.appMeta.key, key)).limit(1);
  const row = rows[0];
  if (!row) return null;

  return {
    key: row.key,
    value: row.value,
    updatedAt: row.updatedAt,
  };
}
