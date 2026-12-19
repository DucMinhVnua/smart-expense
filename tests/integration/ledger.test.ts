import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { seedCategories } from "../../db/seeds/categories";
import { user } from "../../src/server/db/schema";
import { ledger } from "../../src/features/transactions/server/ledger";
import {
  bulkBody,
  query,
} from "../../src/features/transactions/schemas/ledger";
import {
  slowEvent,
  undoEvent,
  saveEvent,
  verified,
  signature,
} from "../../src/features/transactions/server/events";
const item = {
  amount: 50000,
  type: "expense",
  categorySlug: "food",
  occurredAt: "2026-11-30T17:00:00Z",
  note: "sensitive",
} as const;
const original = [{ ...item, confidence: 0.72 }];
const parseId = crypto.randomUUID();
const review = {
  parseId,
  original,
  signature: signature("test", "a", parseId, original),
};
test("strict inputs, review binding and privacy", () => {
  assert.equal(
    bulkBody.safeParse({ items: [item], userId: "b" }).success,
    false,
  );
  assert.equal(
    bulkBody.safeParse({ items: [{ ...item, amount: 0 }] }).success,
    false,
  );
  assert.equal(query.safeParse({ date: "2026-02-29" }).success, false);
  const body = bulkBody.parse({ items: [{ ...item, amount: 60000 }], review });
  assert.ok(verified("test", "a", body));
  assert.ok(!verified("test", "b", body));
  const event = saveEvent(body);
  assert.deepEqual(event.properties.edited_fields, ["price"]);
  assert.ok(!JSON.stringify(event).includes("sensitive"));
  assert.equal(slowEvent({ q: "sensitive" }, 800), undefined);
  assert.ok(
    !JSON.stringify(slowEvent({ q: "sensitive" }, 801)).includes("sensitive"),
  );
  assert.equal(
    undoEvent({ parseId, createdAt: new Date(0) }, "delete", 300001),
    undefined,
  );
});
test("user isolation, timezone, atomic batches, duplicates and budgets", async (t) => {
  const client = new PGlite();
  t.after(() => client.close());
  const db = drizzle(client);
  await migrate(db, { migrationsFolder: "db/migrations" });
  await seedCategories(db);
  await db
    .insert(user)
    .values(
      ["a", "b"].map((id) => ({ id, name: id, email: id + "@example.test" })),
    );
  const a = ledger(db, "a"),
    b = ledger(db, "b");
  const period = { year: 2026, month: 12 };
  const [row] = await a.write({ items: [item], review });
  assert.equal(row.parseId, parseId);
  assert.equal(
    (
      await a.list({
        ...period,
        date: "2026-12-01",
        categorySlug: "food",
        q: "SENS",
      })
    ).summary.expense,
    50000,
  );
  assert.equal((await a.list({ year: 2026, month: 11 })).items.length, 0);
  assert.equal((await b.list(period)).items.length, 0);
  await assert.rejects(b.write({ items: [item] }, row.id), { status: 404 });
  await assert.rejects(b.remove(row.id), { status: 404 });
  await assert.rejects(a.write({ items: [item] }), { status: 409 });
  await assert.rejects(
    a.write({ items: [item], review, confirmDuplicate: true }),
    { status: 409 },
  );
  await a.write({ items: [item], confirmDuplicate: true });
  await assert.rejects(
    a.write({
      items: [item, { ...item, categorySlug: "missing" }],
      confirmDuplicate: true,
    }),
    { status: 400 },
  );
  assert.equal((await a.list(period)).items.length, 2);
  const [updated] = await a.write(
    { items: [{ ...item, amount: 100, type: "income" }] },
    row.id,
  );
  assert.equal(undoEvent(updated, "edit")?.properties.parse_id, parseId);
  assert.equal((await a.list(period)).summary.income, 100);
  await a.remove(row.id);
  const manual = { ...item, occurredAt: "2026-12-03" };
  const saves = await Promise.allSettled([
    a.write({ items: [manual] }),
    a.write({ items: [manual] }),
  ]);
  if (saves[0].status === "rejected" && saves[1].status === "rejected")
    throw saves[0].reason;
  assert.equal(saves.filter((v) => v.status === "fulfilled").length, 1);
  await a.budget({
    period: "2026-12",
    monthlyBudget: 250000,
    limits: { food: 125000 },
  });
  const report = await a.list(period);
  assert.equal(report.summary.expense, 100000);
  assert.equal(report.summary.limits.food, 125000);
  assert.equal(report.summary.monthlyBudget, 250000);
  await assert.rejects(
    a.budget({
      period: "2026-12",
      monthlyBudget: 200000,
      limits: { travel: 75001 },
    }),
    { status: 400, message: "Danh mục vượt quá ngân sách" },
  );
  assert.deepEqual((await a.list(period)).summary.limits, { food: 125000 });
  await assert.rejects(
    a.budget({
      period: "2026-12",
      monthlyBudget: 250000,
      limits: { missing: 1 },
    }),
    { status: 400, message: "Danh mục không tồn tại." },
  );
  await client.exec("DELETE FROM categories WHERE slug = 'travel'");
  await a.budget({
    period: "2026-12",
    monthlyBudget: 250000,
    limits: { travel: 125000 },
  });
  assert.equal((await a.list(period)).summary.limits.travel, 125000);
  await a.budget({
    period: "2026-12",
    monthlyBudget: 250000,
    limits: { travel: null },
  });
  for (const slug of ["salary", "bonus"]) {
    await assert.rejects(
      a.budget({
        period: "2026-12",
        monthlyBudget: 1,
        limits: { [slug]: 500 },
      }),
      { status: 400 },
    );
  }
  assert.equal((await a.list(period)).summary.monthlyBudget, 250000);
  assert.deepEqual((await b.list(period)).summary.limits, {});
  await a.budget({
    period: "2026-12",
    monthlyBudget: null,
    limits: { food: null },
  });
  assert.deepEqual((await a.list(period)).summary.limits, {});
});
