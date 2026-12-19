import { loadEnvConfig } from "@next/env";
import { drizzle } from "drizzle-orm/node-postgres";
import { seedCategories } from "../db/seeds/categories";
loadEnvConfig(process.cwd(), true);
async function main() {
  const url = process.env.DIRECT_DATABASE_URL;
  if (!url) throw new Error("Missing DIRECT_DATABASE_URL");
  const db = drizzle(url);
  try {
    console.log("Categories added:", (await seedCategories(db)).length);
  } finally {
    await db.$client.end();
  }
}
main().catch(() => {
  console.error("Seed failed. Check database configuration and migrations.");
  process.exitCode = 1;
});
