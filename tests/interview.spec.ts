import { test, expect } from "@playwright/test";
test.use({
  channel: "chrome",
  baseURL: process.env.PREVIEW_URL || "http://127.0.0.1:3123",
});
test("review only the speaker's answers before appending", async ({ page }) => {
  await page.goto("/studio?demo=1");
  const note = page.getByLabel("Voice note or typed update");
  await expect(note).toHaveValue(/I picked Post More Online/);
  const initial = await note.inputValue();
  await page.getByText("Import an interview").click();
  const file = page.getByLabel("Interview JSON");
  await file.setInputFiles({
    name: "example.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        phone: "omit",
        messages: [
          { role: "assistant", content: "What shipped?" },
          { role: "user", content: "Replay" },
          { role: "user", content: "తెలుగు" },
        ],
      }),
    ),
  });
  await page.getByRole("button", { name: "Read interview" }).click();
  await expect(page.getByLabel("Review answers")).toHaveValue("Replay\nతెలుగు");
  await expect(note).toHaveValue(initial);
  await page.getByRole("button", { name: "Add to note" }).click();
  await expect(note).toHaveValue(initial + "\nReplay\nతెలుగు");
});
