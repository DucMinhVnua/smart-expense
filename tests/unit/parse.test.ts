import test from "node:test";
import assert from "node:assert/strict";
import { createParser } from "../../src/features/inbox/server/parse";
import {
  parseInput,
  needsReview,
} from "../../src/features/inbox/schemas/parse";
import { ParseError } from "../../src/server/ai/gemini";
import { ingestionHost } from "../../src/shared/posthog-host";

test("map PostHog dashboard to the regional ingestion endpoint", () => {
  assert.equal(
    ingestionHost("https://us.posthog.com"),
    "https://us.i.posthog.com",
  );
  assert.equal(
    ingestionHost("https://eu.i.posthog.com"),
    "https://eu.i.posthog.com",
  );
});

const context = {
  userId: "1",
  day: "2026-12-19",
  currency: "VND",
  timezone: "Asia/Ho_Chi_Minh",
  slugs: ["food"],
  model: "sample",
};
const item = {
  amount: 60000,
  type: "expense",
  note: "Phở",
  categorySlug: "food",
  occurredAt: "2026-12-19T12:00:00+07:00",
  confidence: 0.75,
} as const;
test("reject blank text, client identity and mark only below threshold", () => {
  assert.equal(parseInput.safeParse({ text: " " }).success, false);
  assert.equal(parseInput.safeParse({ text: "a".repeat(200) }).success, true);
  assert.equal(
    parseInput.safeParse({ text: "a".repeat(200) + " " }).success,
    false,
  );
  assert.equal(
    parseInput.safeParse({ text: "abc", userId: "2" }).success,
    false,
  );
  assert.equal(needsReview(item), false);
  assert.equal(needsReview({ ...item, confidence: 0.74 }), true);
});
test("cache valid items only per user and local day", async () => {
  const parse = createParser();
  let calls = 0;
  const request = async () =>
    ++calls === 1
      ? { items: [{ ...item, categorySlug: "unknown" }] }
      : { items: [item] };
  assert.equal((await parse("text", context, request)).cached, false);
  assert.equal((await parse("text", context, request)).cached, true);
  await parse("text", { ...context, userId: "2" }, request);
  await parse("text", { ...context, day: "2026-12-20" }, request);
  assert.equal(calls, 4);
});
test("retry timeout and malformed output once, never retry empty or quota", async () => {
  for (const category of ["timeout", "schema", "empty", "quota"] as const) {
    let calls = 0;
    await assert.rejects(
      createParser()("x", context, async () => {
        calls++;
        if (category === "empty") return { items: [] };
        if (category === "schema") return {};
        throw new ParseError(category);
      }),
      { message: category },
    );
    assert.equal(calls, ["timeout", "schema"].includes(category) ? 2 : 1);
  }
});
