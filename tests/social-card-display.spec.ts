import { test, expect } from "@playwright/test";

test.use({ channel: "chrome", baseURL: process.env.PREVIEW_URL || "http://127.0.0.1:3123" });

test("disconnected cards leave drafting, previews and copy available", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.route("**/api/social/accounts", route => route.fulfill({ json: {
    accounts: Object.fromEntries(["x", "linkedin", "threads"].map(id => [id, { configured: false, account: null }])),
  } }));
  await page.goto("/studio");
  const cards = page.locator(".social-card");
  await expect(cards).toHaveCount(3);
  await expect(cards.getByText(/Connected/)).toHaveCount(0);
  await page.getByLabel("Voice note or typed update").fill("A small update from today.");
  await page.getByRole("button", { name: "Format draft" }).click();
  for (const name of ["x.com", "LinkedIn", "Threads"]) {
    await page.locator(".variant-tabs").getByRole("tab", { name, exact: true }).click();
    await expect(page.getByRole("region", { name: `${name} preview`, exact: true })).toBeVisible();
  }
  await page.getByText("Edit draft and copy", { exact: true }).click();
  await page.getByRole("button", { name: "Copy text" }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain("A small update from today.");
});

test("cards display the name supplied by the current response", async ({ page }) => {
  let name = "First Example";
  await page.route("**/api/social/accounts", route => route.fulfill({ json: {
    accounts: {
      x: { configured: true, account: { name, handle: "example" } },
      linkedin: { configured: false, account: null },
      threads: { configured: false, account: null },
    },
  } }));
  await page.goto("/studio");
  const card = page.locator('.social-card[data-platform="x"]');
  await expect(card.getByText("Connected as First Example")).toBeVisible();
  name = "Second Example";
  await page.reload();
  await expect(card.getByText("Connected as Second Example")).toBeVisible();
  await expect(card.getByText("Connected as First Example")).toHaveCount(0);
});
