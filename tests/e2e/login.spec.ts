import { test, expect } from "@playwright/test";
test.use({ channel: "chrome", baseURL: "http://localhost:3000" });
for (const width of [320, 390, 1440]) {
  test("login and workspace protection at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login$/);
    const signIn = page.getByRole("button", { name: "Đăng nhập bằng Google" });
    await expect(signIn).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(signIn).toBeFocused();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  });
}
