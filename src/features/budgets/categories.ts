// Shared categories such as investment can still have expense transactions.
export function supportsExpenseLimit(slug: string) {
  return slug !== "salary" && slug !== "bonus";
}
