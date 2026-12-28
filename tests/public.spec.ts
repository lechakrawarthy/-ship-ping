import { test, expect } from "@playwright/test";
test.use({ channel: "chrome", baseURL: process.env.PREVIEW_URL });
test.skip(
  !process.env.PREVIEW_URL,
  "Run against a hosted build without a server key",
);
test("temporary credentials are used only with Sarvam and clear on reload", async ({
  page,
}) => {
  const fake = "temporary_test_credential";
  const seen: string[] = [];
  let leaked = false;
  page.on("request", (r) => {
    if (
      new URL(r.url()).origin !== "https://api.sarvam.ai" &&
      JSON.stringify([r.url(), r.headers(), r.postData()]).includes(fake)
    )
      leaked = true;
  });
  await page.route("https://api.sarvam.ai/**", (route) => {
    const request = route.request();
    expect(request.headers()["api-subscription-key"]).toBe(fake);
    seen.push(new URL(request.url()).pathname);
    return route.fulfill({
      headers: { "access-control-allow-origin": "*" },
      json: request.url().endsWith("translate")
        ? { translated_text: "आज की खबर" }
        : { choices: [{ message: { content: "Today I recorded a note." } }] },
    });
  });
  await page.goto("/studio");
  await page.getByText("Connect Sarvam", { exact: true }).click();
  await page.getByLabel("Sarvam API key").fill(fake);
  await page.getByRole("button", { name: "Connect", exact: true }).click();
  await page.getByLabel("Voice note or typed update").fill("I recorded a note");
  await page.getByText("Generate with Sarvam 105B").click();
  await expect(page.getByLabel("Draft", { exact: true })).toHaveValue(
    /Today I recorded/,
  );
  await page.getByRole("button", { name: "Translate", exact: true }).click();
  await expect(page.locator("#draft")).toHaveValue(/आज की खबर/);
  await expect(page.getByText("All event tags present")).toBeVisible();
  expect(seen).toEqual(["/v2/chat/completions", "/translate"]);
  expect(
    await page.evaluate(() => JSON.stringify([localStorage, sessionStorage])),
  ).not.toContain(fake);
  await page.reload();
  await expect(page.getByText("Connect Sarvam", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Sarvam API key")).toHaveValue("");
  await expect(page.getByText("Disconnect key")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Restore English" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Restore English" }).click();
  await expect(page.locator("#draft")).toHaveValue(/Today I recorded/);
  expect(leaked).toBe(false);
});
test("production journal and public GitHub evidence load", async ({ page }) => {
  await page.goto("/journal?repo=lechakrawarthy/-ship-ping");
  await expect(
    page.locator(".entry").getByText(/One text file and a question/),
  ).toBeVisible({
    timeout: 15000,
  });
  await page.goto("/studio");
  await page
    .getByLabel("Public GitHub repository")
    .fill("lechakrawarthy/-ship-ping");
  await page.getByText("Fetch", { exact: true }).click();
  await page.locator(".commits input").first().check({ timeout: 15000 });
  await page.getByText(/Inspect changes ·/).click();
  await expect(page.locator(".evidence summary")).toContainText(
    /\d+ of \d+ files/,
    {
      timeout: 15000,
    },
  );
});
