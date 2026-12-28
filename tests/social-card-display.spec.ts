import { test, expect } from "@playwright/test";

test.use({ channel: "chrome", baseURL: process.env.PREVIEW_URL || "http://127.0.0.1:3123" });

test("disconnected cards leave drafting, previews and copy available", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.route("**/api/social/accounts", route => route.fulfill({ json: {
    accounts: Object.fromEntries(["x", "linkedin", "threads"].map(id => [id, { configured: false, account: null }])),
  } }));
  await page.route("**/api/auth/x/status", route => route.fulfill({ json: {
    configured: false, connected: false, name: null, id: null, publishing: false,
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

test("x.com card displays the name supplied by the current status response", async ({ page }) => {
  let name = "@FirstExample";
  await page.route("**/api/auth/x/status", route => route.fulfill({ json: {
    configured: true, connected: true, name, id: "x-1", publishing: true,
  } }));
  await page.route("**/api/social/accounts", route => route.fulfill({ json: {
    accounts: {
      x: { configured: false, account: null },
      linkedin: { configured: false, account: null },
      threads: { configured: false, account: null },
    },
  } }));
  await page.goto("/studio");
  const card = page.locator('.social-card[data-platform="x"]');
  await expect(card.getByText("Connected as @FirstExample")).toBeVisible();
  await expect(card.getByText("Posting enabled")).toBeVisible();
  name = "@SecondExample";
  await page.reload();
  await expect(card.getByText("Connected as @SecondExample")).toBeVisible();
  await expect(card.getByText("Connected as @FirstExample")).toHaveCount(0);
});
