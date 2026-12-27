import { test, expect } from "@playwright/test";

test.use({ channel: "chrome", baseURL: process.env.PREVIEW_URL || "http://127.0.0.1:3123" });

test("connected account details appear in each preview", async ({ page }) => {
  const accounts = Object.fromEntries(["x", "linkedin", "threads"].map(platform => [
    platform,
    { configured: true, account: { name: `${platform} Example`, handle: `${platform}example`, headline: "Developer" } },
  ]));
  await page.route("**/api/social/accounts", route => route.fulfill({ json: { accounts } }));
  await page.goto("/studio");
  const tabs = page.locator(".variant-tabs");
  for (const [label, id] of [["X", "x"], ["LinkedIn", "linkedin"], ["Threads", "threads"]]) {
    await tabs.getByRole("tab", { name: label, exact: true }).click();
    const preview = page.getByRole("region", { name: `${label} preview`, exact: true });
    await expect(preview.getByText("Connected", { exact: false }).first()).toBeVisible();
    await expect(preview.locator("article").first()).toContainText(id === "threads" ? "threadsexample" : `${id} Example`);
    await expect(preview).toHaveAttribute("data-theme", id === "linkedin" ? "light" : "dark");
  }
});
