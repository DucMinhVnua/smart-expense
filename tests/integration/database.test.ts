import assert from "node:assert/strict";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { seedCategories } from "../../db/seeds/categories";
import { allowParse } from "../../src/server/rate-limit/ai";
import {
  user,
  categories,
  transactions,
  categoryBudgets,
  aiLimits,
} from "../../src/server/db/schema";

test("migration, repeatable seeds and financial constraints", async (t) => {
  const client = new PGlite();
  t.after(() => client.close());
  const db = drizzle(client);
  for (let i = 0; i < 2; i++)
    await migrate(db, { migrationsFolder: "db/migrations" });
  assert.equal((await seedCategories(db)).length, 14);
  assert.equal((await seedCategories(db)).length, 0);
  await db.transaction(async (tx) => {
    for (let i = 0; i < 11; i++)
      assert.equal(await allowParse(tx, "same", "ip" + i, "test"), i < 10);
    for (let i = 0; i < 31; i++)
      assert.equal(await allowParse(tx, "user" + i, "shared", "test"), i < 30);
    const limits = await tx.select().from(aiLimits);
    assert.ok(limits.every((row) => /^[a-f0-9]{64}$/.test(row.key)));
  });
  const [category] = await db.select().from(categories);
  const [first] = await db
    .insert(user)
    .values(
      ["a", "b"].map((id) => ({ id, name: id, email: id + "@example.com" })),
    )
    .returning();
  assert.equal(first.currency, "VND");
  assert.equal(first.timezone, "Asia/Ho_Chi_Minh");
  const budget = {
    userId: "a",
    categoryId: category.id,
    budgetMonth: "2026-12-01",
    budgetLimit: "1000",
  };
  await db.insert(categoryBudgets).values([budget, { ...budget, userId: "b" }]);
  await assert.rejects(
    db.insert(categoryBudgets).values(budget).execute(),
    sqlState("23505"),
  );
  const row = {
    userId: "a",
    categoryId: category.id,
    type: "expense",
    source: "manual",
    occurredAt: new Date(),
    amount: "10.50",
  } as const;
  await db.insert(transactions).values(row);
  for (const amount of ["0", "-1", "NaN"])
    await assert.rejects(
      db
        .insert(transactions)
        .values({ ...row, amount })
        .execute(),
      sqlState("23514"),
    );
  await assert.rejects(
    db
      .insert(transactions)
      .values({ ...row, source: "ai_assisted" })
      .execute(),
    sqlState("23514"),
  );
  await assert.rejects(
    db
      .insert(transactions)
      .values({ ...row, userId: "missing" })
      .execute(),
    sqlState("23503"),
  );
});

function sqlState(code: string) {
  return (error: unknown) =>
    error instanceof Error &&
    error.cause instanceof Error &&
    "code" in error.cause &&
    error.cause.code === code;
}
