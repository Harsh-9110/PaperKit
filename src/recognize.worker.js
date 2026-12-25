// Appended to the bundled Tesseract runtime inside a dedicated offline worker.
let engine, api;

function readPage(image, dpi) {
  engine.FS.writeFile("/input", image);
  try {
    if (api.SetImageFile(1, 0) !== 0)
      throw Error("Could not read this page image.");
    api.SetSourceResolution(dpi);
    if (api.Recognize(null) !== 0) throw Error("Text recognition failed.");
    const clean = (value) => value.replaceAll("्\u200d", "्");
    const text = clean(api.GetUTF8Text()),
      tsv = clean(api.GetTSVText(0));
    let total = 0,
      count = 0,
      weak = 0;
    for (const line of tsv.split("\n")) {
      const fields = line.split("\t");
      if (fields[0] !== "5" || !fields[11]?.trim()) continue;
      const confidence = Number(fields[10]);
      total += confidence;
      count++;
      if (confidence < 65) weak++;
    }
    return { text, tsv, count, weak, score: count ? total / count : 0 };
  } finally {
    api.Clear();
    engine.FS.unlink("/input");
  }
}

// Work on a separate grayscale copy. A local blurred background lets us
// increase contrast around faint strokes without modifying the visible scan.
async function sharpen(image) {
  const bitmap = await createImageBitmap(
    new Blob([image], { type: "image/png" }),
  );
  const { width, height } = bitmap;
  if (width * height > 12000000) {
    bitmap.close();
    return null;
  }
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  try {
    ctx.filter = "grayscale(1)";
    ctx.drawImage(bitmap, 0, 0);
    const original = ctx.getImageData(0, 0, width, height);
    ctx.filter = "grayscale(1) blur(1.5px)";
    ctx.drawImage(bitmap, 0, 0);
    const soft = ctx.getImageData(0, 0, width, height).data;
    const px = original.data;
    for (let i = 0; i < px.length; i += 4) {
      const value = px[i] + 12 * (px[i] - soft[i]);
      px[i] = px[i + 1] = px[i + 2] = value;
    }
    ctx.putImageData(original, 0, 0);
    const png = await canvas.convertToBlob({ type: "image/png" });
    return new Uint8Array(await png.arrayBuffer());
  } finally {
    bitmap.close();
    canvas.width = 0;
  }
}

async function recognizePage({ image, quality, dpi }) {
  const first = readPage(image, dpi);
  if (
    quality === "original" ||
    (quality === "auto" && first.score >= 85 && !first.weak)
  )
    return first;
  const enhanced = await sharpen(image);
  if (!enhanced) return first;
  const second = readPage(enhanced, dpi);
  // Penalize passes that get high confidence by missing much of the page.
  const coverage = Math.max(first.count, second.count, 1);
  const rank = (pass) => pass.score + (25 * pass.count) / coverage;
  return rank(second) > rank(first) ? second : first;
}
self.onmessage = async ({ data }) => {
  try {
    if (data.models) {
      engine = await TesseractCore();
      for (const [language, model] of Object.entries(data.models)) {
        const compressed = Uint8Array.from(atob(model), (c) => c.charCodeAt(0));
        const stream = new Blob([compressed])
          .stream()
          .pipeThrough(new DecompressionStream("gzip"));
        engine.FS.writeFile(
          language + ".traineddata",
          new Uint8Array(await new Response(stream).arrayBuffer()),
        );
      }
      api = new engine.TessBaseAPI();
      if (api.Init(".", data.lang, 1) !== 0)
        throw Error("Could not initialize the language model.");
      api.SetPageSegMode(3);
      self.postMessage({ ready: true });
    } else {
      const { text, tsv } = await recognizePage(data);
      self.postMessage({ text, tsv });
    }
  } catch (e) {
    self.postMessage({ error: e.message || "Text recognition failed." });
  }
};
