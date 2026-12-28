import { test, expect } from "@playwright/test";
test.use({
  channel: "chrome",
  baseURL: process.env.PREVIEW_URL || "http://127.0.0.1:3123",
});
test("keyless review shows only recorded results and leaves private edits alone", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const paid: string[] = [];
  page.on("request", (r) => {
    if (/api.sarvam.ai|api\/(review|draft)/.test(r.url())) paid.push(r.url());
  });
  await page.goto("/demo");
  await page.getByText("Reveal Prism results").click();
  await page.getByText("Show Gemma 4 edit").click();
  await page.getByText("Edit this example").click();
  await expect(page.locator(".record-line")).toHaveCount(6);
  await page.locator(".record-line").nth(2).locator("summary").click();
  await expect(page.getByText(/No matching evidence/).first()).toBeVisible();
  await page.getByText("Use recorded edit").click();
  await expect(page.locator(".record-line")).toHaveCount(0);
  await expect(page.locator("#draft")).not.toHaveValue(/40%/);
  await page.getByText("Copy Markdown").click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
    "plan to test",
  );
  await page.getByText("Restore previous").click();
  await expect(page.locator(".record-line")).toHaveCount(6);
  await page.locator("#draft").fill("Other");
  await expect(page.locator(".record-line")).toHaveCount(0);
  expect(paid).toEqual([]);
  expect(await page.evaluate(() => localStorage.getItem("ping-v1"))).toBeNull();
});
