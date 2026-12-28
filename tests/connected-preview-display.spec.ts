import { test, expect } from "@playwright/test";

test.use({ channel: "chrome", baseURL: process.env.PREVIEW_URL || "http://127.0.0.1:3123" });

test("connected account details appear in each preview", async ({ page }) => {
  type Account = { name: string; handle: string; headline: string } | null;
  type PlatformStatus = { configured: boolean; account: Account };
  const accounts: Record<"x" | "threads" | "linkedin", PlatformStatus> = {
    x: { configured: true, account: { name: "x Example", handle: "xexample", headline: "Developer" } },
    threads: { configured: true, account: { name: "threads Example", handle: "threadsexample", headline: "Developer" } },
    linkedin: { configured: true, account: null },
  };
  await page.route("**/api/social/accounts", route => route.fulfill({ json: { accounts } }));
  await page.route("**/api/auth/x/status", route => route.fulfill({ json: {
    configured: true, connected: true, name: "@xexample", id: "x-1", publishing: true,
  } }));
  await page.route("**/api/auth/linkedin/status", route => route.fulfill({ json: {
    configured: true, connected: true, publishEnabled: true,
    name: "linkedin Example", headline: "Developer", avatar: null,
  } }));
  await page.goto("/studio");
  await page.locator("#draft").fill("A sample update.");
  await page.locator(".share-draft > summary").click();
  const tabs = page.locator(".variant-tabs");
  for (const [label, id] of [["x.com", "x"], ["LinkedIn", "linkedin"], ["Threads", "threads"]] as const) {
    await tabs.getByRole("tab", { name: label, exact: true }).click();
    const preview = page.getByRole("region", { name: `${label} preview`, exact: true });
    await expect(preview.getByText("Connected", { exact: false }).first()).toBeVisible();
    await expect(preview.locator("article").first()).toContainText(
      id === "threads" ? "threadsexample" : id === "x" ? "xexample" : "linkedin Example",
    );
    await expect(preview).toHaveAttribute("data-theme", id === "linkedin" ? "light" : "dark");
  }
});
