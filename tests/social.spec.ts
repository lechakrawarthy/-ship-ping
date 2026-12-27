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
  await expect(page.locator("#draft")).toHaveValue(/placeholder/);
  await page.locator("#draft").fill(draft);
  await expect(page.locator(".variants")).toBeVisible();
}

async function openTab(
  page: Page,
  name: "LinkedIn" | "X" | "X thread" | "Threads",
) {
  await page.getByRole("tab", { name, exact: true }).click();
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

/** The shared PostPreviewPanel used by the LinkedIn, X and X thread tabs. */
function previewPanel(page: Page, platform: "X" | "LinkedIn") {
  return page.locator(`section[aria-label="${platform} preview"]`);
}

/**
 * The preview shortens long link labels the way X does. Everything else in
 * the post body is rendered verbatim, so this maps a copied/published part to
 * the text the preview should display.
 */
function xPreviewText(text: string) {
  return text.replace(/https?:\/\/[^\s]+/g, (url) => {
    const bare = url.replace(/^https?:\/\/(www\.)?/, "");
    return bare.length > 26 ? bare.slice(0, 26) + "…" : bare;
  });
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

test("tabs, editable previews, themes, copy, composers and blockers", async ({
  page,
  context,
}) => {
  test.setTimeout(90000);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.setViewportSize({ width: 1366, height: 900 });
  await mockAccounts(page, NONE_CONFIGURED);
  await loadDraft(page, DRAFT);
  await page.evaluate(() => document.fonts.ready);

  // Four platform tabs with correct roles and keyboard navigation.
  await expect(page.locator(".variant-tabs").getByRole("tab")).toHaveText([
    "LinkedIn",
    "X",
    "X thread",
    "Threads",
  ]);
  await expect(
    page.getByRole("tab", { name: "LinkedIn", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await page.getByRole("tab", { name: "LinkedIn", exact: true }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "X", exact: true })).toBeFocused();
  await expect(
    page.getByRole("tab", { name: "X", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await expect(previewPanel(page, "X")).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(
    page.getByRole("tab", { name: "LinkedIn", exact: true }),
  ).toBeFocused();
  await expect(previewPanel(page, "LinkedIn")).toBeVisible();

  // Unconfigured server: no Connect buttons, explanation shown, publishing absent.
  await expect(
    page.getByRole("heading", { name: "Social accounts" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: /^Connect / })).toHaveCount(0);
  await expect(
    page.getByText(/Direct publishing isn't configured on this server/).first(),
  ).toBeVisible();

  // LinkedIn preview: approximate label, identity, tokens, inactive action row.
  const li = previewPanel(page, "LinkedIn");
  await expect(li).toBeVisible();
  await expect(li.getByText("Approximate LinkedIn preview")).toBeVisible();
  await expect(li.locator("article strong")).toHaveText("Your name");
  await expect(li.locator("article header div span").nth(0)).toHaveText(
    "Your headline",
  );
  await expect(li.locator("article header div span").nth(1)).toHaveText("now");
  await expect(li.locator("article p")).toContainText(SHORT_NOTE);
  await expect(li.locator("article p span")).toHaveText([
    "https://github.com/owner/repo/commit/c77df2b",
    "@SarvamAI",
    "@SarvamForDevs",
    "#SarvamYearEndHackathon",
  ]);
  const liActions = li.locator('div[aria-hidden="true"]');
  await expect(liActions).toBeVisible();
  for (const label of ["Like", "Comment", "Repost", "Send"])
    await expect(liActions).toContainText(label);
  await expect(page.locator(".variant-count").first()).toHaveText(
    /^\d+\/3000$/,
  );

  // Edit the LinkedIn textarea: the preview gets the exact text copy uses,
  // folds after three lines behind "…more", and expands in place.
  const liText = page.locator('textarea[aria-label="LinkedIn"]');
  const liOriginal = await liText.inputValue();
  const extra = "More detail on the fix and the test. ".repeat(8).trim();
  const longerLi = liOriginal + " " + extra;
  await liText.fill(longerLi);
  const liParagraph = li.locator("article p");
  expect(await liParagraph.textContent()).toBe(longerLi);
  await expect(liParagraph).toContainText("More detail on the fix");
  const more = li.getByRole("button", { name: "…more" });
  await expect(more).toBeVisible();
  const folded = await liParagraph.evaluate((el) => ({
    scrollHeight: el.scrollHeight,
    clientHeight: el.clientHeight,
    clamp: getComputedStyle(el).webkitLineClamp,
  }));
  expect(folded.clamp).toBe("3");
  expect(folded.scrollHeight).toBeGreaterThan(folded.clientHeight + 1);
  await more.click();
  await expect(more).toHaveCount(0);
  await expect
    .poll(() =>
      liParagraph.evaluate((el) => el.scrollHeight <= el.clientHeight + 1),
    )
    .toBe(true);
  expect(await liParagraph.textContent()).toBe(longerLi);
  await expect(page.locator(".variant-count").first()).toHaveText(
    new RegExp("^" + Array.from(longerLi).length + "/3000$"),
  );

  // X single post preview: the text passed in matches the copied post, with
  // only long link labels shortened for display, plus per-post count and cost.
  await openTab(page, "X");
  const xp = previewPanel(page, "X");
  await expect(xp).toBeVisible();
  await expect(xp.getByText("Approximate X preview")).toBeVisible();
  await expect(xp.locator("article")).toHaveCount(1);
  await expect(xp.locator("article strong")).toHaveText("Your name");
  await expect(xp.locator("article strong + span")).toHaveText(
    "@yourhandle · now",
  );
  const xText = page.locator('textarea[aria-label="X"]');
  const xValue = await xText.inputValue();
  const xParagraph = xp.locator("article p");
  expect(await xParagraph.textContent()).toBe(xPreviewText(xValue));
  await expect(xParagraph).toContainText(SHORT_NOTE);
  await expect(xParagraph.locator("span")).toHaveText([
    "github.com/owner/repo/comm…",
    "@SarvamAI",
    "@SarvamForDevs",
    "#SarvamYearEndHackathon",
  ]);
  const xActions = xp.locator('div[aria-hidden="true"]');
  await expect(xActions).toBeVisible();
  await expect(xActions.locator("svg")).toHaveCount(5);
  await expect(xp.getByText(/^\d+ left$/)).toBeVisible();
  await expect(page.locator(".variant-count")).toHaveText(
    /^\d+\/280 weighted$/,
  );
  await expect(page.getByTestId("x-cost")).toContainText(
    "Estimated X API cost: $0.200",
  );
  await expect(page.getByTestId("x-cost")).toContainText(
    "1 post with a link at $0.200",
  );

  // Desktop/Phone and Light/Dim/Dark switches on the shared panel.
  const sizes = xp.getByRole("group", { name: "Screen size" });
  const colors = xp.getByRole("group", { name: "Preview colors" });
  await expect(xp).toHaveAttribute("data-theme", "light");
  await expect(sizes.getByRole("button", { name: "Desktop" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(sizes.getByRole("button", { name: "Phone" })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  const desktopWidth = await xp
    .locator("article")
    .evaluate((el) => el.getBoundingClientRect().width);
  await sizes.getByRole("button", { name: "Phone" }).click();
  await expect(sizes.getByRole("button", { name: "Phone" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(sizes.getByRole("button", { name: "Desktop" })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  const phoneWidth = await xp
    .locator("article")
    .evaluate((el) => el.getBoundingClientRect().width);
  expect(phoneWidth).toBeLessThanOrEqual(360);
  expect(phoneWidth).toBeLessThan(desktopWidth);
  await sizes.getByRole("button", { name: "Desktop" }).click();
  await expect(sizes.getByRole("button", { name: "Desktop" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  for (const theme of ["Dim", "Dark", "Light"] as const) {
    await colors.getByRole("button", { name: theme }).click();
    await expect(xp).toHaveAttribute("data-theme", theme.toLowerCase());
    await expect(
      colors.getByRole("button", { name: theme }),
    ).toHaveAttribute("aria-pressed", "true");
  }

  // Threads keeps its own persisted Light/Dark switch, independent of the panel.
  await openTab(page, "Threads");
  const tp = page.getByTestId("threads-preview");
  await expect(tp).toHaveAttribute("data-theme", "light");
  await expect(
    page.getByRole("tab", { name: "Threads", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await tp.getByRole("button", { name: "Dark" }).click();
  await expect(tp).toHaveAttribute("data-theme", "dark");
  expect(
    await page.evaluate(() => localStorage.getItem("ping-preview-theme-v1")),
  ).toBe("dark");
  await openTab(page, "LinkedIn");
  await expect(previewPanel(page, "LinkedIn")).toHaveAttribute(
    "data-theme",
    "light",
  );
  await openTab(page, "Threads");
  await expect(tp).toHaveAttribute("data-theme", "dark");
  await tp.getByRole("button", { name: "Light" }).click();
  await expect(tp).toHaveAttribute("data-theme", "light");
  await openTab(page, "X");
  await expect(xp).toHaveAttribute("data-theme", "light");

  // Copy and composer actions on X.
  await stubWindowOpen(page);
  await page.getByRole("button", { name: "Copy text" }).click();
  await expect(page.locator(".variant-status")).toHaveText("Copied X text.");
  expect(await readClipboard(page)).toBe(xValue);
  await page.getByRole("button", { name: "Open X composer" }).click();
  await expect(page.locator(".variant-status")).toHaveText(
    "Opened the X composer. Review the post there before sending.",
  );
  expect(await openedUrls(page)).toEqual([
    "https://x.com/intent/tweet?text=" + encodeURIComponent(xValue),
  ]);

  // Status is per tab: X thread starts clean, has no thread prefix for one post.
  await openTab(page, "X thread");
  await expect(page.locator(".variant-status")).toHaveText("");
  await expect(
    page.getByRole("tab", { name: "X thread", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await expect(previewPanel(page, "X").locator("article")).toHaveCount(1);
  await expect(page.locator('textarea[aria-label="X thread"]')).toHaveCount(1);
  await expect(
    page.getByRole("button", { name: "Open X composer" }),
  ).toBeVisible();
  await expect(page.getByTestId("x-cost")).toContainText(
    "Estimated X API cost: $0.200",
  );
  await page.getByRole("button", { name: "Copy text" }).click();
  await expect(page.locator(".variant-status")).toHaveText(
    "Copied X thread text.",
  );
  const xThreadValue = await page
    .locator('textarea[aria-label="X thread"]')
    .inputValue();
  expect(await readClipboard(page)).toBe(xThreadValue);
  expect(
    await previewPanel(page, "X").locator("article p").textContent(),
  ).toBe(xPreviewText(xThreadValue));
  await page.getByRole("button", { name: "Open X composer" }).click();
  await expect(page.locator(".variant-status")).toHaveText(
    "Opened the X composer. Review the post there before sending.",
  );
  expect((await openedUrls(page)).at(-1)).toBe(
    "https://x.com/intent/tweet?text=" + encodeURIComponent(xThreadValue),
  );

  // Threads preview: 500 counter, chain note absent for a single post, composer intent.
  await openTab(page, "Threads");
  const threads = page.getByTestId("threads-preview");
  await expect(threads).toBeVisible();
  await expect(threads).toHaveAttribute(
    "aria-label",
    "Threads approximate preview",
  );
  await expect(threads.locator(".pr-handle")).toHaveText("@yourhandle");
  await expect(threads.locator(".pr-actions")).toBeVisible();
  await expect(threads.locator(".pr-hashtag")).toHaveText([
    "#SarvamYearEndHackathon",
  ]);
  await expect(page.locator(".variant-count")).toHaveText(/^\d+\/500$/);
  await expect(threads.locator(".pr-chain-note")).toHaveCount(0);
  const threadsValue = await page
    .locator('textarea[aria-label="Threads"]')
    .inputValue();
  await page.getByRole("button", { name: "Open Threads composer" }).click();
  await expect(page.locator(".variant-status")).toHaveText(
    "Opened the Threads composer. Review the post there before sending.",
  );
  expect((await openedUrls(page)).at(-1)).toBe(
    "https://www.threads.com/intent/post?text=" +
      encodeURIComponent(threadsValue),
  );
  await page.getByRole("button", { name: "Copy text" }).click();
  await expect(page.locator(".variant-status")).toHaveText(
    "Copied Threads text.",
  );
  expect(await readClipboard(page)).toBe(threadsValue);

  // LinkedIn composer copies the edited text, then opens the feed composer.
  await openTab(page, "LinkedIn");
  await page.getByRole("button", { name: "Copy text" }).click();
  await expect(page.locator(".variant-status")).toHaveText(
    "Copied LinkedIn text.",
  );
  expect(await readClipboard(page)).toBe(longerLi);
  await page.evaluate(() => navigator.clipboard.writeText("stale"));
  await page.getByRole("button", { name: "Open LinkedIn composer" }).click();
  await expect(page.locator(".variant-status")).toHaveText(
    "LinkedIn text copied. Paste it into the composer that opened.",
  );
  expect(await readClipboard(page)).toBe(longerLi);
  expect((await openedUrls(page)).at(-1)).toBe(
    "https://www.linkedin.com/feed/?shareActive=true",
  );

  // Client-side blockers: missing tags, secrets, over-limit.
  await openTab(page, "X");
  const xBox = page.locator('textarea[aria-label="X"]');
  await xBox.fill("No tags in this post.");
  await expect(page.locator(".variant-blocker")).toContainText(
    "Include each event tag exactly once: @SarvamAI @SarvamForDevs #SarvamYearEndHackathon",
  );
  await expect(page.getByRole("button", { name: "Copy text" })).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Open X composer" }),
  ).toBeDisabled();
  await expect(page.getByRole("button", { name: /Publish to/ })).toHaveCount(0);

  await xBox.fill("ghp_abcdefghijklmnop " + TAGS);
  await expect(page.locator(".variant-blocker")).toContainText(
    "Remove possible credentials before copying, opening or publishing.",
  );
  await expect(page.getByRole("button", { name: "Copy text" })).toBeDisabled();

  await xBox.fill("word ".repeat(60) + TAGS);
  await expect(page.locator(".variant-blocker")).toContainText(
    /weighted characters and X allows 280/,
  );
  await expect(
    page.getByRole("button", { name: "Open X composer" }),
  ).toBeDisabled();
  await expect(page.locator(".variant-count")).toContainText("over limit");
  await expect(page.locator(".variant-blocker")).toHaveAttribute(
    "role",
    "alert",
  );
  // The preview still shows the whole post and flags it as over X's limit.
  const overLimitPost = xPreviewText("word ".repeat(60) + TAGS);
  await expect(xp.locator("article")).toHaveCount(1);
  expect(await xp.locator("article p").textContent()).toBe(overLimitPost);
  await expect(xp.getByText(/^\d+ over the limit$/)).toBeVisible();

  await xBox.fill("Back to a clean post. " + TAGS);
  await expect(page.locator(".variant-blocker")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Copy text" })).toBeEnabled();
  await expect(xp.getByText(/^\d+ left$/)).toBeVisible();

  // Editing the source draft resets variant edits.
  await page.locator("#draft").fill(DRAFT + " Updated.");
  await openTab(page, "LinkedIn");
  await expect(page.locator('textarea[aria-label="LinkedIn"]')).toHaveValue(
    /Updated\./,
  );
  await expect(page.locator('textarea[aria-label="LinkedIn"]')).not.toHaveValue(
    /More detail on the fix/,
  );

  // Phone width: nothing overflows horizontally.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBe(390);
});

test("feed-style previews: full-width slot, X timeline settings and LinkedIn feed at 390px", async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 1366, height: 900 });
  await mockAccounts(page, NONE_CONFIGURED);
  await loadDraft(page, DRAFT);
  await page.evaluate(() => document.fonts.ready);

  // The preview sits full width below the editor/review cards, not inside them.
  const slot = page.locator("#post-preview-slot");
  const editor = page.locator("section.panel.editor");
  await expect(
    slot.locator('section[aria-label="LinkedIn preview"]'),
  ).toBeVisible();
  await expect(
    page.locator('.variant-panel section[aria-label$="preview"]'),
  ).toHaveCount(0);
  const slotBox = await slot.boundingBox();
  const editorBox = await editor.boundingBox();
  expect(slotBox!.y).toBeGreaterThanOrEqual(editorBox!.y + editorBox!.height);
  expect(slotBox!.width).toBeGreaterThan(editorBox!.width);

  // LinkedIn: feed background with an inactive top bar (avatar + search box),
  // then the post card. Desktop/Phone and theme switches stay in the bar.
  const li = previewPanel(page, "LinkedIn");
  await expect(li.getByText("Approximate LinkedIn preview")).toBeVisible();
  const panelBox = await li.boundingBox();
  expect(panelBox!.x).toBe(slotBox!.x);
  expect(panelBox!.width).toBe(slotBox!.width);
  const liTopbar = li.getByTestId("li-topbar");
  await expect(liTopbar).toBeVisible();
  await expect(liTopbar.locator('[class*="__avatar"]')).toBeVisible();
  await expect(li.getByTestId("li-search")).toHaveText("Search");
  await expect(li.locator("input, textarea, a")).toHaveCount(0);
  await expect(li.locator("article")).toHaveCount(1);
  const liWidths: number[] = [];
  const liSizes = li.getByRole("group", { name: "Screen size" });
  for (const size of ["Desktop", "Phone"] as const) {
    await liSizes.getByRole("button", { name: size }).click();
    await expect(liSizes.getByRole("button", { name: size })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    liWidths.push(
      Math.round((await li.locator("article").boundingBox())!.width),
    );
  }
  expect(liWidths[1]).toBeLessThan(liWidths[0]);
  expect(liWidths[1]).toBeLessThanOrEqual(360);
  // No platform logos, left menus, trends, ads or fake engagement counts.
  await expect(li.locator("a, nav, [role='menu']")).toHaveCount(0);
  await expect(li).not.toContainText(
    /Premium|What's happening|Trending|Launch day|Suggested|Promoted|comments ·|\d+\s*reposts/i,
  );

  // X: 600px timeline column with For you / Following tabs, then the composer
  // showing the draft (character ring + inactive Post), then the finished post.
  // Theme and Desktop/Phone settings live in a side panel next to the column.
  await page
    .locator(".variant-tabs")
    .getByRole("tab", { name: "X", exact: true })
    .click();
  const xp = previewPanel(page, "X");
  await expect(xp.getByText("Approximate X preview")).toBeVisible();
  const column = xp.getByTestId("x-column");
  const settings = xp.getByTestId("x-settings");
  const columnBox = await column.boundingBox();
  const settingsBox = await settings.boundingBox();
  expect(Math.round(columnBox!.width)).toBe(600);
  expect(settingsBox!.x).toBeGreaterThanOrEqual(
    columnBox!.x + columnBox!.width,
  );
  const tabs = xp.getByTestId("x-feed-tabs");
  await expect(tabs.getByRole("tab")).toHaveText(["For you", "Following"]);
  await expect(tabs.getByRole("tab", { name: "For you" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await tabs.getByRole("tab", { name: "Following" }).click();
  await expect(tabs.getByRole("tab", { name: "Following" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(xp.locator("article")).toHaveCount(1);
  await tabs.getByRole("tab", { name: "For you" }).click();
  const xComposer = xp.getByTestId("x-composer");
  const xValue = await page.locator('textarea[aria-label="X"]').inputValue();
  expect(
    await xComposer.locator('[class*="__composerText"]').textContent(),
  ).toBe(xPreviewText(xValue));
  await expect(xComposer.locator('[class*="__ring"]')).toHaveCount(1);
  await expect(
    xComposer.getByRole("button", { name: "Post", exact: true }),
  ).toBeDisabled();
  await expect(xComposer.getByText(/^\d+ left$/)).toBeVisible();
  const composerBox = await xComposer.boundingBox();
  const xArticleBox = await xp.locator("article").boundingBox();
  expect(composerBox!.y + composerBox!.height).toBeLessThanOrEqual(
    xArticleBox!.y + 1,
  );
  await expect(settings.getByRole("group", { name: "Preview colors" })).toBeVisible();
  await expect(settings.getByRole("group", { name: "Screen size" })).toBeVisible();
  // No platform logos, left menus, trends, ads or fake engagement counts.
  await expect(xp.locator("a, nav, [role='menu']")).toHaveCount(0);
  await expect(xp).not.toContainText(
    /Premium|What's happening|Trending|Launch day|Suggested|Promoted|comments ·|\d+\s*reposts/i,
  );

  // 390px: X settings move above the timeline column, and both previews stay
  // inside the viewport without horizontal scrolling.
  await page.setViewportSize({ width: 390, height: 844 });
  const mobileSettingsBox = await settings.boundingBox();
  const mobileColumnBox = await column.boundingBox();
  expect(mobileSettingsBox!.y + mobileSettingsBox!.height).toBeLessThanOrEqual(
    mobileColumnBox!.y,
  );
  expect(mobileSettingsBox!.x).toBeGreaterThanOrEqual(0);
  expect(mobileSettingsBox!.x + mobileSettingsBox!.width).toBeLessThanOrEqual(
    390,
  );
  expect(mobileColumnBox!.x + mobileColumnBox!.width).toBeLessThanOrEqual(390);
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBe(390);
  await page
    .locator(".variant-tabs")
    .getByRole("tab", { name: "LinkedIn", exact: true })
    .click();
  const mobileLi = previewPanel(page, "LinkedIn");
  await expect(mobileLi.getByTestId("li-topbar")).toBeVisible();
  await expect(mobileLi.getByTestId("li-search")).toHaveText("Search");
  const mobileLiBox = await mobileLi.boundingBox();
  expect(mobileLiBox!.x).toBeGreaterThanOrEqual(0);
  expect(mobileLiBox!.x + mobileLiBox!.width).toBeLessThanOrEqual(390);
  await expect(mobileLi.getByText("Approximate LinkedIn preview")).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBe(390);
});

test("long drafts split into connected X and Threads chains with per-part copy", async ({
  page,
  context,
}) => {
  test.setTimeout(90000);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.setViewportSize({ width: 1366, height: 900 });
  await mockAccounts(page, NONE_CONFIGURED);
  await loadDraft(page, LONG_DRAFT);
  await stubWindowOpen(page);

  // X single is blocked while the thread tab is valid; its preview still
  // renders the whole post and marks it over the limit.
  await openTab(page, "X");
  await expect(page.locator(".variant-blocker")).toContainText(
    /weighted characters and X allows 280/,
  );
  await expect(page.getByRole("button", { name: "Copy text" })).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Open X composer" }),
  ).toBeDisabled();
  const xSinglePreview = previewPanel(page, "X");
  const xSingleValue = await page
    .locator('textarea[aria-label="X"]')
    .inputValue();
  await expect(xSinglePreview.locator("article")).toHaveCount(1);
  expect(await xSinglePreview.locator("article p").textContent()).toBe(
    xPreviewText(xSingleValue),
  );
  await expect(
    xSinglePreview.getByText(/^\d+ over the limit$/),
  ).toBeVisible();

  await openTab(page, "X thread");
  const xParts = page.locator('textarea[aria-label^="X thread part "]');
  const xCount = await xParts.count();
  expect(xCount).toBeGreaterThanOrEqual(2);
  await expect(page.locator(".variant-blocker")).toHaveCount(0);
  // One preview post per part, each fed the same string its textarea copies
  // and publishes.
  const xPreview = previewPanel(page, "X");
  const xArticles = xPreview.locator("article");
  await expect(xArticles).toHaveCount(xCount);
  for (let i = 0; i < xCount; i++) {
    const part = page.locator(".variant-part").nth(i);
    const box = part.locator(
      'textarea[aria-label="X thread part ' + (i + 1) + '"]',
    );
    const value = await box.inputValue();
    expect(await xArticles.nth(i).locator("p").textContent()).toBe(
      xPreviewText(value),
    );
    await expect(box).toHaveValue(
      new RegExp("^" + (i + 1) + "/" + xCount + " "),
    );
    await expect(part.locator(".variant-count")).toHaveText(/\/280 weighted$/);
  }
  // The composer shows part 1 of the thread with its character ring and
  // inactive Post button; finished posts keep only the action icons.
  const threadComposer = xPreview.getByTestId("x-composer");
  expect(
    await threadComposer.locator('[class*="__composerText"]').textContent(),
  ).toBe(xPreviewText(await xParts.nth(0).inputValue()));
  await expect(threadComposer.getByText(/^\d+ left$/)).toBeVisible();
  await expect(
    threadComposer.getByRole("button", { name: "Post", exact: true }),
  ).toBeDisabled();
  for (let i = 0; i < xCount; i++)
    await expect(xArticles.nth(i).locator('[class*="__count"]')).toHaveCount(0);
  const xCountLabels = page.locator(".variant-part .variant-count");
  for (let i = 0; i < xCount; i++)
    await expect(xCountLabels.nth(i)).not.toContainText("over limit");
  await expect(page.getByRole("button", { name: "Copy text" })).toHaveCount(0);

  const xPart1 = await xParts.nth(0).inputValue();
  const xPart2 = await xParts.nth(1).inputValue();
  await page.getByRole("button", { name: "Copy part 2" }).first().click();
  await expect(page.locator(".variant-status")).toHaveText(
    "Copied part 2 of " + xCount + ".",
  );
  expect(await readClipboard(page)).toBe(xPart2);
  await page.getByRole("button", { name: "Open X composer (part 1)" }).click();
  await expect(page.locator(".variant-status")).toHaveText(
    "Opened the X composer. Review the post there before sending.",
  );
  expect((await openedUrls(page)).at(-1)).toBe(
    "https://x.com/intent/tweet?text=" + encodeURIComponent(xPart1),
  );
  await expect(page.getByText(/composer opens with part 1 only/)).toBeVisible();
  await expect(page.getByTestId("x-cost")).toContainText(
    "Estimated X API cost",
  );

  // Editing one part keeps other parts and updates only that preview post.
  const part2Box = page.locator('textarea[aria-label="X thread part 2"]');
  const editedPart = "Edited second part with a new line.";
  await part2Box.fill(editedPart);
  expect(await xArticles.nth(1).locator("p").textContent()).toBe(editedPart);
  expect(await xArticles.nth(0).locator("p").textContent()).toBe(
    xPreviewText(xPart1),
  );
  // The composer still shows part 1 and its ring, not the edited second part.
  expect(
    await threadComposer.locator('[class*="__composerText"]').textContent(),
  ).toBe(xPreviewText(xPart1));
  await expect(threadComposer.getByText(/^\d+ left$/)).toBeVisible();
  await expect(xArticles.nth(1)).not.toContainText("left");
  await expect(page.locator(".variant-status")).toHaveText("");

  // Threads chain.
  await openTab(page, "Threads");
  const threads = page.getByTestId("threads-preview");
  await expect(threads).toBeVisible();
  const tParts = page.locator('textarea[aria-label^="Threads part "]');
  const tCount = await tParts.count();
  expect(tCount).toBeGreaterThanOrEqual(2);
  await expect(page.locator(".variant-blocker")).toHaveCount(0);
  await expect(threads.locator(".pr-post")).toHaveCount(tCount);
  await expect(threads.locator(".pr-chain-note")).toHaveText(
    "Connected chain · " + tCount + " posts",
  );
  for (let i = 0; i < tCount; i++) {
    const box = page.locator(
      'textarea[aria-label="Threads part ' + (i + 1) + '"]',
    );
    await expect(box).toHaveValue(
      new RegExp("^" + (i + 1) + "/" + tCount + " "),
    );
  }
  const tPart1 = await tParts.nth(0).inputValue();
  const tPart2 = await tParts.nth(1).inputValue();
  await page.getByRole("button", { name: "Copy part 2" }).first().click();
  await expect(page.locator(".variant-status")).toHaveText(
    "Copied part 2 of " + tCount + ".",
  );
  expect(await readClipboard(page)).toBe(tPart2);
  await page
    .getByRole("button", { name: "Open Threads composer (part 1)" })
    .click();
  await expect(page.locator(".variant-status")).toHaveText(
    "Opened the Threads composer. Review the post there before sending.",
  );
  expect((await openedUrls(page)).at(-1)).toBe(
    "https://www.threads.com/intent/post?text=" + encodeURIComponent(tPart1),
  );
  await expect(
    page.getByText(/Posts stay connected in this order/).first(),
  ).toBeVisible();

  // LinkedIn keeps one long post, passes the whole text to the preview and
  // folds it after three lines until "…more" is opened.
  await openTab(page, "LinkedIn");
  const li = previewPanel(page, "LinkedIn");
  const liBox = page.locator('textarea[aria-label="LinkedIn"]');
  await expect(liBox).toHaveCount(1);
  const longLiValue = await liBox.inputValue();
  const liParagraph = li.locator("article p");
  expect(await liParagraph.textContent()).toBe(longLiValue);
  await expect(liParagraph).toContainText("#SarvamYearEndHackathon");
  const more = li.getByRole("button", { name: "…more" });
  await expect(more).toBeVisible();
  expect(
    await liParagraph.evaluate((el) => el.scrollHeight > el.clientHeight + 1),
  ).toBe(true);
  await more.click();
  await expect(more).toHaveCount(0);
  await expect
    .poll(() =>
      liParagraph.evaluate((el) => el.scrollHeight <= el.clientHeight + 1),
    )
    .toBe(true);
  expect(await liParagraph.textContent()).toBe(longLiValue);

  // Mobile: the longest tab and chain stay inside 390px.
  await page.setViewportSize({ width: 390, height: 844 });
  await openTab(page, "X thread");
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBe(390);
  await openTab(page, "Threads");
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBe(390);
});

test("Preview as identity is saved locally and removed on clear", async ({
  page,
  context,
}) => {
  test.setTimeout(60000);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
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
    "meera_builds",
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
    avatar: "https://avatars.example/meera.png",
  });

  // Persist across a reload, and apply to other platforms too (handle gets @).
  await loadDraft(page, DRAFT);
  await expect(
    previewPanel(page, "LinkedIn").locator("article strong"),
  ).toHaveText("Meera Iyer");
  await expect(page.getByLabel("Preview name")).toHaveValue("Meera Iyer");
  await openTab(page, "X");
  const xp = previewPanel(page, "X");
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

test("connected X publish: confirm dialog, double-click guard, success and Radar prefill", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 1366, height: 900 });
  const accounts = await mockAccounts(page, connectedX());

  const bodies: Array<{ parts: string[]; resumeToken?: string }> = [];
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
      json: {
        ok: true,
        platform: "x",
        account: X_ACCOUNT,
        posted: [
          { index: 0, id: "99", url: "https://x.com/asharao/status/99" },
        ],
        urls: ["https://x.com/asharao/status/99"],
      },
    });
  });

  await loadDraft(page, DRAFT_NO_LINK);
  // Connected account details fill the preview until a saved identity overrides them.
  await expect(page.locator(".social-panel")).toContainText("Connected");
  await expect(page.locator(".social-panel")).toContainText("Asha Rao");
  await expect(page.locator(".social-panel")).toContainText("@asharao");
  await openTab(page, "X");
  const xp = previewPanel(page, "X");
  await expect(xp.locator("article strong")).toHaveText("Asha Rao");
  await expect(xp.locator("article strong + span")).toHaveText(
    "@asharao · now",
  );
  await expect(xp.locator("article img")).toHaveCount(0);
  await expect(xp.locator("article > div:first-child > span")).toHaveText("A");
  await expect(page.getByTestId("x-cost")).toContainText(
    "Estimated X API cost: $0.015",
  );
  const publishButton = page.getByRole("button", { name: "Publish to X" });
  await expect(publishButton).toBeVisible();
  const xValue = await page.locator('textarea[aria-label="X"]').inputValue();
  const previewTextCost = await page.getByTestId("x-cost").innerText();

  // Open the confirm dialog and inspect its facts.
  await publishButton.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAttribute("aria-modal", "true");
  await expect(
    dialog.getByRole("heading", { name: "Publish to X?" }),
  ).toBeVisible();
  await expect(dialog).toContainText(
    "This posts publicly right now from your connected account.",
  );
  await expect(dialog.locator(".confirm-facts")).toContainText("X");
  await expect(dialog.locator(".confirm-account")).toContainText(
    "Asha Rao (@asharao)",
  );
  await expect(dialog.locator(".confirm-account .pr-avatar")).toHaveCount(0);
  await expect(
    dialog.locator(".confirm-account .social-avatar-fallback"),
  ).toHaveText("AR");
  await expect(dialog.locator(".confirm-parts pre")).toHaveText(xValue);
  await expect(dialog.getByTestId("x-cost")).toContainText("$0.015");
  expect(await dialog.getByTestId("x-cost").innerText()).toBe(previewTextCost);
  const publishNow = dialog.getByRole("button", { name: "Publish now" });
  await expect(publishNow).toBeFocused();
  await expect(
    dialog.getByRole("button", { name: "Publish 1 post" }),
  ).toHaveCount(0);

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
  await dialog.getByRole("button", { name: "Publish now" }).click();
  const busy = dialog.getByRole("button", { name: "Publishing…" });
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
  expect(bodies[0]).toEqual({ parts: [xValue] });

  releaseGate();
  await expect(dialog).toHaveCount(0);
  const success = page.locator(".publish-result.is-success");
  await expect(success).toBeVisible();
  await expect(success).toContainText("Published 1 post to X.");
  await expect(
    success.getByRole("link", { name: "View post ↗" }),
  ).toHaveAttribute("href", "https://x.com/asharao/status/99");
  await expect(
    success.getByRole("link", { name: "Log in Ping Radar" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Publish to X" }),
  ).toBeVisible();
  expect(accounts.calls).toBeGreaterThanOrEqual(1);
  expect(bodies.length).toBe(1);

  // Logging in Ping Radar stores a one-time prefill and lands on the prefilled form.
  await success.getByRole("link", { name: "Log in Ping Radar" }).click();
  await expect(page).toHaveURL(/\/radar\?log=1$/);
  await expect(page.getByLabel("Public post URL")).toHaveValue(
    "https://x.com/asharao/status/99",
  );
  await expect(page.getByLabel("Journal summary")).toHaveValue(xValue);
  expect(
    await page.evaluate(() => localStorage.getItem("ping-radar-prefill-v1")),
  ).toBe(null);
  // A reload no longer prefills, because the one-time value was removed.
  await page.goto("/radar?log=1");
  await expect(page.getByLabel("Public post URL")).toHaveValue("");
});

test("partial thread failure shows posted parts and resumes only the remainder", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 1366, height: 900 });
  await mockAccounts(page, connectedX());

  const bodies: Array<{ parts: string[]; resumeToken?: string }> = [];
  let releaseResume: () => void = () => {};
  const resumeGate = new Promise<void>((resolve) => {
    releaseResume = resolve;
  });
  const postedFirst: PublishedPart = {
    index: 0,
    id: "p1",
    url: "https://x.com/asharao/status/p1",
  };
  await page.route("**/api/publish/x", async (route) => {
    const body = route.request().postDataJSON();
    bodies.push(body);
    if (bodies.length === 1) {
      await route.fulfill({
        status: 502,
        json: {
          ok: false,
          error: "X rejected this post (400): Duplicate content",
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
        platform: "x",
        account: X_ACCOUNT,
        posted: [
          postedFirst,
          { index: 1, id: "p2", url: "https://x.com/asharao/status/p2" },
          { index: 2, id: "p3", url: "https://x.com/asharao/status/p3" },
        ],
        urls: [
          postedFirst.url,
          "https://x.com/asharao/status/p2",
          "https://x.com/asharao/status/p3",
        ],
      },
    });
  });

  await loadDraft(page, LONG_DRAFT);
  await openTab(page, "X thread");
  const partBoxes = page.locator('textarea[aria-label^="X thread part "]');
  const partCount = await partBoxes.count();
  expect(partCount).toBe(3);
  const partValues: string[] = [];
  for (let i = 0; i < partCount; i++)
    partValues.push(await partBoxes.nth(i).inputValue());

  await page.getByRole("button", { name: "Publish to X" }).click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByRole("heading", { name: "Publish to X?" }),
  ).toBeVisible();
  await expect(dialog.locator(".confirm-facts")).toContainText(
    "X · 3 connected posts",
  );
  await expect(dialog.locator(".confirm-parts pre")).toHaveCount(3);
  for (let i = 0; i < 3; i++)
    await expect(dialog.locator(".confirm-parts pre").nth(i)).toHaveText(
      partValues[i],
    );
  await expect(dialog.locator(".confirm-warning")).toContainText(
    "X posts these in order as connected replies. If a later part fails, earlier parts stay published.",
  );
  await expect(dialog.getByTestId("x-cost")).toContainText(
    "Estimated X API cost",
  );
  await dialog.getByRole("button", { name: "Publish 3 posts" }).click();

  await expect(dialog).toHaveCount(0);
  const partial = page.locator(".publish-result.is-partial");
  await expect(partial).toBeVisible();
  await expect(partial.locator(".publish-result-title")).toContainText(
    "Stopped after 1 of 3 posts",
  );
  await expect(partial).toContainText(
    "X rejected this post (400): Duplicate content",
  );
  await expect(
    partial.getByRole("link", { name: "View post 1 ↗" }),
  ).toHaveAttribute("href", postedFirst.url);
  await expect(partial).toContainText(
    "Resuming sends only the remaining 2 parts. The text must stay unchanged.",
  );
  await expect(
    partial.getByRole("button", { name: /Resume remaining 2 parts/ }),
  ).toBeVisible();
  await expect(
    partial.getByRole("link", { name: "Log in Ping Radar" }),
  ).toHaveCount(0);
  expect(bodies.length).toBe(1);
  expect(bodies[0]).toEqual({ parts: partValues });

  await partial
    .getByRole("button", { name: /Resume remaining 2 parts/ })
    .click();
  await expect(
    partial.getByRole("button", { name: /Resuming…/ }),
  ).toBeDisabled();
  expect(bodies.length).toBe(2);
  expect(bodies[1]).toEqual({
    parts: partValues,
    resumeToken: "resume-token-1",
  });
  releaseResume();

  const success = page.locator(".publish-result.is-success");
  await expect(success).toBeVisible();
  await expect(success).toContainText("Published 3 posts to X.");
  const links = success.locator(".posted-links a");
  await expect(links).toHaveCount(3);
  await expect(links.nth(0)).toHaveAttribute("href", postedFirst.url);
  await expect(links.nth(1)).toHaveAttribute(
    "href",
    "https://x.com/asharao/status/p2",
  );
  await expect(links.nth(2)).toHaveAttribute(
    "href",
    "https://x.com/asharao/status/p3",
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
  await mockAccounts(page, connectedX());
  let requests = 0;
  await page.route("**/api/publish/x", async (route) => {
    requests++;
    await route.fulfill({
      status: 502,
      json: {
        ok: false,
        error:
          "X did not confirm whether this post was created. Check your X account before trying again.",
        reconnect: false,
        unclear: true,
        unclearAt: 1,
        posted: [
          { index: 0, id: "p1", url: "https://x.com/asharao/status/p1" },
        ],
      },
    });
  });
  await loadDraft(page, LONG_DRAFT);
  await openTab(page, "X thread");
  await page.getByRole("button", { name: "Publish to X" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /^Publish 3 posts$/ })
    .click();

  const unclear = page.locator(".publish-result.is-unclear");
  await expect(unclear).toBeVisible();
  await expect(unclear.locator(".publish-result-title")).toContainText(
    "Needs a manual check",
  );
  await expect(unclear).toContainText(
    "X did not confirm whether this post was created. Check your X account before trying again.",
  );
  await expect(unclear).toContainText(
    "Part 2 could not be confirmed. Nothing is retried automatically.",
  );
  await expect(
    unclear.getByRole("link", { name: "View post 1 ↗" }),
  ).toHaveAttribute("href", "https://x.com/asharao/status/p1");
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
  await mockAccounts(page, connectedX());
  let requests = 0;
  await page.route("**/api/publish/x", async (route) => {
    requests++;
    await route.abort("connectionreset");
  });
  await loadDraft(page, DRAFT_NO_LINK);
  await openTab(page, "X");
  await page.getByRole("button", { name: "Publish to X" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Publish now" })
    .click();

  const unclear = page.locator(".publish-result.is-unclear");
  await expect(unclear).toBeVisible();
  await expect(unclear).toContainText(
    "Could not confirm whether X published anything. Check your X account before trying again.",
  );
  await expect(unclear.getByRole("button", { name: /Resume/ })).toHaveCount(0);
  await page.waitForTimeout(700);
  expect(requests).toBe(1);
});

test("expired connection on publish asks to reconnect, refreshes accounts and hides publish", async ({
  page,
}) => {
  test.setTimeout(60000);
  const accounts = await mockAccounts(page, connectedX());
  let requests = 0;
  await page.route("**/api/publish/x", async (route) => {
    requests++;
    accounts.current = configuredNone();
    await route.fulfill({
      status: 401,
      json: {
        ok: false,
        error: "Your X connection expired. Reconnect X and try again.",
        reconnect: true,
        posted: [],
      },
    });
  });
  await loadDraft(page, DRAFT_NO_LINK);
  await openTab(page, "X");
  await page.getByRole("button", { name: "Publish to X" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Publish now" })
    .click();

  const result = page.locator(".publish-result.is-error");
  await expect(result).toBeVisible();
  await expect(result.locator(".publish-result-title")).toContainText(
    "Not published to X",
  );
  await expect(result).toContainText(
    "Your X connection expired. Reconnect X and try again.",
  );
  await expect(result).toContainText("Reconnect X above, then try again.");
  await expect(result.getByRole("button", { name: /Resume/ })).toHaveCount(0);

  // Accounts are reloaded; the card flips to "Not connected" and publish disappears.
  await expect.poll(() => accounts.calls).toBeGreaterThanOrEqual(2);
  const card = page.locator('.social-card[data-platform="x"]');
  await expect(card).toContainText("Not connected");
  await expect(card.getByRole("link", { name: "Connect X" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Publish to X" })).toHaveCount(
    0,
  );
  await expect(
    page.getByText("Connect X above to publish directly from here."),
  ).toBeVisible();
  await result.getByRole("button", { name: "Dismiss" }).click();
  await expect(page.locator(".publish-result")).toHaveCount(0);
  expect(requests).toBe(1);
});

test("390px layout keeps tabs, dialog and results inside the viewport", async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 390, height: 844 });
  await mockAccounts(page, connectedX());
  let bodies = 0;
  await page.route("**/api/publish/x", async (route) => {
    bodies++;
    await route.fulfill({
      json: {
        ok: true,
        platform: "x",
        account: X_ACCOUNT,
        posted: [
          { index: 0, id: "m1", url: "https://x.com/asharao/status/m1" },
          { index: 1, id: "m2", url: "https://x.com/asharao/status/m2" },
          { index: 2, id: "m3", url: "https://x.com/asharao/status/m3" },
        ],
        urls: [
          "https://x.com/asharao/status/m1",
          "https://x.com/asharao/status/m2",
          "https://x.com/asharao/status/m3",
        ],
      },
    });
  });
  await loadDraft(page, LONG_DRAFT);
  await openTab(page, "X thread");
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBe(390);

  await page.getByRole("button", { name: "Publish to X" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const box = await dialog.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(390);
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(box!.y + box!.height).toBeLessThanOrEqual(844);
  await expect(
    dialog.getByRole("button", { name: "Publish 3 posts" }),
  ).toBeInViewport();
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );

  await dialog.getByRole("button", { name: "Publish 3 posts" }).click();
  const success = page.locator(".publish-result.is-success");
  await expect(success).toBeVisible();
  await expect(success).toContainText("Published 3 posts to X.");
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
  let disconnectCalls = 0;
  let disconnectMethod = "";
  await page.route("**/api/auth/*/disconnect", async (route) => {
    disconnectCalls++;
    disconnectMethod = route.request().method();
    expect(disconnectMethod).toBe("POST");
    accounts.current = configuredNone();
    await route.fulfill({ json: { ok: true, platform: "linkedin" } });
  });

  // Success notice after returning from OAuth; URL is cleaned.
  await page.goto("/studio?social=connected&platform=x");
  const notice = page.locator(".social-notice");
  await expect(notice).toHaveAttribute("role", "status");
  await expect(notice).toContainText(
    "X connected. You can publish from its preview tab.",
  );
  await expect(page).toHaveURL(/\/studio$/);
  for (const [id, label] of [
    ["x", "X"],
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
  accounts.current = {
    x: { configured: true, account: null },
    linkedin: {
      configured: true,
      account: {
        id: "li-1",
        name: "Asha Rao",
        handle: "",
        headline: "Builder",
      },
    },
    threads: { configured: true, account: null },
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
  await page.goto("/studio?demo=1");
  await expect(page.locator("#draft")).toHaveValue(/Tanglish/);
  await expect(page.locator(".variants")).toBeVisible();
  await expect(page.locator(".social-panel")).toContainText("Asha Rao");
  await openTab(page, "Threads");
  await expect(page.getByRole("button", { name: /Publish to/ })).toHaveCount(0);
  await expect(
    page.getByText("Sample drafts stay in the sample."),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Copy text" })).toBeEnabled();
  await openTab(page, "X thread");
  await expect(page.getByRole("button", { name: /Publish to/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Copy part 1/ })).toBeEnabled();
});
