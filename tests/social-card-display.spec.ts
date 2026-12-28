import { test, expect } from "@playwright/test";

test.use({
  channel: "chrome",
  baseURL: process.env.PREVIEW_URL || "http://127.0.0.1:3123",
});

test("disconnected cards leave drafting, previews and copy available", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.route("**/api/social/accounts", (route) =>
    route.fulfill({
      json: {
        accounts: Object.fromEntries(
          ["x", "linkedin", "threads"].map((id) => [
            id,
            { configured: false, account: null },
          ]),
        ),
      },
    }),
  );
  await page.route("**/api/auth/x/status", (route) =>
    route.fulfill({
      json: {
        configured: false,
        connected: false,
        name: null,
        id: null,
        publishing: false,
      },
    }),
  );
  await page.route("**/api/auth/linkedin/status", (route) =>
    route.fulfill({ json: { configured: false } }),
  );
  await page.goto("/studio");
  const cards = page.locator(".social-card");
  await expect(page.locator("#draft")).toBeVisible();
  await expect(page.locator(".share-draft")).toHaveCount(0);
  await expect(page.locator(".variant-blocker")).toHaveCount(0);
  await expect(cards).toHaveCount(0);
  await page
    .getByLabel("Voice note or typed update")
    .fill("A small update from today.");
  await page.getByRole("button", { name: "Format draft" }).click();
  await expect(page.locator(".variants")).toHaveCount(0);
  await page.locator(".share-draft > summary").click();
  await expect(page.getByRole("tab", { name: "LinkedIn" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(cards).toHaveCount(0);
  for (const name of ["x.com", "LinkedIn", "Threads"]) {
    await page
      .locator(".variant-tabs")
      .getByRole("tab", { name, exact: true })
      .click();
    await expect(
      page.getByText(
        /Estimated x.com API cost|not configured|not set up|weighted/i,
      ),
    ).toHaveCount(0);
    await expect(
      page.getByRole("region", { name: `${name} preview`, exact: true }),
    ).toBeVisible();
  }
  await expect(page.locator("#draft")).toBeVisible();
  await page.getByRole("button", { name: "Copy text" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain("A small update from today.");
});

test("x.com card displays the name supplied by the current status response", async ({
  page,
}) => {
  let name = "@FirstExample";
  await page.route("**/api/auth/x/status", (route) =>
    route.fulfill({
      json: {
        configured: true,
        connected: true,
        name,
        id: "x-1",
        publishing: true,
      },
    }),
  );
  await page.route("**/api/social/accounts", (route) =>
    route.fulfill({
      json: {
        accounts: {
          x: { configured: false, account: null },
          linkedin: { configured: false, account: null },
          threads: { configured: false, account: null },
        },
      },
    }),
  );
  await page.goto("/studio");
  const card = page.locator('.social-card[data-platform="x"]');
  await expect(card.getByText("Connected as @FirstExample")).toBeVisible();
  await expect(card.getByText("Posting enabled")).toBeVisible();
  name = "@SecondExample";
  await page.reload();
  await expect(card.getByText("Connected as @SecondExample")).toBeVisible();
  await expect(card.getByText("Connected as @FirstExample")).toHaveCount(0);
});

test("a long DEV draft stays copyable and tag-free outside the hackathon", async ({
  page,
}) => {
  await page.goto("/studio");
  await page.getByLabel("Sarvam hackathon tags").uncheck();
  await page.locator("#draft").fill("A longer note. ".repeat(32));
  await expect(
    page.getByRole("button", { name: "Copy Markdown" }),
  ).toBeEnabled();
  await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
  await page.locator(".share-draft > summary").click();
  await expect(page.getByRole("button", { name: "Copy text" })).toBeEnabled();
  await page.getByRole("tab", { name: "x.com" }).click();
  await expect(page.locator(".variant-blocker")).toContainText(
    "split it into a thread",
  );
  await expect(
    page.getByRole("button", { name: "Copy Markdown" }),
  ).toBeEnabled();
  await page.getByLabel("Split into an x.com thread").check();
  await expect(page.locator(".variant-blocker")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Copy part 1" })).toBeEnabled();
});
