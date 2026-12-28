import { test, expect, type Page } from "@playwright/test";

async function openDraftTools(page: Page) {
  const closed = page.locator(".draft-tools > details:not([open])");
  await expect(page.locator(".draft-tools > details")).toBeAttached();
  if (await closed.count()) await closed.locator(":scope > summary").click();
}
test.use({
  channel: "chrome",
  baseURL: process.env.PREVIEW_URL || "http://127.0.0.1:3123",
  launchOptions: {
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
    ],
  },
});
test("landing, local studio, voice and sample isolation", async ({
  page,
  context,
}) => {
  test.setTimeout(90000);
  await context.grantPermissions([
    "clipboard-read",
    "clipboard-write",
    "microphone",
  ]);
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.route("**/api/draft", (route) =>
    route.fulfill({ json: { text: route.request().postDataJSON().note } }),
  );
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: "test-results/home.png" });
  await page.getByText("Start a ping").click();
  await expect(page.getByText(/Local mode|Sarvam enabled/)).toBeVisible();
  await page.getByRole("button", { name: "Record", exact: true }).click();
  await expect(page.getByText("1s / 60s")).toBeVisible();
  await page.getByText("Stop", { exact: true }).click();
  await expect(page.locator("audio")).toBeVisible();
  await page
    .getByLabel("Voice note or typed update")
    .fill("I tested the microphone.");
  await page.route("**/api/commits?*", (route) =>
    route.fulfill({
      json: [
        {
          title: "Test sound",
          sha: "abcd123",
          url: "https://github.com/owner/repo/commit/abcd123",
        },
      ],
    }),
  );
  await page.getByLabel("Public GitHub repository").fill("owner/repo");
  await page.getByText("Fetch", { exact: true }).click();
  await page.getByText("Test sound", { exact: true }).click();
  await page.getByText(/Format draft|Generate with Sarvam 105B/).click();
  await openDraftTools(page);
  await expect(page.locator("#draft")).toHaveValue(/Test sound/);
  await page.getByRole("button", { name: "Rendered preview" }).click();
  await expect(page.locator(".rendered a")).toHaveAttribute(
    "href",
    "https://github.com/owner/repo/commit/abcd123",
  );
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByText("Copy Markdown").click();
  await expect(page.getByText(/Markdown copied/)).toBeVisible();
  await page.getByText(/Try sample/).click();
  await expect(page).toHaveURL(/demo=1/);
  await expect(page.locator("#draft")).toHaveValue(/Tanglish/);
  await openDraftTools(page);
  await page.screenshot({ path: "test-results/studio.png", fullPage: true });
  await page.getByText(/Leave sample/).click();
  await expect(page).toHaveURL(/\/studio$/);
  await expect(page.locator("#draft")).toHaveValue(/microphone/);
  await openDraftTools(page);
  await page.locator("#draft").fill("missing tags");
  await expect(page.getByText("Copy Markdown")).toBeDisabled();
});
test("phone width", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  for (const path of ["/", "/studio?demo=1"]) {
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(375);
    if (path === "/")
      await page.screenshot({ path: "test-results/mobile.png" });
  }
});
