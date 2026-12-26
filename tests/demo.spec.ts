import { test, expect } from "@playwright/test";
test.use({
  channel: "chrome",
  baseURL: process.env.PREVIEW_URL || "http://127.0.0.1:3123",
});
for (const width of [390, 1280])
  test("Evidence walkthrough " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.goto("/demo");
    await page.getByRole("button", { name: "తెలుగు" }).click();
    await expect(page.locator("video")).toHaveAttribute(
      "src",
      "/demo-15s-te-IN.mp4",
    );
    await page.getByText("Reveal Prism results").click();
    await expect(page.locator(".warn")).toHaveCount(3);
    await page.getByText("Show Gemma 4 edit").click();
    await expect(page.locator(".paper")).toContainText("I plan to test");
    await page.getByLabel("Reset example").click();
    await expect(page.locator(".paper")).toContainText("40%");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
  });
