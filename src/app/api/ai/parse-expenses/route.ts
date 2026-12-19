import { after } from "next/server";
import { signature } from "@/features/transactions/server/events";
import { eq } from "drizzle-orm";
import { isIP } from "node:net";
import { currentUser } from "@/server/auth";
import { db } from "@/server/db";
import { categories, user } from "@/server/db/schema";
import { env } from "@/server/config/env";
import { allowParse } from "@/server/rate-limit/ai";
import { trackParse } from "@/server/analytics/parse";
import { generate, ParseError } from "@/server/ai/gemini";
import { parseExpenses } from "@/features/inbox/server/parse";
import { maxInputLength, parseInput } from "@/features/inbox/schemas/parse";

export async function POST(request: Request) {
  const start = Date.now();
  const parseId = crypto.randomUUID();
  const headers = { "X-Parse-Id": parseId, "Cache-Control": "no-store" };
  let userId: string | undefined;
  try {
    const sessionUser = await currentUser();
    if (!sessionUser)
      return Response.json(
        { error: "Vui lòng đăng nhập." },
        { status: 401, headers },
      );
    userId = sessionUser.id;
    const input = parseInput.safeParse(await request.json().catch(() => null));
    if (!input.success) throw new ParseError("input");
    const ip = request.headers
      .get("x-vercel-forwarded-for")
      ?.split(",")[0]
      .trim();
    if (
      !(await allowParse(
        db,
        userId,
        process.env.VERCEL && ip && isIP(ip) ? ip : "local",
        env.BETTER_AUTH_SECRET,
      ))
    )
      throw new ParseError("limit");
    const [[profile], list] = await Promise.all([
      db
        .select({ currency: user.currency, timezone: user.timezone })
        .from(user)
        .where(eq(user.id, userId)),
      db
        .select({ slug: categories.slug })
        .from(categories)
        .orderBy(categories.slug),
    ]);
    if (!profile || !list.length) throw new ParseError("internal");
    const day = new Intl.DateTimeFormat("sv-SE", {
      timeZone: profile.timezone,
    }).format(new Date());
    const context = {
      userId,
      ...profile,
      day,
      slugs: list.map((row) => row.slug),
      model: env.GEMINI_MODEL,
    };
    const result = await parseExpenses(input.data.text, context, () =>
      generate(input.data.text, context, env.GEMINI_API_KEY),
    );
    const latency = Date.now() - start;
    after(() =>
      trackParse(sessionUser.id, parseId, latency, {
        item_count: result.items.length,
        confidence: result.items.map((item) => item.confidence),
        cached: result.cached,
      }),
    );
    return Response.json(result, {
      headers: {
        ...headers,
        "X-Review-Signature": signature(
          env.BETTER_AUTH_SECRET,
          userId,
          parseId,
          result.items,
        ),
      },
    });
  } catch (error) {
    const category = error instanceof ParseError ? error.category : "internal";
    const status =
      category === "empty" || category === "input"
        ? 400
        : category === "limit" || category === "quota"
          ? 429
          : 500;
    const latency = Date.now() - start;
    if (userId)
      after(() =>
        trackParse(userId!, parseId, latency, {
          http_status: status,
          error_category: category,
        }),
      );
    const message =
      category === "input"
        ? `Nhập nội dung từ 1 đến ${maxInputLength} ký tự.`
        : category === "empty"
          ? "Không tìm thấy giao dịch có số tiền."
          : status === 429
            ? "Đã đạt giới hạn. Hãy thử lại sau hoặc nhập tay."
            : "Không thể phân tích giao dịch. Hãy thử lại hoặc nhập tay.";
    return Response.json({ error: message }, { status, headers });
  }
}
