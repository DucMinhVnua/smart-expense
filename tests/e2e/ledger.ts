import { randomBytes, randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
import { chromium, expect } from "@playwright/test";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { betterAuth } from "better-auth";
import { authOptions } from "../../src/server/auth/options";
import { seedCategories } from "../../db/seeds/categories";
import { signature } from "../../src/features/transactions/server/events";

async function run() {
  const host = "127.0.0.1",
    origin = "http://127.0.0.1:3791";
  const database = "postgresql://postgres:postgres@127.0.0.1:55791/postgres";
  const options = {
    BETTER_AUTH_URL: origin,
    BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
    GOOGLE_CLIENT_ID: "test",
    GOOGLE_CLIENT_SECRET: "test",
  };
  const client = await PGlite.create();
  const db = drizzle(client);
  await migrate(db, { migrationsFolder: "db/migrations" });
  await seedCategories(db);
  const fixture = betterAuth({
    ...authOptions(db, options),
    emailAndPassword: { enabled: true },
  });
  const response = await fixture.api.signUpEmail({
    body: { email: "lan@example.com", name: "Lan", password: "test-password" },
    headers: new Headers({ origin }),
    asResponse: true,
  });
  const cookie = response.headers
    .getSetCookie()
    .find((c) => c.includes("session_token="))!
    .split(";")[0];
  const socket = new PGLiteSocketServer({
    db: client,
    host,
    port: 55791,
    maxConnections: 12,
  });
  await socket.start();
  const browser = await chromium.launch({ channel: "chrome" });
  const server = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "-H", host, "-p", "3791"],
    {
      stdio: "inherit",
      windowsHide: true,
      env: {
        ...process.env,
        ...options,
        DATABASE_URL: database,
        DIRECT_DATABASE_URL: database,
        DISABLE_SERVER_ANALYTICS: "1",
        GEMINI_API_KEY: "test",
      },
    },
  );
  try {
    for (let i = 0; i < 50; i++) {
      if (server.exitCode !== null) throw Error("Test server failed to start");
      if (
        await fetch(origin + "/api/me")
          .then((r) => r.status === 401)
          .catch(() => false)
      )
        break;
      await wait(250);
    }
    const page = await browser.newPage({ baseURL: origin });
    page.setDefaultTimeout(6000);
    page.on("pageerror", (e) => console.error(e.message));
    page.on("response", (r) => {
      if (r.status() >= 400) console.log(r.status(), r.url());
    });
    await page.context().addCookies([
      {
        url: origin,
        name: cookie.slice(0, cookie.indexOf("=")),
        value: cookie.slice(cookie.indexOf("=") + 1),
      },
    ]);
    const me = await (await page.request.get("/api/me")).json();
    expect(me.name).toBe("Lan");
    expect(
      (await page.request.get("/api/transactions?date=2026-02-30")).status(),
    ).toBe(400);
    expect(
      (
        await page.request.post("/api/transactions/bulk", {
          data: { userId: me.id, items: [] },
        })
      ).status(),
    ).toBe(400);
    const success = page
      .getByRole("status")
      .filter({ hasText: /Đã .*giao dịch\./ });
    async function checkSuccess(message: string) {
      await expect(success).toHaveText(message);
      await expect(success).toBeInViewport({ ratio: 1 });
      await expect(success).not.toBeFocused();
    }
    for (const path of ["/budgets", "/transactions", "/inbox"]) {
      await page.goto(path);
      await page.getByRole("link", { name: "Nhập thủ công" }).first().click();
      await page.waitForURL("**/manual");
      await page.getByRole("button", { name: "Hủy", exact: true }).click();
      await page.waitForURL("**" + path);
      await expect(success).toHaveCount(0);
    }
    await page.goto("/manual");
    const category = page.getByRole("button", {
      name: "Danh mục",
      exact: true,
    });
    await category.press("Enter");
    await expect(page.getByRole("option", { name: "Ăn uống" })).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(category).toContainText("Di chuyển");
    await category.click();
    await page.getByRole("option", { name: "Ăn uống" }).click();
    const amount = page.locator("input[inputmode=decimal]").first();
    await amount.fill("80000");
    await page.getByLabel("Ghi chú").fill("Phở thử");
    const saveManual = page.getByText("Lưu giao dịch", { exact: true });
    await page.route(
      "**/api/transactions/bulk",
      (route) => route.fulfill({ status: 500, json: { error: "Lỗi lưu thử" } }),
      { times: 1 },
    );
    await saveManual.click();
    await expect(page.getByText("Lỗi lưu thử")).toBeVisible();
    await expect(success).toHaveCount(0);
    await saveManual.click();
    await page.locator(".line").first().waitFor();
    await checkSuccess("Đã lưu 1 giao dịch.");
    await expect(success).toBeHidden({ timeout: 6500 });
    await page.reload();
    await expect(page.locator(".line")).toHaveCount(1);
    await page.getByLabel("Tìm giao dịch").fill("abc");
    await expect(page.locator(".line")).toHaveCount(0);
    await page.getByLabel("Tìm giao dịch").clear();
    await page.getByLabel("Sửa Phở thử").click();
    const editDialog = page.getByRole("dialog", { name: "Sửa giao dịch" });
    await editDialog.getByRole("button", { name: "Ngày giao dịch" }).click();
    const calendar = page.getByRole("dialog", { name: "Ngày giao dịch" });
    await expect(calendar).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(calendar).toBeHidden();
    await expect(editDialog).toBeVisible();
    await amount.fill("85000");
    await page.getByText("Cập nhật", { exact: true }).click();
    await checkSuccess("Đã cập nhật giao dịch.");
    await expect(page.locator(".line")).toContainText("85,000");
    for (const width of [1280, 390, 320]) {
      await page.setViewportSize({ width, height: 800 });
      await category.click();
      await expect(
        page.getByRole("listbox", { name: "Danh mục" }),
      ).toBeInViewport({ ratio: 1 });
      if (process.env.CAPTURE_PICKERS)
        await page.screenshot({
          path: "node_modules/category" + width + ".png",
        });
      await page.keyboard.press("Escape");
      await page.getByRole("button", { name: "Ngày giao dịch" }).click();
      await expect(calendar).toBeInViewport({ ratio: 1 });
      if (process.env.CAPTURE_PICKERS)
        await page.screenshot({
          path: "node_modules/calendar" + width + ".png",
        });
      await calendar
        .getByRole("button", { name: "Hôm nay", exact: true })
        .click();
      await page.getByRole("button", { name: "Ngày giao dịch" }).click();
      await calendar.getByRole("button", { name: "Bỏ lọc" }).click();
    }
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.getByRole("button", { name: "Tháng hiển thị" }).click();
    await page.getByRole("option", { name: "Cả năm" }).click();
    await expect(page.locator(".line")).toHaveCount(1);
    await page.getByRole("button", { name: "Thu chi" }).click();
    await page.getByRole("option", { name: "Khoản thu" }).click();
    await expect(page.locator(".line")).toHaveCount(0);
    await page.goto("/budgets");
    const stage = page.locator("#content");
    const initialWidth = await stage.evaluate((el) => el.clientWidth);
    await page.getByText("Thiết lập", { exact: true }).click();
    expect(await stage.evaluate((el) => el.clientWidth)).toBe(initialWidth);
    const budgetDialog = page.getByRole("dialog", {
      name: "Thiết lập ngân sách",
    });
    const saveBudget = budgetDialog.getByRole("button", {
      name: "Lưu ngân sách",
    });
    for (const [width, height] of [
      [1280, 800],
      [390, 700],
      [320, 550],
    ]) {
      await page.setViewportSize({ width, height });
      await budgetDialog.locator('[name="total"]').focus();
      await expect(saveBudget).toBeInViewport({ ratio: 1 });
      const before = await saveBudget.boundingBox();
      if (process.env.CAPTURE_BUDGET)
        await budgetDialog.screenshot({
          path: "node_modules/modal" + width + ".png",
        });
      await budgetDialog.locator('[name="other"]').focus();
      await expect(budgetDialog.locator('[name="other"]')).toBeInViewport({
        ratio: 1,
      });
      await expect(
        budgetDialog.getByRole("heading", { level: 2 }),
      ).toBeInViewport({ ratio: 1 });
      expect(await saveBudget.boundingBox()).toEqual(before);
      expect(
        await budgetDialog.evaluate(
          (el) => el.scrollWidth <= el.clientWidth && el.scrollTop === 0,
        ),
      ).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(budgetDialog).toBeHidden();
    await page.getByText("Thiết lập", { exact: true }).click();
    await expect(budgetDialog.locator('[name="total"]')).toBeInViewport({
      ratio: 1,
    });
    await expect(page.locator('[name="salary"], [name="bonus"]')).toHaveCount(
      0,
    );
    await expect(page.locator('[name="investment"]')).toHaveCount(1);
    await page.locator('[name="total"]').fill("200000");
    await page.locator('[name="food"]').fill("100000");
    await page.getByText("Lưu ngân sách", { exact: true }).click();
    await expect(page.getByText("Đã cập nhật ngân sách.")).toBeVisible();
    await expect(page.locator(".warning")).toContainText("85%");
    await page.reload();
    await expect(page.locator(".warning")).toContainText("85%");
    await page.setViewportSize({ width: 390, height: 850 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(390);
    const day = new Intl.DateTimeFormat("sv-SE", {
      timeZone: "Asia/Ho_Chi_Minh",
    }).format(new Date());
    await page.route("**/api/ai/parse-expenses", (r) => {
      const items = [
        {
          note: "Bún",
          amount: 85000,
          categorySlug: "food",
          occurredAt: day + "T12:00:00+07:00",
          type: "expense" as const,
          confidence: 0.7,
        },
      ];
      const id = randomUUID();
      return r.fulfill({
        headers: {
          "X-Parse-Id": id,
          "X-Review-Signature": signature(
            options.BETTER_AUTH_SECRET,
            me.id,
            id,
            items,
          ),
        },
        json: { items, cached: false },
      });
    });
    await page.goto("/inbox");
    await page.locator("textarea").fill("Bún 85k");
    await page.getByText("Phân tích bằng AI").click();
    const save = page.getByText("Lưu 1 giao dịch", { exact: true });
    await expect(save).toBeDisabled();
    await expect(page.getByText(/Needs Review/)).toBeVisible();
    await expect(success).toHaveCount(0);
    await page.locator('input[type="checkbox"]').click();
    await save.click();
    await expect(page.locator(".line")).toHaveCount(2);
    await checkSuccess("Đã lưu 1 giao dịch.");
    await page.getByLabel("Xóa Bún").click();
    await page.getByText("Xác nhận xóa").click();
    await checkSuccess("Đã xóa giao dịch.");
    await expect(page.locator(".line")).toHaveCount(1);
    await page.reload();
    await expect(page.locator(".line")).toHaveCount(1);
    console.log("Ledger E2E passed");
  } finally {
    server.kill();
    await browser.close();
    await socket.stop();
    await client.close();
  }
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
