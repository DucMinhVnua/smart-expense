import { createHmac } from "node:crypto";
import { sql } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { aiLimits } from "../db/schema";

export async function allowParse<
  T extends PgQueryResultHKT,
  S extends Record<string, unknown>,
>(db: PgDatabase<T, S>, userId: string, ip: string, secret: string) {
  const digest = (value: string) =>
    createHmac("sha256", secret).update(value).digest("hex");
  const userKey = digest("user:" + userId);
  const minute = sql`date_trunc('minute', now())`;
  const counts = await db
    .insert(aiLimits)
    .values(
      [userKey, digest("ip:" + ip)].map((key) => ({
        key,
        windowStart: minute,
        hits: 1,
      })),
    )
    .onConflictDoUpdate({
      target: aiLimits.key,
      set: {
        windowStart: minute,
        hits: sql`case when ${aiLimits.windowStart}=excluded.window_start then ${aiLimits.hits}+1 else 1 end`,
      },
    })
    .returning();
  if (Math.random() < 0.01)
    await db
      .delete(aiLimits)
      .where(sql`${aiLimits.windowStart}<now()-interval '1 day'`);
  return counts.every((row) => row.hits <= (row.key === userKey ? 10 : 30));
}
