import { test, expect } from "@playwright/test";
test.use({
  channel: "chrome",
  baseURL: process.env.PREVIEW_URL || "http://127.0.0.1:3123",
});
test("review tracking and opt-in snapshot, including mobile and reload", async ({
  page,
  browser,
}) => {
  await page.goto("/radar");
  await page.getByLabel("Public post URL").fill("https://dev.to/example/first");
  await page.getByLabel("Journal summary").fill("First recording");
  await page.getByLabel("Wall status").selectOption("Pending");
  await page.getByText("Save post").click();
  await expect(page.getByText("4/5")).toBeVisible();
  await page.getByLabel(/Review for/).selectOption("Approved");
  await page.reload();
  await expect(page.getByText("4", { exact: true })).toBeVisible();
  await expect(page.getByText("Create snapshot link")).toBeDisabled();
  await page.getByLabel("Include in journal").check();
  await page.getByText("Create snapshot link").click();
  const link = await page.getByLabel("Snapshot link").inputValue();
  expect(link).not.toContain("Approved");
  await page.screenshot({ path: "test-results/radar.png", fullPage: true });
  const reader = await browser.newPage({
    viewport: { width: 375, height: 780 },
  });
  await reader.goto(link);
  await expect(
    reader.locator(".replay").getByText("First recording"),
  ).toBeVisible();
  await expect(reader.getByText("Approved")).toHaveCount(0);
  await reader.close();
  await page.setViewportSize({ width: 375, height: 812 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    375,
  );
});
