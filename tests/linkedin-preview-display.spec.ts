import { test, expect } from "@playwright/test";

test.use({ channel: "chrome", baseURL: process.env.PREVIEW_URL || "http://localhost:3123" });

for (const width of [1366, 390]) {
  test(`LinkedIn account appears in card and preview at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.route("**/api/auth/linkedin/status", route => route.fulfill({ json: {
      configured: true, connected: true, name: "Example Member", headline: "Developer",
    } }));
    await page.route("**/api/social/accounts", route => route.fulfill({ json: {
      accounts: { x: { configured: false, account: null }, threads: { configured: false, account: null } },
    } }));
    await page.goto("/studio");
    const cards = page.locator(".social-grid .social-card");
    await expect(cards).toHaveCount(1);
    await expect(page.locator('.social-card[data-platform="linkedin"]')).toContainText("Connected as Example Member");
    await page.getByLabel("Voice note or typed update").fill("A build update.");
    await page.getByRole("button", { name: "Format draft" }).click();
    await page.locator(".share-draft > summary").click();
    await page.locator(".variant-tabs").getByRole("tab", { name: "LinkedIn" }).click();
    const preview = page.getByRole("region", { name: "LinkedIn preview" });
    await expect(preview.locator("article")).toContainText("Example Member");
    await expect(preview.locator("article")).toContainText("Developer");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  });
}
