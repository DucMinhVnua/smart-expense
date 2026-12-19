import { categories } from "../../src/server/db/schema";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
export const defaults = [
  ["food", "Ăn uống"],
  ["transport", "Di chuyển"],
  ["shopping", "Mua sắm"],
  ["housing", "Nhà ở"],
  ["utilities", "Điện nước"],
  ["entertainment", "Giải trí"],
  ["health", "Sức khỏe"],
  ["education", "Giáo dục"],
  ["family", "Gia đình"],
  ["travel", "Du lịch"],
  ["salary", "Lương"],
  ["bonus", "Thưởng"],
  ["investment", "Đầu tư"],
  ["other", "Khác"],
].map(([slug, name]) => ({ slug, name }));
export function seedCategories<T extends PgQueryResultHKT>(db: PgDatabase<T>) {
  return db
    .insert(categories)
    .values(defaults)
    .onConflictDoNothing({ target: categories.slug })
    .returning({ slug: categories.slug });
}
