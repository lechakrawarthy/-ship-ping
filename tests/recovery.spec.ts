import { test, expect } from "@playwright/test";
test.use({
  channel: "chrome",
  baseURL: process.env.PREVIEW_URL || "http://127.0.0.1:3123",
});
test("microphone denial, invalid files and unavailable repositories keep typed work", async ({
  page,
}) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw Error("denied");
    };
  });
  await page.goto("/studio");
  await page.getByRole("button", { name: "Record", exact: true }).click();
  await expect(page.getByText(/Microphone unavailable/)).toBeVisible();
  const note = page.getByLabel("Voice note or typed update");
  await note.fill("Manual note");
  await page.getByText("Import an interview").click();
  await page
    .getByLabel("Interview JSON")
    .setInputFiles({
      name: "bad.json",
      mimeType: "application/json",
      buffer: Buffer.from("{"),
    });
  await page.getByText("Read interview").click();
  await expect(page.getByText(/valid JSON/)).toBeVisible();
  await page.getByLabel("Public GitHub repository").fill("bad");
  await page.getByText("Fetch", { exact: true }).click();
  await expect(page.getByText(/Enter owner/)).toBeVisible();
  await expect(note).toHaveValue("Manual note");
});
test("offline and partial failures never replace the editor or persist a key", async ({
  page,
}) => {
  test.skip(!process.env.PREVIEW_URL, "direct key mode");
  await page.goto("/studio");
  await page.getByText("Connect Sarvam", { exact: true }).click();
  await page.getByLabel("Sarvam API key").fill("test_session_key");
  await page.getByRole("button", { name: "Connect", exact: true }).click();
  const draft = page.locator("#draft"),
    src = "First line\nSecond line";
  await draft.fill(src);
  let step = 0;
  await page.route("https://api.sarvam.ai/translate", (r) => {
    const status = [200, 401, 503, 0, 200][step++];
    if (!status) return r.abort();
    return r.fulfill({
      status,
      headers: { "access-control-allow-origin": "*" },
      json: { translated_text: step === 1 ? "नमस्ते" : "" },
    });
  });
  for (const msg of [
    /rejected the key/,
    /temporarily unavailable/,
    /fetch|network|offline/i,
    /No usable/,
  ]) {
    await page.getByRole("button", { name: "Translate", exact: true }).click();
    await expect(page.getByText(msg).first()).toBeVisible();
    await expect(draft).toHaveValue(src);
  }
  await page.getByText("Disconnect key").click();
  await page.reload();
  await expect(draft).toHaveValue(src);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(
    "test_session_key",
  );
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", {name: "Start over", exact: true}).click();
  await expect(draft).toHaveValue("");
});
