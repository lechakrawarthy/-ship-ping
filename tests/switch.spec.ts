import { test, expect, type Page } from "@playwright/test";
test.use({
  channel: "chrome",
  baseURL: process.env.PREVIEW_URL || "http://127.0.0.1:3123",
});
async function openTools(page: Page) {
  const closed = page.locator(".draft-tools > details:not([open])");
  await expect(page.locator(".draft-tools > details")).toBeAttached();
  if (await closed.count()) await closed.locator(":scope > summary").click();
}
test("English stays the source across all targets, edits, failures and reload", async ({
  page,
}) => {
  const calls: string[] = [];
  const hosted = !!process.env.PREVIEW_URL;
  let fail = false;
  await page.route(
    hosted ? "https://api.sarvam.ai/translate" : "**/api/translate",
    async (route) => {
      const { input, target, target_language_code, source_language_code } =
        route.request().postDataJSON();
      if (hosted) expect(source_language_code).toBe("en-IN");
      const lang = target || target_language_code;
      calls.push(lang + " " + input);
      const text =
        lang === "hi-IN" ? "नमस्ते" : lang === "ml-IN" ? "നമസ്കാരം" : lang;
      await route.fulfill({
        status: fail ? 429 : 200,
        headers: { "access-control-allow-origin": "*" },
        json: { text, translated_text: text, error: "Rate limit" },
      });
    },
  );
  await page.goto("/studio");
  if (hosted) {
    await page.getByText("Connect Sarvam").click();
    await page.getByLabel("Sarvam API key").fill("temporary_test_credential");
    await page.getByRole("button", { name: "Connect", exact: true }).click();
  }
  await openTools(page);
  const draft = page.locator("#draft"),
    select = page.getByLabel("Translate English to");
  const go = async (lang: string) => {
    await select.selectOption(lang);
    await page.getByRole("button", { name: "Translate", exact: true }).click();
  };
  await draft.fill("Hello");
  await go("hi-IN");
  await expect(draft).toHaveValue("नमस्ते");
  await go("ml-IN");
  await expect(draft).toHaveValue("നമസ്കാരം");
  await draft.fill("എന്റെ കുറിപ്പ്");
  await go("hi-IN");
  await expect(draft).toHaveValue("नमस्ते");
  await go("ml-IN");
  await expect(draft).toHaveValue("എന്റെ കുറിപ്പ്");
  expect(calls).toEqual(["hi-IN Hello", "ml-IN Hello"]);
  for (const id of [
    "ta-IN",
    "te-IN",
    "kn-IN",
    "mr-IN",
    "bn-IN",
    "gu-IN",
    "pa-IN",
    "od-IN",
  ]) {
    await go(id);
    await expect(draft).toHaveValue(id);
  }
  expect(calls.every((s) => s.endsWith(" Hello"))).toBeTruthy();
  await page.getByText("Restore English", { exact: true }).click();
  await draft.fill("Changed");
  page.once("dialog", (d) => d.accept());
  fail = true;
  await go("hi-IN");
  await expect(page.getByText(/429|Rate limit/).first()).toBeVisible();
  await expect(draft).toHaveValue("Changed");
  await page.reload();
  await openTools(page);
  await expect(draft).toHaveValue("Changed");
  await page.getByRole("button", { name: "Open Malayalam" }).click();
  await expect(draft).toHaveValue("എന്റെ കുറിപ്പ്");
  await expect(page.getByText(/English has changed/)).toBeVisible();
});
