import assert from "node:assert/strict";
import test from "node:test";
import {
  duplicate,
  money,
  percentage,
  type Entry,
} from "../../src/features/transactions/ui/model";

test("format amounts with comma groups and preserve fractional digits", () => {
  assert.equal(money(123456789), "123,456,789 đ");
  assert.equal(money(1250.25), "1,250.25 đ");
  assert.equal(money(0), "0 đ");
});

test("budget alert starts at 80 percent", () => {
  assert.equal(percentage(79.99, 100), 79);
  assert.equal(percentage(80, 100), 80);
  assert.equal(percentage(100, 100), 100);
});
test("same day duplicates exclude current row and opposite types", () => {
  const row: Entry = {
    id: "1",
    name: "x",
    group: "food",
    amount: 12,
    income: false,
    date: "2026-01-01",
  };
  const sample = [row];
  assert.equal(duplicate(row, sample), false);
  assert.equal(duplicate({ ...row, id: "new" }, sample), true);
  assert.equal(duplicate({ ...row, id: "new", income: true }, sample), false);
});
