import { createHmac, timingSafeEqual } from "node:crypto";
import type { Bulk, Filters } from "../schemas/ledger";
import type { ParsedExpenseItem } from "../../inbox/schemas/parse";

export function signature(
  secret: string,
  userId: string,
  id: string,
  items: ParsedExpenseItem[],
) {
  const canonical = items.map((i) => [
    i.amount,
    i.type,
    i.categorySlug,
    i.note,
    i.occurredAt,
    i.confidence,
  ]);
  return createHmac("sha256", secret)
    .update(JSON.stringify(["review", userId, id, canonical]))
    .digest("hex");
}
export function verified(secret: string, userId: string, body: Bulk) {
  const r = body.review;
  return (
    !r ||
    (r.original.length === body.items.length &&
      timingSafeEqual(
        Buffer.from(r.signature),
        Buffer.from(signature(secret, userId, r.parseId, r.original)),
      ))
  );
}

export function saveEvent(body: Bulk) {
  const r = body.review;
  const saved_count = body.items.length;
  if (!r)
    return {
      name: "manual_transaction_saved",
      properties: {
        saved_count,
        after_ai_discarded: !!body.afterAiDiscarded,
        after_ai_error: !!body.afterAiError,
      },
    };
  const changes = body.items.map((v, i) => {
    const original = r.original[i];
    return [
      v.amount !== original.amount ? "price" : "",
      v.type !== original.type ? "type" : "",
      v.categorySlug !== original.categorySlug ? "category" : "",
    ].filter(Boolean);
  });
  const edited_fields = [...new Set(changes.flat())];
  const edited = changes.map(
    (fields, i) =>
      fields.length > 0 ||
      body.items[i].note !== r.original[i].note ||
      body.items[i].occurredAt !== r.original[i].occurredAt,
  );
  return {
    name: "ai_transactions_saved",
    properties: {
      parse_id: r.parseId,
      variant: "default",
      saved_count,
      has_edit: edited.some(Boolean),
      edited_item_count: edited.filter(Boolean).length,
      edited_fields,
      confidence: r.original.map((v) => v.confidence),
      edited_items: edited,
      review_latency_ms: r.reviewMs,
    },
  };
}
export function slowEvent(q: Filters, ms: number) {
  if (ms <= 800) return;
  return {
    name: "transactions_list_slow",
    properties: {
      latency_ms: ms,
      filter_keys: Object.keys(q).map((k) => (k === "q" ? "q_len" : k)),
      q_len: q.q?.length ?? 0,
    },
  };
}
export function undoEvent(
  row: { parseId: string | null; createdAt: Date },
  action: "edit" | "delete",
  now = Date.now(),
) {
  if (!row.parseId || now - row.createdAt.getTime() > 300000) return;
  return {
    name: "transaction_quick_undone",
    properties: {
      parse_id: row.parseId,
      variant: "default",
      action_type: action,
    },
  };
}
