import { test, expect } from "@playwright/test";
test.use({
  channel: "chrome",
  baseURL: process.env.PREVIEW_URL || "http://127.0.0.1:3123",
});
test("Voice Agents example excludes the consent turn and preserves planned work", async ({
  page,
}) => {
  await page.goto("/studio?demo=1");
  await page.getByText("Try the Voice Agents interview").click();
  await page.getByText("Use builder answers").click();
  const recap = page.getByLabel("Interview recap");
  await expect(recap).toHaveValue(/^I fixed the language switch/);
  await expect(recap).not.toHaveValue(/test interview|what changed/);
  await page.getByText("Use agent recap").click();
  await page.getByText("Add reviewed interview").click();
  await expect(page.getByLabel("Voice note or typed update")).toHaveValue(
    /Still planned: Native speaker/,
  );
});
