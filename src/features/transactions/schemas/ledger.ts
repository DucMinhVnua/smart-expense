import { z } from "zod";
import { parsed } from "../../inbox/schemas/parse";

const amount = z
  .number()
  .positive()
  .max(Number.MAX_SAFE_INTEGER)
  .refine((n) => Number(n.toFixed(2)) === n);
const slug = z.string().regex(/^[a-z0-9_-]{1,64}$/);
const kind = z.enum(["income", "expense"]);
const day = z.iso.date().refine((value) => !value.startsWith("0000"));
export const fields = z.strictObject({
  amount,
  type: kind,
  categorySlug: slug,
  note: z.string().trim().max(500),
  occurredAt: z.union([
    day,
    z.iso
      .datetime({ offset: true })
      .refine(
        (value) =>
          !value.startsWith("0000") && Number.isFinite(Date.parse(value)),
      ),
  ]),
});
const confirmDuplicate = z.boolean().optional();
export const editBody = fields.extend({ confirmDuplicate });
export const review = z.strictObject({
  parseId: z.uuid(),
  signature: z.string().regex(/^[a-f0-9]{64}$/),
  original: parsed.shape.items,
  reviewMs: z.int().min(0).optional(),
});
export const bulkBody = z.strictObject({
  items: z.array(fields).min(1).max(30),
  confirmDuplicate,
  review: review.optional(),
  afterAiDiscarded: z.boolean().optional(),
  afterAiError: z.boolean().optional(),
});
export type Bulk = z.infer<typeof bulkBody>;
export const query = z
  .strictObject({
    month: z.coerce.number().int().min(1).max(12).optional(),
    year: z.coerce.number().int().min(1).max(9999).optional(),
    date: day.optional(),
    categorySlug: slug.optional(),
    q: z.string().trim().max(200).optional(),
    type: kind.optional(),
  })
  .refine(
    (q) =>
      !q.date ||
      ((!q.year || Number(q.date.slice(0, 4)) === q.year) &&
        (!q.month || Number(q.date.slice(5, 7)) === q.month)),
  );
export type Filters = z.infer<typeof query>;
export const budgetBody = z.strictObject({
  period: z.string().regex(/^(?!0000)\d{4}-(0[1-9]|1[0-2])$/),
  monthlyBudget: amount.nullable(),
  limits: z.record(slug, amount.nullable()),
});
export type Budget = z.infer<typeof budgetBody>;
export type Profile = {
  currency: string;
  timezone: string;
  monthlyBudget: number | null;
};
export type Summary = Profile & {
  income: number;
  expense: number;
  limits: Record<string, number>;
};
export type Ledger = {
  items: {
    id: string;
    categorySlug: string;
    note: string;
    type: "expense" | "income";
    amount: number;
    occurredAt: string;
    date: string;
  }[];
  summary: Summary;
};
