import { defaults } from "../../../../db/seeds/categories";
import { and, eq, sql, gte, lt, or, ne } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import {
  user,
  categories as c,
  transactions as t,
  categoryBudgets as b,
} from "../../../server/db/schema";
import type { Budget, Bulk, Filters, Profile } from "../schemas/ledger";
import { supportsExpenseLimit } from "../../budgets/categories";
export class LedgerError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message);
  }
}
export function ledger<
  T extends PgQueryResultHKT,
  S extends Record<string, unknown>,
>(db: PgDatabase<T, S>, uid: string) {
  const owned = eq(t.userId, uid);
  async function profile(): Promise<Profile> {
    const [p] = await db
      .select({
        timezone: user.timezone,
        currency: user.currency,
        monthlyBudget: user.monthlyBudget,
      })
      .from(user)
      .where(eq(user.id, uid));
    if (!p) throw new LedgerError(401, "Phiên đã hết hạn.");
    return {
      ...p,
      monthlyBudget: p.monthlyBudget === null ? null : Number(p.monthlyBudget),
    };
  }
  async function list(q: Filters) {
    const p = await profile();
    const today = new Intl.DateTimeFormat("sv-SE", {
      timeZone: p.timezone,
    }).format(new Date());
    const year = q.year ?? Number(today.slice(0, 4));
    const month = q.month ?? (q.year ? undefined : Number(today.slice(5, 7)));
    const start =
      q.date ??
      String(year).padStart(4, "0") +
        "-" +
        String(month ?? 1).padStart(2, "0") +
        "-01";
    const span = q.date ? "1 day" : month ? "1 month" : "1 year";
    const from = sql`${start}::timestamp at time zone ${p.timezone}`;
    const until = sql`(${start}::timestamp + ${span}::interval) at time zone ${p.timezone}`;
    const search = q.q?.toLowerCase();
    const [items, budgets] = await Promise.all([
      db
        .select({
          id: t.id,
          userId: t.userId,
          categoryId: t.categoryId,
          categorySlug: c.slug,
          type: t.type,
          note: t.note,
          amount: t.amount,
          occurredAt: t.occurredAt,
          source: t.source,
          parseId: t.parseId,
          date: sql<string>`to_char(${t.occurredAt} at time zone ${p.timezone}, 'YYYY-MM-DD')`,
        })
        .from(t)
        .innerJoin(c, eq(c.id, t.categoryId))
        .where(
          and(
            owned,
            gte(t.occurredAt, from),
            lt(t.occurredAt, until),
            q.categorySlug ? eq(c.slug, q.categorySlug) : undefined,
            q.type ? eq(t.type, q.type) : undefined,
            search
              ? sql`strpos(lower(${t.note} || ' ' || ${c.name}),${search})>0`
              : undefined,
          ),
        )
        .orderBy(sql`${t.occurredAt} desc, ${t.createdAt} desc, ${t.id}`),
      db
        .select({
          slug: c.slug,
          limit: sql<
            string | null
          >`coalesce(${b.budgetLimit},${c.budgetLimit})`,
        })
        .from(c)
        .leftJoin(
          b,
          and(
            eq(b.categoryId, c.id),
            eq(b.userId, uid),
            eq(b.budgetMonth, start.slice(0, 7) + "-01"),
          ),
        ),
    ]);
    const totals = { income: 0, expense: 0 };
    const result = items.map((row) => {
      const amount = Number(row.amount);
      totals[row.type] += Math.round(amount * 100);
      return { ...row, amount };
    });
    return {
      items: result,
      summary: {
        ...p,
        expense: totals.expense / 100,
        income: totals.income / 100,
        limits:
          span === "1 year"
            ? {}
            : Object.fromEntries(
                budgets
                  .filter((v) => v.limit && supportsExpenseLimit(v.slug))
                  .map((v) => [v.slug, Number(v.limit)]),
              ),
      },
    };
  }
  async function write(body: Bulk, id?: string) {
    return db.transaction(async (tx) => {
      // Serialize duplicate checks and writes for this user only.
      const [p] = await tx
        .select({ tz: user.timezone })
        .from(user)
        .where(eq(user.id, uid))
        .for("update");
      if (!p) throw new LedgerError(401, "Phiên đã hết hạn.");
      const catalog = await tx.select().from(c);
      const values = body.items.map((item) => {
        const category = catalog.find((x) => x.slug === item.categorySlug);
        if (!category) throw new LedgerError(400, "Danh mục không hợp lệ.");
        const occurredAt =
          item.occurredAt.length === 10
            ? sql`(${item.occurredAt}::date + time '12:00') at time zone ${p.tz}`
            : new Date(item.occurredAt);
        return {
          categoryId: category.id,
          note: item.note,
          type: item.type,
          amount: String(item.amount),
          occurredAt,
        };
      });
      if (body.review) {
        const [existing] = await tx
          .select({ id: t.id })
          .from(t)
          .where(and(owned, eq(t.parseId, body.review.parseId)))
          .limit(1);
        if (existing) throw new LedgerError(409, "Kết quả AI này đã được lưu.");
      }
      if (!body.confirmDuplicate) {
        const [match] = await tx
          .select({ id: t.id })
          .from(t)
          .where(
            and(
              owned,
              id ? ne(t.id, id) : undefined,
              or(
                ...values.map((v) =>
                  and(
                    eq(t.type, v.type),
                    eq(t.amount, v.amount),
                    eq(t.categoryId, v.categoryId),
                    sql`(${t.occurredAt} at time zone ${p.tz})::date = ((${v.occurredAt})::timestamptz at time zone ${p.tz})::date`,
                  ),
                ),
              ),
            ),
          )
          .limit(1);
        const keys = body.items.map((v) =>
          [
            v.amount,
            v.type,
            v.categorySlug,
            v.occurredAt.length === 10
              ? v.occurredAt
              : new Intl.DateTimeFormat("sv-SE", { timeZone: p.tz }).format(
                  new Date(v.occurredAt),
                ),
          ].join(":"),
        );
        if (match || new Set(keys).size < keys.length)
          throw new LedgerError(
            409,
            "Có giao dịch tương tự. Xác nhận đây là khoản riêng.",
            "duplicate",
          );
      }
      if (id) {
        const [updated] = await tx
          .update(t)
          .set(values[0])
          .where(and(owned, eq(t.id, id)))
          .returning();
        if (!updated) throw new LedgerError(404, "Không tìm thấy giao dịch.");
        return [updated];
      }
      return tx
        .insert(t)
        .values(
          values.map((v) => ({
            ...v,
            userId: uid,
            source: body.review
              ? ("ai_assisted" as const)
              : ("manual" as const),
            parseId: body.review?.parseId ?? null,
          })),
        )
        .returning();
    });
  }
  async function remove(id: string) {
    const [row] = await db
      .delete(t)
      .where(and(owned, eq(t.id, id)))
      .returning();
    if (!row) throw new LedgerError(404, "Không tìm thấy giao dịch.");
    return row;
  }
  async function budget(input: Budget) {
    await db.transaction(async (tx) => {
      await tx
        .update(user)
        .set({ monthlyBudget: input.monthlyBudget?.toString() ?? null })
        .where(eq(user.id, uid));
      const catalog = await tx.select().from(c);
      const budgetMonth = input.period + "-01";
      for (const [slug, value] of Object.entries(input.limits)) {
        if (value !== null && !supportsExpenseLimit(slug))
          throw new LedgerError(
            400,
            "Không thể đặt hạn mức chi cho danh mục thu nhập.",
          );
        let categoryId = catalog.find((x) => x.slug === slug)?.id;
        if (!categoryId) {
          const category = defaults.find((item) => item.slug === slug);
          if (!category) throw new LedgerError(400, "Danh mục không tồn tại.");
          if (value === null) continue;
          await tx
            .insert(c)
            .values(category)
            .onConflictDoNothing({ target: c.slug });
          const [saved] = await tx
            .select({ id: c.id })
            .from(c)
            .where(eq(c.slug, slug));
          categoryId = saved.id;
        }
        if (value === null)
          await tx
            .delete(b)
            .where(
              and(
                eq(b.userId, uid),
                eq(b.categoryId, categoryId),
                eq(b.budgetMonth, budgetMonth),
              ),
            );
        else
          await tx
            .insert(b)
            .values({
              userId: uid,
              categoryId,
              budgetMonth,
              budgetLimit: String(value),
            })
            .onConflictDoUpdate({
              target: [b.userId, b.budgetMonth, b.categoryId],
              set: { budgetLimit: String(value) },
            });
      }
      if (input.monthlyBudget !== null) {
        const [result] = await tx
          .select({
            over: sql<boolean>`coalesce(sum(coalesce(${b.budgetLimit}, ${c.budgetLimit})), 0) > ${input.monthlyBudget}::numeric`,
          })
          .from(c)
          .leftJoin(
            b,
            and(
              eq(b.categoryId, c.id),
              eq(b.userId, uid),
              eq(b.budgetMonth, budgetMonth),
            ),
          )
          .where(and(ne(c.slug, "salary"), ne(c.slug, "bonus")));
        if (result.over)
          throw new LedgerError(400, "Danh mục vượt quá ngân sách");
      }
    });
  }
  return { profile, list, write, remove, budget };
}
