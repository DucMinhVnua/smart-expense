import { z } from "zod";
export const maxInputLength = 200;
export const parseInput = z.strictObject({
  text: z.string().max(maxInputLength).trim().min(1),
});
export const parsed = z.object({
  items: z
    .array(
      z.object({
        amount: z.number().positive().max(Number.MAX_SAFE_INTEGER),
        type: z.enum(["expense", "income"]),
        categorySlug: z.string().min(1),
        note: z.string().max(500),
        occurredAt: z.iso.datetime({ offset: true }),
        confidence: z.number().min(0).max(1),
      }),
    )
    .max(30),
});
export type ParsedExpenseItem = z.infer<typeof parsed>["items"][number];
export const needsReview = (item: ParsedExpenseItem) => item.confidence < 0.75;
