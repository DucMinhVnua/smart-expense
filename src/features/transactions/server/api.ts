import "server-only";
import { after } from "next/server";
import { z } from "zod";
import { currentUser } from "@/server/auth";
import { db } from "@/server/db";
import { env } from "@/server/config/env";
import { capture } from "@/server/analytics/parse";
import { ledger, LedgerError } from "./ledger";
import { verified, saveEvent, slowEvent, undoEvent } from "./events";
import { bulkBody, query, editBody, budgetBody } from "../schemas/ledger";
function json(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
export async function handle(
  req: Request,
  action: "list" | "bulk" | "edit" | "delete" | "budget",
  id?: string,
) {
  const start = Date.now();
  try {
    const session = await currentUser();
    if (!session) return json({ error: "Vui lòng đăng nhập." }, 401);
    const uid = session.id;
    const book = ledger(db, uid);
    function track(event?: {
      name: string;
      properties: Record<string, unknown>;
    }) {
      if (event) after(() => capture(uid, event.name, event.properties));
    }
    if (action === "list") {
      const q = query.parse(Object.fromEntries(new URL(req.url).searchParams));
      const response = json(await book.list(q));
      track(slowEvent(q, Date.now() - start));
      return response;
    }
    const origin = req.headers.get("origin");
    if (origin && origin !== new URL(env.BETTER_AUTH_URL).origin)
      return json({ error: "Nguồn yêu cầu không hợp lệ." }, 403);
    if (action === "delete") {
      const row = await book.remove(z.uuid().parse(id));
      track(undoEvent(row, "delete"));
      return json({ deleted: true });
    }
    const payload = await req.json().catch(() => null);
    if (action === "budget") {
      await book.budget(budgetBody.parse(payload));
      return json({ saved: true });
    }
    if (action === "edit") {
      const { confirmDuplicate, ...item } = editBody.parse(payload);
      const [row] = await book.write(
        { items: [item], confirmDuplicate },
        z.uuid().parse(id),
      );
      track(undoEvent(row, "edit"));
      return json({ ...row, amount: Number(row.amount) });
    }
    const body = bulkBody.parse(payload);
    if (!verified(env.BETTER_AUTH_SECRET, uid, body))
      return json(
        { error: "Kết quả AI không hợp lệ. Vui lòng phân tích lại." },
        400,
      );
    const transactions = await book.write(body);
    track(saveEvent(body));
    return json({
      savedCount: transactions.length,
      transactions: transactions.map((row) => ({
        ...row,
        amount: Number(row.amount),
      })),
    });
  } catch (e) {
    if (e instanceof z.ZodError)
      return json(
        { error: "Dữ liệu không hợp lệ. Kiểm tra số tiền, ngày và danh mục." },
        400,
      );
    if (e instanceof LedgerError)
      return json({ error: e.message, code: e.code }, e.status);
    return json({ error: "Không thể xử lý yêu cầu. Vui lòng thử lại." }, 500);
  }
}
