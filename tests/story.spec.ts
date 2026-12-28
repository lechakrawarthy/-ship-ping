import { test, expect } from "@playwright/test";
test.use({
  channel: "chrome",
  baseURL: process.env.PREVIEW_URL || "http://127.0.0.1:3123",
});
test("only approved fields travel in the link", async ({ page, browser }) => {
  await page.goto("/studio?demo=proof");
  await page.getByText("Share a claim with its commit").click();
  await page.getByLabel("Before the change").fill("No voiceovers");
  await page.getByLabel("Pick a claim").selectOption({ index: 1 });
  await page.getByLabel("Supporting commit").selectOption({ index: 1 });
  await page.getByText("Preview public link").click();
  const link = await page.getByText("Open preview ↗").getAttribute("href");
  expect(link).not.toContain("Telugu");
  const reader = await browser.newPage({
    viewport: { width: 320, height: 780 },
  });
  await reader.goto(new URL(link!, page.url()).href);
  await expect(reader.getByText("No voiceovers")).toBeVisible();
  await expect(reader.getByText(/Inspect commit/)).toHaveAttribute(
    "href",
    /934e3d8/,
  );
  await page.getByLabel("Public claim").fill("user@example.org");
  await expect(page.getByText("Preview public link")).toBeDisabled();
  await expect(page.getByText("Open preview ↗")).toHaveCount(0);
  await reader.goto(new URL("/story#bad", page.url()).href);
  await expect(reader.getByText(/incomplete or unsafe/)).toBeVisible();
  await reader.close();
});
