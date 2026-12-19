import type { Entry } from "./model";
export function fields(row: Entry) {
  return {
    type: row.income ? "income" : "expense",
    amount: row.amount,
    categorySlug: row.group,
    note: row.name,
    occurredAt:
      row.originalDate === row.date && row.occurredAt
        ? row.occurredAt
        : row.date,
  };
}
export async function requestJson<T>(
  url: string,
  method = "GET",
  body?: Record<string, unknown>,
): Promise<T> {
  const response = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const data = await response.json();
  if (response.status === 401) {
    window.location.replace("/login");
    throw Error("Phiên đã hết hạn.");
  }
  if (
    response.status === 409 &&
    !body?.confirmDuplicate &&
    data.code === "duplicate" &&
    window.confirm(data.error)
  ) {
    return requestJson(url, method, { ...body, confirmDuplicate: true });
  }
  if (!response.ok)
    throw Error(data.error || "Không thể cập nhật. Vui lòng thử lại.");
  return data;
}
export function problem(e: unknown) {
  return e instanceof Error &&
    !(e instanceof TypeError) &&
    !(e instanceof SyntaxError)
    ? e.message
    : "Không thể kết nối. Vui lòng thử lại.";
}
