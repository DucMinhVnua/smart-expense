import { createHash } from "node:crypto";
import { parsed, type ParsedExpenseItem } from "../schemas/parse";
import { ParseError, type Context } from "../../../server/ai/gemini";

export function createParser() {
  const cache = new Map<
    string,
    { until: number; items: ParsedExpenseItem[] }
  >();
  return async function parse(
    text: string,
    c: Context,
    request: () => Promise<unknown>,
  ) {
    const key = createHash("sha256")
      .update(JSON.stringify([c, text]))
      .digest("hex");
    const now = Date.now();
    for (const [k, v] of cache) if (v.until <= now) cache.delete(k);
    const hit = cache.get(key);
    if (hit) return { items: hit.items, cached: true };
    for (let attempt = 0; ; attempt++) {
      try {
        const result = parsed.safeParse(await request());
        if (
          !result.success ||
          result.data.items.some(
            (i) =>
              !c.slugs.includes(i.categorySlug) ||
              !Number.isFinite(Date.parse(i.occurredAt)),
          )
        )
          throw new ParseError("schema");
        const { items } = result.data;
        if (!items.length) throw new ParseError("empty");
        if (cache.size >= 200) cache.delete(cache.keys().next().value!);
        cache.set(key, { items, until: now + 900000 });
        return { items, cached: false };
      } catch (e) {
        if (
          attempt ||
          !(e instanceof ParseError) ||
          !["timeout", "schema"].includes(e.category)
        )
          throw e;
      }
    }
  };
}
export const parseExpenses = createParser();
