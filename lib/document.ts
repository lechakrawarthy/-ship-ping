export async function extractScreenshot(
  file: Blob,
  call: (path: string, form?: FormData) => Promise<any>,
) {
  if (
    !["image/png", "image/jpeg"].includes(file.type) ||
    file.size > 4000000 ||
    !file.size
  )
    throw Error("Choose one PNG or JPEG under 4 MB.");
  const form = new FormData();
  form.set(
    "file",
    file,
    file.type === "image/png" ? "screen.png" : "screen.jpg",
  );
  form.set("language", "en-IN");
  const root = "doc-ai/v1/job/";
  const { job_id } = await call(root + "parse", form);
  if (typeof job_id !== "string" || !/^[-\w]+$/.test(job_id))
    throw Error("No document ID returned.");
  const job = root + job_id;
  for (let i = 0; i < 25; i++) {
    const { status } = await call(job + "/status");
    if (status === "completed") {
      const data = await call(job + "/results");
      const blocks = data.documents?.[0]?.pages?.[0]?.blocks;
      if (!Array.isArray(blocks)) break;
      const text = blocks
        .filter((b) => b.layout_tag !== "image")
        .map((b) => (typeof b.text === "string" ? b.text : ""))
        .filter(Boolean)
        .join("\n")
        .trim();
      if (!text) break;
      return text;
    }
    if (/fail|cancel|error/.test(status)) break;
    await new Promise((r) => setTimeout(r, 1400));
  }
  throw Error(
    "Unable to read the image. Try a smaller crop or type your note.",
  );
}
