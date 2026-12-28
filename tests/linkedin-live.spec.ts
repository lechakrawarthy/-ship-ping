import { test, expect, type Page } from "@playwright/test";

test.use({ channel: "chrome", baseURL: process.env.PREVIEW_URL || "http://127.0.0.1:3123" });

const TAGS = "@SarvamAI @SarvamForDevs #SarvamYearEndHackathon";
const DRAFT = "Draft survives LinkedIn connect.\n\n" + TAGS;
const LINKEDIN_TEXT = DRAFT + "\n\nEdited for LinkedIn.";
const POST_URL = "https://www.linkedin.com/feed/update/urn:li:share:42/";

async function openTools(page: Page) {
  const closed = page.locator(".draft-tools > details:not([open])");
  await expect(page.locator(".draft-tools > details")).toBeAttached();
  if (await closed.count()) await closed.locator(":scope > summary").click();
}

for (const width of [1366, 390]) {
  test(`LinkedIn live flow at ${width}px: connect, preserve draft, edit, confirm, view post, disconnect`, async ({
    page,
    context,
  }) => {
    test.setTimeout(90000);
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.setViewportSize({ width, height: 900 });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });

    let connected = false;
    let statusCalls = 0;
    let disconnectCalls = 0;
    const publishBodies: Array<{ text: string }> = [];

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
    await page.route("**/api/auth/linkedin/status", (route) => {
      statusCalls++;
      return route.fulfill({
        json: {
          configured: true,
          connected,
          id: connected ? "li-1" : null,
          publishEnabled: true,
          name: connected ? "Example Member" : null,
          avatar: null,
          headline: connected ? "Developer" : null,
        },
      });
    });
    await page.route("**/api/auth/linkedin/start", (route) => {
      connected = true;
      const origin = new URL(page.url()).origin;
      return route.fulfill({
        status: 302,
        headers: { location: origin + "/studio?linkedin=connected" },
      });
    });
    await page.route("**/api/auth/linkedin/disconnect", (route) => {
      expect(route.request().method()).toBe("POST");
      disconnectCalls++;
      connected = false;
      return route.fulfill({ json: { connected: false } });
    });
    await page.route("**/api/publish/linkedin", (route) => {
      expect(route.request().method()).toBe("POST");
      publishBodies.push(route.request().postDataJSON());
      return route.fulfill({
        json: {
          ok: true,
          platform: "linkedin",
          account: { id: "li-1", name: "Example Member", handle: "", headline: "Developer" },
          posted: [{ index: 0, id: "urn:li:share:42", url: POST_URL }],
          urls: [POST_URL],
        },
      });
    });

    await page.goto("/studio");
    const card = page.locator('.social-card[data-platform="linkedin"]');
    await expect(card).toContainText("Not connected");
    await expect(card.getByRole("link", { name: "Connect LinkedIn" })).toBeVisible();

    // Drafting, preview and copy work before connecting.
    await page.getByLabel("Voice note or typed update").fill("Draft survives LinkedIn connect.");
    await page.getByRole("button", { name: "Format draft" }).click();
    await expect(page.locator("#draft")).toHaveValue(/Draft survives LinkedIn connect/);
    await openTools(page);
    await page.locator("#draft").fill(DRAFT);
    await page.locator(".variant-tabs").getByRole("tab", { name: "LinkedIn", exact: true }).click();
    const preview = page.getByRole("region", { name: "LinkedIn preview", exact: true });
    await expect(preview.locator("article")).toContainText("Draft survives LinkedIn connect.");
    const linkedInBox = page.locator('textarea[aria-label="LinkedIn"]');
    await expect(linkedInBox).toHaveValue(DRAFT);
    await expect(page.getByRole("button", { name: "Post to LinkedIn" })).toHaveCount(0);
    await page.getByRole("button", { name: "Copy text" }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
      "Draft survives LinkedIn connect.",
    );

    // Connecting returns to the Studio with the draft still present.
    await card.getByRole("link", { name: "Connect LinkedIn" }).click();
    await expect(page).toHaveURL(/\/studio$/);
    await expect(card).toContainText("Connected");
    await expect(card).toContainText("Connected as Example Member");
    await expect(card).toContainText("Developer");
    await expect(page.locator("#draft")).toHaveValue(DRAFT);
    await page.locator(".variant-tabs").getByRole("tab", { name: "LinkedIn", exact: true }).click();
    await openTools(page);
    await expect(linkedInBox).toHaveValue(DRAFT);
    await expect(preview.locator("article")).toContainText("Example Member");
    await expect(preview.locator("article")).toContainText("Developer");

    // Edit the LinkedIn text, then confirm before posting.
    await linkedInBox.fill(LINKEDIN_TEXT);
    await expect(preview.locator("article")).toContainText("Edited for LinkedIn.");

    // Copy uses the edited text, with secret and event-tag checks applied to it.
    await page.getByRole("button", { name: "Copy text" }).click();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied.replace(/\r\n/g, "\n")).toBe(LINKEDIN_TEXT);

    const postButton = page.getByRole("button", { name: "Post to LinkedIn" });
    await linkedInBox.fill("Edited without event tags.");
    await expect(page.locator(".variant-blocker")).toContainText(
      "Include each event tag exactly once",
    );
    await expect(page.getByRole("button", { name: "Copy text" })).toBeDisabled();
    await expect(page.getByRole("button", { name: /Open in LinkedIn/ })).toBeDisabled();
    await expect(postButton).toHaveCount(0);

    await linkedInBox.fill(LINKEDIN_TEXT + "\napi_key=abcd12345");
    await expect(page.locator(".variant-blocker")).toContainText(
      "Remove possible credentials",
    );
    await expect(page.getByRole("button", { name: "Copy text" })).toBeDisabled();
    await expect(postButton).toHaveCount(0);
    expect(publishBodies.length).toBe(0);

    await linkedInBox.fill(LINKEDIN_TEXT);
    await expect(postButton).toBeVisible();
    await postButton.click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("heading", { name: "Post to LinkedIn?" })).toBeVisible();
    await expect(dialog.locator(".confirm-facts")).toContainText("LinkedIn");
    await expect(dialog.locator(".confirm-account")).toContainText("Example Member");
    await expect(dialog.locator(".confirm-parts pre")).toHaveText(LINKEDIN_TEXT);
    const box = await dialog.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(width);
    await expect(dialog.getByRole("button", { name: "Post now" })).toBeInViewport();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toHaveCount(0);
    expect(publishBodies.length).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);

    // Confirm and post.
    await postButton.click();
    await page.getByRole("dialog").getByRole("button", { name: "Post now" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(publishBodies).toEqual([{ text: LINKEDIN_TEXT, confirm: true, account: "li-1" }]);
    const success = page.locator(".linkedin-publish .publish-result.is-success");
    await expect(success).toContainText("Posted 1 post to LinkedIn.");
    const viewPost = success.getByRole("link", { name: /View post/ });
    await expect(viewPost).toHaveAttribute("href", POST_URL);
    await expect(viewPost).toHaveAttribute("target", "_blank");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);

    // Disconnect updates both the account card and the publish area.
    await card.getByRole("button", { name: "Disconnect LinkedIn" }).click();
    await expect(card).toContainText("Not connected");
    await expect(card.getByRole("link", { name: "Connect LinkedIn" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Post to LinkedIn" })).toHaveCount(0);
    await expect(
      page.getByText("Connect LinkedIn above to post directly from here."),
    ).toBeVisible();
    expect(disconnectCalls).toBe(1);
    expect(statusCalls).toBeGreaterThanOrEqual(2);
    await expect(page.locator("#draft")).toHaveValue(DRAFT);
    expect(errors).toEqual([]);
  });
}

for (const width of [1366, 390]) {
  test(`footer links to the privacy page at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const footer = page.locator("footer");
    await expect(footer.getByRole("link", { name: "Privacy" })).toBeVisible();
    await footer.getByRole("link", { name: "Privacy" }).click();
    await expect(page).toHaveURL(/\/privacy$/);
    await expect(page.getByRole("heading", { name: "Privacy", level: 1 })).toBeVisible();
    for (const text of [
      "LinkedIn connection",
      "li_session",
      "SOCIAL_TOKEN_KEY",
      "Sarvam AI",
      "ping-v1",
      "Disconnect LinkedIn",
    ]) {
      await expect(page.locator("main")).toContainText(text);
    }
    await expect(page.getByRole("link", { name: "the maintainer on GitHub" })).toHaveAttribute("href", "https://github.com/lechakrawarthy");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  });
}
