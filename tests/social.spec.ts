import { test, expect, type Page } from "@playwright/test";

test.use({
  channel: "chrome",
  baseURL: process.env.PREVIEW_URL || "http://127.0.0.1:3123",
});

const TAGS = "@SarvamAI @SarvamForDevs #SarvamYearEndHackathon";
const SHORT_NOTE = "Fixed the login redirect and added a regression test.";
const COMMIT =
  "## Related commits\n\n- [c77df2b](https://github.com/owner/repo/commit/c77df2b) Fix login";
const DRAFT = SHORT_NOTE + "\n\n" + COMMIT + "\n\n" + TAGS;
const DRAFT_NO_LINK = SHORT_NOTE + "\n\n" + TAGS;
const LONG_NOTE =
  "Fixed the OAuth callback URL and added a sign-in regression test. "
    .repeat(7)
    .trim();
const LONG_DRAFT = LONG_NOTE + "\n\n" + COMMIT + "\n\n" + TAGS;

type Account = {
  id: string;
  name: string;
  handle: string;
  avatar?: string;
  headline?: string;
};
type PlatformStatus = { configured: boolean; account: Account | null };
type Accounts = {
  x: PlatformStatus;
  linkedin: PlatformStatus;
  threads: PlatformStatus;
};
type XStatus = {
  configured: boolean;
  connected: boolean;
  name: string | null;
  id: string | null;
  publishing: boolean;
  missing?: string[];
};
type PublishedPart = { index: number; id: string; url: string };

const NONE_CONFIGURED: Accounts = {
  x: { configured: false, account: null },
  linkedin: { configured: false, account: null },
  threads: { configured: false, account: null },
};

const X_ACCOUNT: Account = {
  id: "12345",
  name: "Asha Rao",
  handle: "asharao",
};

function connectedX(): Accounts {
  return {
    x: { configured: true, account: X_ACCOUNT },
    linkedin: { configured: false, account: null },
    threads: { configured: false, account: null },
  };
}

function connectedThreads(): Accounts {
  return {
    x: { configured: false, account: null },
    linkedin: { configured: false, account: null },
    threads: {
      configured: true,
      account: { id: "th-1", name: "Asha Rao", handle: "asharao" },
    },
  };
}

function connectedXStatus(): XStatus {
  return {
    configured: true,
    connected: true,
    name: "@asharao",
    id: "x-account-1",
    publishing: true,
  };
}

function disconnectedXStatus(): XStatus {
  return {
    configured: true,
    connected: false,
    name: null,
    id: null,
    publishing: false,
  };
}

/** Mutable x.com status response so tests can flip connection state. */
async function mockXStatus(page: Page, initial: XStatus) {
  const state = { current: initial, calls: 0 };
  await page.route("**/api/auth/x/status", async (route) => {
    state.calls++;
    await route.fulfill({ json: state.current });
  });
  return state;
}

function configuredNone(): Accounts {
  return {
    x: { configured: true, account: null },
    linkedin: { configured: true, account: null },
    threads: { configured: true, account: null },
  };
}

/** Mutable accounts response so tests can simulate reconnect/disconnect. */
async function mockAccounts(page: Page, initial: Accounts) {
  const state = {
    current: initial,
    calls: 0,
  };
  await page.route("**/api/social/accounts", async (route) => {
    state.calls++;
    await route.fulfill({ json: { accounts: state.current } });
  });
  return state;
}

/** Load the local (non-demo) studio and replace the draft with exact text. */
async function loadDraft(page: Page, draft: string) {
  await page.goto("/studio");
  await page.getByLabel("Voice note or typed update").fill("placeholder");
  await page.getByRole("button", { name: /Format draft/ }).click();
  await expect(page.locator("#draft")).toBeVisible();
  await expect(page.locator("#draft")).toHaveValue(/placeholder/);
  await page.locator("#draft").fill(draft);
  await page.locator(".share-draft > summary").click();
  await expect(page.locator(".variants")).toBeVisible();
  await page.getByRole("tab", { name: "LinkedIn", exact: true }).click();
}

async function openTab(
  page: Page,
  name: "LinkedIn" | "x.com" | "x.com thread" | "Threads",
) {
  if (name === "x.com thread") {
    await page.locator(".variant-tabs").getByRole("tab", { name: "x.com", exact: true }).click();
    await page.getByLabel("Split into an x.com thread").check();
  } else {
    await page.locator(".variant-tabs").getByRole("tab", { name, exact: true }).click();
  }
}

async function stubWindowOpen(page: Page) {
  await page.evaluate(() => {
    const store = window as unknown as { __opened: string[][] };
    store.__opened = [];
    window.open = ((...args: unknown[]) => {
      store.__opened.push(args.map(String));
      return null;
    }) as typeof window.open;
  });
}

/** The shared PostPreviewPanel used by the LinkedIn, x.com and x.com thread tabs. */
function previewPanel(page: Page, platform: "x.com" | "LinkedIn") {
  return page.locator(`section[aria-label="${platform} preview"]`);
}

/**
 * The preview shortens long link labels the way X does. Everything else in
 * the post body is rendered verbatim, so this maps a copied/published part to
 * the text the preview should display.
 */
function xPreviewText(text: string) {
  return text;
}

/** Windows clipboards normalize line endings to CRLF; the draft uses LF. */
async function readClipboard(page: Page) {
  const value = await page.evaluate(() => navigator.clipboard.readText());
  return value.replace(/\r\n/g, "\n");
}

async function openedUrls(page: Page) {
  return page.evaluate(() => {
    const store = window as unknown as { __opened: string[][] };
    return (store.__opened || []).map((args) => args[0]);
  });
}

test("platform drafts copy and open the selected text", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await mockAccounts(page, NONE_CONFIGURED);
  await loadDraft(page, DRAFT);
  await stubWindowOpen(page);
  for (const platform of ["LinkedIn", "x.com", "Threads"] as const) {
    await openTab(page, platform);
    const box = page.locator('textarea[aria-label="' + platform + '"]');
    const text = await box.inputValue();
    const preview = page.getByRole("region", { name: platform + " preview", exact: true });
    await expect(preview.locator("article p").first()).toHaveText(text);
    await page.getByRole("button", { name: "Copy text" }).click();
    expect(await readClipboard(page)).toBe(text);
    await page.getByRole("button", { name: "Open in " + platform }).click();
    if (platform === "LinkedIn") {
      expect(await readClipboard(page)).toBe(text);
      expect((await openedUrls(page)).at(-1)).toContain("linkedin.com/feed");
    } else {
      expect((await openedUrls(page)).at(-1)).toContain(encodeURIComponent(text));
    }
  }
  await openTab(page, "x.com");
  await page.locator('textarea[aria-label="x.com"]').fill("word ".repeat(70) + TAGS);
  await expect(page.getByRole("button", { name: "Copy text" })).toBeDisabled();
  page.once("dialog", (dialog) => dialog.accept());
  await page.locator("#draft").fill(LONG_DRAFT);
  await openTab(page, "x.com thread");
  await expect(page.getByRole("button", { name: "Copy part 1" })).toBeEnabled();
  const partCount = await page.locator('textarea[aria-label^="x.com thread part "]').count();
  expect(partCount).toBeGreaterThan(1);
  await expect(previewPanel(page, "x.com").locator("article")).toHaveCount(partCount);
});

test("editing the source warns before discarding LinkedIn edits", async ({ page }) => {
  await mockAccounts(page, NONE_CONFIGURED);
  await loadDraft(page, DRAFT);
  const linkedinBox = page.locator('textarea[aria-label="LinkedIn"]');
  await linkedinBox.fill("Edited " + TAGS);
  await expect(
    page.getByRole("region", { name: "LinkedIn preview", exact: true }).locator("article"),
  ).toContainText("Edited");

  // Cancelling the warning keeps the main draft and the LinkedIn edit.
  const cancelled = new Promise<string>((resolve) => {
    page.once("dialog", (dialog) => {
      resolve(dialog.message());
      void dialog.dismiss();
    });
  });
  await page.locator("#draft").fill(DRAFT + " Updated.");
  expect(await cancelled).toContain("discard your LinkedIn edits");
  await expect(page.locator("#draft")).toHaveValue(DRAFT);
  await expect(linkedinBox).toHaveValue("Edited " + TAGS);

  // Accepting the warning updates the main draft and refreshes platform drafts.
  const accepted = new Promise<string>((resolve) => {
    page.once("dialog", (dialog) => {
      resolve(dialog.message());
      void dialog.accept();
    });
  });
  await page.locator("#draft").fill(DRAFT + " Updated.");
  expect(await accepted).toContain("discard your LinkedIn edits");
  await expect(page.locator("#draft")).toHaveValue(DRAFT + " Updated.");
  await expect(linkedinBox).toHaveValue(/Updated/);
});

test("Preview as identity is saved locally and removed on clear", async ({
  page,
  context,
}) => {
  test.setTimeout(60000);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.route("https://avatars.example/**", (route) =>
    route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><circle cx="20" cy="20" r="20" fill="gray"/></svg>',
    }),
  );
  await mockAccounts(page, NONE_CONFIGURED);
  await loadDraft(page, DRAFT);

  const preview = previewPanel(page, "LinkedIn");
  await expect(preview.locator("article strong")).toHaveText("Your name");
  // Without an avatar the panel shows the first initial of the name.
  await expect(preview.locator("article header > span")).toHaveText("Y");

  await page.getByText("Preview as", { exact: true }).click();
  await page.getByLabel("Preview name").fill("Meera Iyer");
  await page.getByLabel("Preview handle").fill("meera_builds");
  await page
    .getByLabel("Preview avatar URL")
    .fill("https://avatars.example/meera.png");
  await expect(preview.locator("article strong")).toHaveText("Meera Iyer");
  await expect(preview.locator("article header div span").first()).toHaveText(
    "Your headline",
  );
  // A valid avatar URL is rendered as the author image from the same form.
  await expect(preview.locator("article header > img")).toHaveAttribute(
    "src",
    "https://avatars.example/meera.png",
  );

  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("ping-preview-identity-v1") || "null"),
  );
  expect(saved).toEqual({
    name: "Meera Iyer",
    handle: "meera_builds",
    headline: "",
    avatar: "https://avatars.example/meera.png",
  });

  // Persist across a reload, and apply to other platforms too (handle gets @).
  await loadDraft(page, DRAFT);
  await expect(
    previewPanel(page, "LinkedIn").locator("article strong"),
  ).toHaveText("Meera Iyer");
  await expect(page.getByLabel("Preview name")).toHaveValue("Meera Iyer");
  await openTab(page, "x.com");
  const xp = previewPanel(page, "x.com");
  await expect(xp.locator("article strong")).toHaveText("Meera Iyer");
  await expect(xp.locator("article strong + span")).toHaveText(
    "@meera_builds · now",
  );

  // Clear removes both the preview details and the stored value.
  await page.getByText("Preview as", { exact: true }).click();
  await page.getByRole("button", { name: "Clear preview details" }).click();
  await expect(xp.locator("article strong")).toHaveText("Your name");
  await expect(xp.locator("article strong + span")).toHaveText(
    "@yourhandle · now",
  );
  expect(
    await page.evaluate(() => localStorage.getItem("ping-preview-identity-v1")),
  ).toBe(null);
  await expect(page.getByLabel("Preview name")).toHaveValue("");

  // A non-http/data avatar is ignored and the initial is shown instead.
  await page.getByLabel("Preview name").fill("Meera Iyer");
  await page.getByLabel("Preview avatar URL").fill("javascript:alert(1)");
  await expect(xp.locator("article img")).toHaveCount(0);
  await expect(xp.locator("article > div:first-child > span")).toHaveText("M");
  await expect(xp.locator("article strong")).toHaveText("Meera Iyer");
});

test("connected x.com publish: confirm dialog, double-click guard, success and dismiss", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 1366, height: 900 });
  await mockAccounts(page, NONE_CONFIGURED);
  const xStatus = await mockXStatus(page, connectedXStatus());

  const bodies: Array<{ text: string; account?: string; confirm?: boolean }> = [];
  let releaseGate: () => void = () => {};
  const gate = new Promise<void>((resolve) => {
    releaseGate = resolve;
  });
  await page.route("**/api/publish/x", async (route) => {
    const request = route.request();
    expect(request.method()).toBe("POST");
    bodies.push(request.postDataJSON());
    await gate;
    await route.fulfill({
      json: { url: "https://x.com/asharao/status/99" },
    });
  });

  await loadDraft(page, DRAFT_NO_LINK);
  // Connected account details fill the x.com card and preview.
  await expect(page.locator(".social-panel")).toContainText("Connected");
  await expect(page.locator(".social-panel")).toContainText(
    "Connected as @asharao",
  );
  await expect(page.locator(".social-panel")).toContainText(
    "Posting enabled",
  );
  await openTab(page, "x.com");
  const xp = previewPanel(page, "x.com");
  await expect(xp.locator("article strong")).toHaveText("asharao");
  await expect(xp.locator("article strong + span")).toHaveText(
    "@asharao · now",
  );
  await expect(xp.locator("article img")).toHaveCount(0);
  await expect(xp.locator("article > div:first-child > span")).toHaveText("A");
  await expect(page.getByText(/Estimated x.com API cost/)).toHaveCount(0);
  const publishButton = page.getByRole("button", { name: "Post to x.com" });
  await expect(publishButton).toBeVisible();
  const xValue = await page.locator('textarea[aria-label="x.com"]').inputValue();

  // Open the confirm dialog and inspect its facts.
  await publishButton.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAttribute("aria-modal", "true");
  await expect(
    dialog.getByRole("heading", { name: "Post to x.com?" }),
  ).toBeVisible();
  await expect(dialog).toContainText(
    "This posts publicly right now from your connected account.",
  );
  await expect(dialog.locator(".confirm-facts")).toContainText("x.com");
  await expect(dialog.locator(".confirm-account")).toContainText("@asharao");
  await expect(dialog.locator(".confirm-parts pre")).toHaveText(xValue);
  await expect(dialog.getByTestId("x-publish-cost")).toContainText(
    "Estimated x.com API cost: $0.015",
  );
  const postNow = dialog.getByRole("button", { name: "Post now" });
  await expect(postNow).toBeFocused();

  // Cancel closes without sending anything; Escape does the same.
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toHaveCount(0);
  expect(bodies.length).toBe(0);
  await expect(publishButton).toBeVisible();

  await publishButton.click();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  expect(bodies.length).toBe(0);

  // Reopen and publish: the button locks while in flight and a double click sends one request.
  await publishButton.click();
  await dialog.getByRole("button", { name: "Post now" }).click();
  const busy = dialog.getByRole("button", { name: "Posting…" });
  await expect(busy).toBeDisabled();
  await expect(busy).toHaveAttribute("aria-busy", "true");
  await dialog
    .getByRole("button", { name: "Cancel" })
    .click({ force: true })
    .catch(() => {});
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeVisible();
  await busy.evaluate((element) => (element as HTMLButtonElement).click());
  expect(bodies.length).toBe(1);
  expect(bodies[0]).toEqual({
    text: xValue,
    account: "x-account-1",
    confirm: true,
  });

  releaseGate();
  await expect(dialog).toHaveCount(0);
  const success = page.locator(".x-publish .publish-result.is-success");
  await expect(success).toBeVisible();
  await expect(success).toContainText("Posted 1 post to x.com.");
  await expect(
    success.getByRole("link", { name: /View post/ }),
  ).toHaveAttribute("href", "https://x.com/asharao/status/99");
  await success.getByRole("button", { name: "Dismiss" }).click();
  await expect(page.locator(".x-publish .publish-result")).toHaveCount(0);
  expect(xStatus.calls).toBeGreaterThanOrEqual(1);
  expect(bodies.length).toBe(1);
});

test("partial Threads failure shows posted parts and resumes only the remainder", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 1366, height: 900 });
  await mockAccounts(page, connectedThreads());
  await mockXStatus(page, disconnectedXStatus());

  const bodies: Array<{ parts: string[]; resumeToken?: string }> = [];
  let releaseResume: () => void = () => {};
  const resumeGate = new Promise<void>((resolve) => {
    releaseResume = resolve;
  });
  const postedFirst: PublishedPart = {
    index: 0,
    id: "p1",
    url: "https://www.threads.com/@asharao/post/p1",
  };
  await page.route("**/api/publish/threads", async (route) => {
    const body = route.request().postDataJSON();
    bodies.push(body);
    if (bodies.length === 1) {
      await route.fulfill({
        status: 502,
        json: {
          ok: false,
          error: "Threads rejected this post (400): Duplicate content",
          reconnect: false,
          posted: [postedFirst],
          partial: true,
          resumeToken: "resume-token-1",
        },
      });
      return;
    }
    await resumeGate;
    await route.fulfill({
      json: {
        ok: true,
        platform: "threads",
        account: { id: "th-1", name: "Asha Rao", handle: "asharao" },
        posted: [
          postedFirst,
          {
            index: 1,
            id: "p2",
            url: "https://www.threads.com/@asharao/post/p2",
          },
        ],
        urls: [
          postedFirst.url,
          "https://www.threads.com/@asharao/post/p2",
        ],
      },
    });
  });

  await loadDraft(page, LONG_DRAFT);
  await openTab(page, "Threads");
  const partBoxes = page.locator('textarea[aria-label^="Threads part "]');
  const partCount = await partBoxes.count();
  expect(partCount).toBe(2);
  const partValues: string[] = [];
  for (let i = 0; i < partCount; i++)
    partValues.push(await partBoxes.nth(i).inputValue());

  await page.getByRole("button", { name: "Publish to Threads" }).click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByRole("heading", { name: "Publish to Threads?" }),
  ).toBeVisible();
  await expect(dialog.locator(".confirm-facts")).toContainText(
    "Threads · 2 connected posts",
  );
  await expect(dialog.locator(".confirm-parts pre")).toHaveCount(2);
  for (let i = 0; i < 2; i++)
    await expect(dialog.locator(".confirm-parts pre").nth(i)).toHaveText(
      partValues[i],
    );
  await expect(dialog.locator(".confirm-warning")).toContainText(
    "Threads posts these in order as connected replies. If a later part fails, earlier parts stay published.",
  );
  await dialog.getByRole("button", { name: "Publish 2 posts" }).click();

  await expect(dialog).toHaveCount(0);
  const partial = page.locator(".publish-result.is-partial");
  await expect(partial).toBeVisible();
  await expect(partial.locator(".publish-result-title")).toContainText(
    "Stopped after 1 of 2 posts",
  );
  await expect(partial).toContainText(
    "Threads rejected this post (400): Duplicate content",
  );
  await expect(
    partial.getByRole("link", { name: "View post 1 ↗" }),
  ).toHaveAttribute("href", postedFirst.url);
  await expect(partial).toContainText(
    "Resuming sends only the remaining 1 part. The text must stay unchanged.",
  );
  await expect(
    partial.getByRole("button", { name: /Resume remaining 1 part/ }),
  ).toBeVisible();
  await expect(
    partial.getByRole("link", { name: "Log in Ping Radar" }),
  ).toHaveCount(0);
  expect(bodies.length).toBe(1);
  expect(bodies[0]).toEqual({ parts: partValues, confirm: true, account: "th-1" });

  await partial
    .getByRole("button", { name: /Resume remaining 1 part/ })
    .click();
  await expect(
    partial.getByRole("button", { name: /Resuming…/ }),
  ).toBeDisabled();
  expect(bodies.length).toBe(2);
  expect(bodies[1]).toEqual({
    parts: partValues, confirm: true, account: "th-1",
    resumeToken: "resume-token-1",
  });
  releaseResume();

  const success = page.locator(".publish-result.is-success");
  await expect(success).toBeVisible();
  await expect(success).toContainText("Published 2 posts to Threads.");
  const links = success.locator(".posted-links a");
  await expect(links).toHaveCount(2);
  await expect(links.nth(0)).toHaveAttribute("href", postedFirst.url);
  await expect(links.nth(1)).toHaveAttribute(
    "href",
    "https://www.threads.com/@asharao/post/p2",
  );
  await expect(
    success.getByRole("link", { name: "Log in Ping Radar" }),
  ).toHaveAttribute("href", "/radar?log=1");
  expect(bodies.length).toBe(2);
});

test("unclear outcome never offers resume or retries automatically", async ({
  page,
}) => {
  test.setTimeout(60000);
  await mockAccounts(page, connectedThreads());
  await mockXStatus(page, disconnectedXStatus());
  let requests = 0;
  await page.route("**/api/publish/threads", async (route) => {
    requests++;
    await route.fulfill({
      status: 502,
      json: {
        ok: false,
        error:
          "Threads did not confirm whether this post was created. Check your Threads account before trying again.",
        reconnect: false,
        unclear: true,
        unclearAt: 1,
        posted: [
          {
            index: 0,
            id: "p1",
            url: "https://www.threads.com/@asharao/post/p1",
          },
        ],
      },
    });
  });
  await loadDraft(page, LONG_DRAFT);
  await openTab(page, "Threads");
  await page.getByRole("button", { name: "Publish to Threads" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /^Publish 2 posts$/ })
    .click();

  const unclear = page.locator(".publish-result.is-unclear");
  await expect(unclear).toBeVisible();
  await expect(unclear.locator(".publish-result-title")).toContainText(
    "Needs a manual check",
  );
  await expect(unclear).toContainText(
    "Threads did not confirm whether this post was created. Check your Threads account before trying again.",
  );
  await expect(unclear).toContainText(
    "Part 2 could not be confirmed. Nothing is retried automatically.",
  );
  await expect(
    unclear.getByRole("link", { name: "View post 1 ↗" }),
  ).toHaveAttribute("href", "https://www.threads.com/@asharao/post/p1");
  await expect(unclear.getByRole("button", { name: /Resume/ })).toHaveCount(0);
  await expect(
    unclear.getByRole("link", { name: "Log in Ping Radar" }),
  ).toHaveCount(0);
  await page.waitForTimeout(700);
  expect(requests).toBe(1);

  await unclear.getByRole("button", { name: "Dismiss" }).click();
  await expect(page.locator(".publish-result")).toHaveCount(0);
  await page.waitForTimeout(300);
  expect(requests).toBe(1);
});

test("network drop during publish is reported as unclear without automatic retry", async ({
  page,
}) => {
  test.setTimeout(60000);
  await mockAccounts(page, connectedThreads());
  await mockXStatus(page, disconnectedXStatus());
  let requests = 0;
  await page.route("**/api/publish/threads", async (route) => {
    requests++;
    await route.abort("connectionreset");
  });
  await loadDraft(page, DRAFT_NO_LINK);
  await openTab(page, "Threads");
  await page.getByRole("button", { name: "Publish to Threads" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Publish now" })
    .click();

  const unclear = page.locator(".publish-result.is-unclear");
  await expect(unclear).toBeVisible();
  await expect(unclear).toContainText(
    "Could not confirm whether Threads published anything. Check your Threads account before trying again.",
  );
  await expect(unclear.getByRole("button", { name: /Resume/ })).toHaveCount(0);
  await page.waitForTimeout(700);
  expect(requests).toBe(1);
});

test("expired connection on publish asks to reconnect, refreshes accounts and hides publish", async ({
  page,
}) => {
  test.setTimeout(60000);
  const accounts = await mockAccounts(page, connectedThreads());
  await mockXStatus(page, disconnectedXStatus());
  let requests = 0;
  await page.route("**/api/publish/threads", async (route) => {
    requests++;
    accounts.current = configuredNone();
    await route.fulfill({
      status: 401,
      json: {
        ok: false,
        error: "Your Threads connection expired. Reconnect Threads and try again.",
        reconnect: true,
        posted: [],
      },
    });
  });
  await loadDraft(page, DRAFT_NO_LINK);
  await openTab(page, "Threads");
  await page.getByRole("button", { name: "Publish to Threads" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Publish now" })
    .click();

  const result = page.locator(".publish-result.is-error");
  await expect(result).toBeVisible();
  await expect(result.locator(".publish-result-title")).toContainText(
    "Not published to Threads",
  );
  await expect(result).toContainText(
    "Your Threads connection expired. Reconnect Threads and try again.",
  );
  await expect(result).toContainText(
    "Reconnect Threads, then try again.",
  );
  await expect(result.getByRole("button", { name: /Resume/ })).toHaveCount(0);

  // Accounts are reloaded; the card flips to "Not connected" and publish disappears.
  await expect.poll(() => accounts.calls).toBeGreaterThanOrEqual(2);
  const card = page.locator('.social-card[data-platform="threads"]');
  await expect(card).toContainText("Not connected");
  await expect(card.getByRole("link", { name: "Connect Threads" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Publish to Threads" }),
  ).toHaveCount(0);
  await expect(page.getByRole("button", {name: "Copy text"})).toBeEnabled();
  await result.getByRole("button", { name: "Dismiss" }).click();
  await expect(page.locator(".publish-result")).toHaveCount(0);
  expect(requests).toBe(1);
});

test("390px layout keeps tabs, dialog and results inside the viewport", async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 390, height: 844 });
  await mockAccounts(page, connectedThreads());
  await mockXStatus(page, disconnectedXStatus());
  let bodies = 0;
  await page.route("**/api/publish/threads", async (route) => {
    bodies++;
    await route.fulfill({
      json: {
        ok: true,
        platform: "threads",
        account: { id: "th-1", name: "Asha Rao", handle: "asharao" },
        posted: [
          {
            index: 0,
            id: "m1",
            url: "https://www.threads.com/@asharao/post/m1",
          },
          {
            index: 1,
            id: "m2",
            url: "https://www.threads.com/@asharao/post/m2",
          },
        ],
        urls: [
          "https://www.threads.com/@asharao/post/m1",
          "https://www.threads.com/@asharao/post/m2",
        ],
      },
    });
  });
  await loadDraft(page, LONG_DRAFT);
  await openTab(page, "Threads");
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBe(390);

  await page.getByRole("button", { name: "Publish to Threads" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const box = await dialog.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(390);
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(box!.y + box!.height).toBeLessThanOrEqual(844);
  await expect(
    dialog.getByRole("button", { name: "Publish 2 posts" }),
  ).toBeInViewport();
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );

  await dialog.getByRole("button", { name: "Publish 2 posts" }).click();
  const success = page.locator(".publish-result.is-success");
  await expect(success).toBeVisible();
  await expect(success).toContainText("Published 2 posts to Threads.");
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBe(390);
  expect(bodies).toBe(1);
});

test("OAuth notices, Connect buttons, disconnect and demo isolation", async ({
  page,
}) => {
  test.setTimeout(60000);
  const accounts = await mockAccounts(page, configuredNone());
  let linkedinStatus: {
    configured: boolean;
    connected: boolean;
    publishEnabled: boolean;
    name: string | null;
    avatar: string | null;
    headline: string | null;
  } = {
    configured: true,
    connected: false,
    publishEnabled: true,
    name: null,
    avatar: null,
    headline: null,
  };
  await page.route("**/api/auth/linkedin/status", (route) =>
    route.fulfill({ json: linkedinStatus }),
  );
  const xStatus = await mockXStatus(page, disconnectedXStatus());
  let disconnectCalls = 0;
  let disconnectMethod = "";
  await page.route("**/api/auth/*/disconnect", async (route) => {
    disconnectCalls++;
    disconnectMethod = route.request().method();
    expect(disconnectMethod).toBe("POST");
    accounts.current = configuredNone();
    if (route.request().url().includes("/api/auth/linkedin/"))
      linkedinStatus = { ...linkedinStatus, connected: false, name: null, avatar: null, headline: null };
    await route.fulfill({ json: { ok: true, platform: "linkedin" } });
  });

  // Success notice after returning from OAuth; URL is cleaned.
  await page.goto("/studio?social=connected&platform=x");
  const notice = page.locator(".social-notice");
  await expect(notice).toHaveAttribute("role", "status");
  await expect(notice).toContainText(
    "x.com connected. You can publish from its preview tab.",
  );
  await expect(page).toHaveURL(/\/studio$/);
  for (const [id, label] of [
    ["x", "x.com"],
    ["linkedin", "LinkedIn"],
    ["threads", "Threads"],
  ] as const) {
    const card = page.locator('.social-card[data-platform="' + id + '"]');
    await expect(card).toContainText("Not connected");
    await expect(
      card.getByRole("link", { name: "Connect " + label }),
    ).toHaveAttribute("href", "/api/auth/" + id + "/start");
  }
  await notice.getByRole("button", { name: "Dismiss social notice" }).click();
  await expect(notice).toHaveCount(0);

  // Error notices map reasons to plain-language messages.
  const cases: Array<[string, string, RegExp]> = [
    ["denied", "x", /cancelled or denied at the provider/],
    ["state", "linkedin", /sign-in link expired or didn't match this browser/],
    ["code", "threads", /didn't return an authorization code/],
    ["exchange", "linkedin", /Could not finish connecting/],
    ["profile", "x", /Connected, but your profile could not be read/],
    ["cookie_size", "threads", /too large to store in a secure cookie/],
    ["rate_limited", "x", /Too many connection attempts/],
    ["config", "x", /not configured on this server/],
  ];
  for (const [reason, platform, expected] of cases) {
    await page.goto(
      "/studio?social=error&platform=" + platform + "&reason=" + reason,
    );
    const alert = page.locator(".social-notice.is-error");
    await expect(alert).toHaveAttribute("role", "alert");
    await expect(alert).toContainText(expected);
    await expect(page).toHaveURL(/\/studio$/);
  }

  // Disconnect: POST, cookie cleared server-side, card returns to Connect.
  accounts.current = configuredNone();
  linkedinStatus = {
    ...linkedinStatus,
    connected: true,
    name: "Asha Rao",
    headline: "Builder",
  };
  await page.goto("/studio");
  const liCard = page.locator('.social-card[data-platform="linkedin"]');
  await expect(liCard).toContainText("Connected");
  await expect(liCard).toContainText("Asha Rao");
  await expect(liCard).toContainText("Builder");
  await liCard.getByRole("button", { name: "Disconnect LinkedIn" }).click();
  await expect(
    liCard.getByRole("link", { name: "Connect LinkedIn" }),
  ).toBeVisible();
  await expect(page.locator(".social-notice")).toContainText(
    "LinkedIn disconnected on this browser.",
  );
  expect(disconnectCalls).toBe(1);
  expect(disconnectMethod).toBe("POST");

  // Demo mode never offers direct publishing, even when an account is connected.
  accounts.current = connectedX();
  xStatus.current = connectedXStatus();
  await page.goto("/studio?demo=1");
  await expect(page.locator("#draft")).toBeVisible();
  await expect(page.locator("#draft")).toHaveValue(/Tanglish/);
  await page.locator(".share-draft > summary").click();
  await expect(page.locator(".variants")).toBeVisible();
  await expect(page.locator(".social-panel")).toHaveCount(0);
  await openTab(page, "Threads");
  await expect(page.getByRole("button", { name: /Publish to/ })).toHaveCount(0);
  await expect(
    page.getByText("Sample drafts stay in the sample."),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Copy text" })).toBeEnabled();
  await openTab(page, "x.com thread");
  await expect(page.getByRole("button", { name: /Publish to/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Copy part 1/ })).toBeEnabled();
});

for (const platform of ["x.com", "Threads"] as const) {
  test(`cancelling main draft changes preserves ${platform} edits`, async ({ page }) => {
    await mockAccounts(page, NONE_CONFIGURED);
    await loadDraft(page, DRAFT);
    await openTab(page, platform);
    const box = page.locator(`textarea[aria-label="${platform}"]`);
    await box.fill("Keep this " + TAGS);
    let warning = "";
    page.once("dialog", async (dialog) => {
      warning = dialog.message();
      await dialog.dismiss();
    });
    await page.locator("#draft").fill("Replacement");
    expect(warning).toContain("discard your " + platform + " edits");
    await expect(page.locator("#draft")).toHaveValue(DRAFT);
    await expect(box).toHaveValue("Keep this " + TAGS);
  });
}

for (const platform of ["LinkedIn","Threads"] as const) {
  test(`${platform} saved drafts reopen on the same device without publishing`, async ({page, context}) => {
    let published = 0;
    await context.route("**/api/publish/**",route => {
      published++;
      return route.abort();
    });
    await mockAccounts(page, NONE_CONFIGURED);
    await loadDraft(page,platform === "Threads" ? LONG_DRAFT : DRAFT);
    await openTab(page,platform);
    const box = page.locator(".variant-part textarea");
    const save = page.getByRole("button",{name:"Save on this device"});
    const original = await box.first().inputValue();
    await box.first().fill("api_key=abcdefgh");
    await expect(save).toBeDisabled();
    await box.first().fill("My edit " + original);
    const expected = await box.evaluateAll(items => items.map(item => (item as HTMLTextAreaElement).value));
    if (platform === "Threads") expect(expected.length).toBeGreaterThan(1);
    await save.click();
    await expect(page.getByText(/Saved in this browser/)).toBeVisible();
    const other = await context.newPage();
    await other.goto(new URL("/studio",page.url()).href);
    await other.getByText("Saved drafts (1)",{exact:true}).click();
    await other.getByRole("button",{name:"Open draft"}).click();
    await expect(other.getByRole("tab",{name:platform})).toHaveAttribute("aria-selected","true");
    const restored = other.locator(".variant-part textarea");
    await expect(restored).toHaveCount(expected.length);
    for (let i=0;i<expected.length;i++) await expect(restored.nth(i)).toHaveValue(expected[i]);
    await restored.first().fill("changed");
    other.once("dialog",dialog => dialog.accept());
    await other.getByRole("button",{name:"Open draft"}).click();
    await expect(restored.first()).toHaveValue(expected[0]);
    other.once("dialog",dialog => dialog.accept());
    await other.getByRole("button",{name:"Delete",exact:true}).click();
    await expect(page.locator(".saved-posts")).toHaveCount(0);
    expect(published).toBe(0);
    await other.close();
  });
}
