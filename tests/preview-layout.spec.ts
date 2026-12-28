import { test, expect } from "@playwright/test";

test.use({
  channel: "chrome",
  baseURL: process.env.PREVIEW_URL || "http://127.0.0.1:3123",
});

const tags = "@SarvamAI @SarvamForDevs #SarvamYearEndHackathon";
const draft = "Fixed the callback.\n\n## Related commits\n\n" +
  "- [abc123](https://github.com/example/project/commit/abc123) Fix callback\n\n" + tags;

for (const width of [1366, 390]) {
  test(`social preview layout at ${width}px`, async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.setViewportSize({ width, height: 900 });
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", message => {
      if (message.type() === "error") errors.push(message.text());
    });
    await page.goto("/studio");
    await page.getByLabel("Voice note or typed update").fill("A short update.");
    await page.getByRole("button", { name: "Format draft" }).click();
    const tools = page.getByText("Edit draft and copy", { exact: true });
    await expect(page.locator("#draft")).toBeVisible();
    await page.getByLabel("Draft", { exact: true }).fill(draft);
    await tools.click();
    const tabs = page.locator(".variant-tabs");
    await expect(tabs.getByRole("tab")).toHaveText(["x.com", "LinkedIn", "Threads"]);
    if (width > 820) {
      const left = await page.getByRole("heading", { name: "1. Record or type an update" }).boundingBox();
      const right = await page.getByRole("heading", { name: "3. Review and copy" }).boundingBox();
      expect(right!.x).toBeGreaterThan(left!.x);
    }
    for (const platform of ["x.com", "LinkedIn", "Threads"]) {
      await tabs.getByRole("tab", { name: platform, exact: true }).click();
      const preview = page.getByRole("region", { name: `${platform} preview`, exact: true });
      await expect(preview).toBeVisible();
      await expect(preview.getByText(`Approximate ${platform} preview`)).toBeVisible();
      await expect(preview.locator("article p").first()).toContainText("https://github.com/example/project/commit/abc123");
      await preview.getByRole("button", { name: "Dark", exact: true }).click();
      await preview.getByRole("button", { name: "Mobile", exact: true }).click();
      await expect(preview).toHaveAttribute("data-theme", "dark");
      await expect(preview).toHaveAttribute("data-device", "phone");
      await expect(preview.locator("aside")).toHaveCount(0);
      await preview.getByRole("button", { name: "Desktop", exact: true }).click();
      await expect(preview.locator("aside")).toHaveCount(2);
      await preview.getByRole("button", { name: "Expand preview" }).click();
      const dialog = page.getByRole("dialog", { name: platform + " expanded preview" });
      await expect(dialog).toBeVisible();
      await expect(dialog.locator("article").first()).toBeVisible();
      await dialog.getByRole("button", { name: "Close preview" }).click();
      await expect(dialog).toHaveCount(0);
      await preview.getByRole("button", { name: "Light", exact: true }).click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    }
    await tools.click();
    const text = await page.locator('textarea[aria-label="Threads"]').inputValue();
    await page.getByRole("button", { name: "Copy text" }).click();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied.replace(/\r\n/g, "\n")).toBe(text);
    expect(errors).toEqual([]);
  });
}
