import { test, expect } from "@playwright/test";
test.use({
  channel: "chrome",
  baseURL: process.env.PREVIEW_URL || "http://127.0.0.1:3123",
});
test("Bulbul replay starts, pauses and navigates", async ({ page }) => {
  await page.goto("/journal?repo=lechakrawarthy/-ship-ping");
  await page.getByText("Play story").click();
  await expect
    .poll(() =>
      page
        .locator(".replay audio")
        .evaluate((el: HTMLAudioElement) => el.currentTime),
    )
    .toBeGreaterThan(0);
  await page.getByText("Pause").click();
  await page.getByLabel("Next chapter").click();
  await expect(page.locator(".replay")).toContainText("empty");
  await page.getByLabel("Chapter 3", { exact: true }).click();
  await expect(page.locator(".replay")).toContainText("Mayura");
});
