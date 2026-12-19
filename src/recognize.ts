import { PDFDocument, StandardFonts } from "pdf-lib";
import { gunzipSync } from "fflate";
import { render, encode, groups, type Input, type Result } from "./pdf";
import { pdfResult } from "./raster";
import core from "tesseract.js-core/tesseract-core-lstm.wasm.js?raw";
import adapter from "./recognize.worker.js?raw";
declare const __MODELS__: Record<string, string>;
export const languages = { eng: "English", spa: "Spanish", fra: "French" };
export type Language = keyof typeof languages;
type Response = { text: string; tsv: string };
function request(
  worker: Worker,
  data: { model: Uint8Array; lang: Language } | { image: Uint8Array },
  signal: AbortSignal,
) {
  return new Promise<Response>((resolve, reject) => {
    function cancel() {
      reject(Error("Recognition canceled."));
    }
    if (signal.aborted) return cancel();
    signal.addEventListener("abort", cancel, { once: true });
    worker.onmessage = (e) => {
      signal.removeEventListener("abort", cancel);
      if (e.data.error) reject(Error(e.data.error));
      else resolve(e.data);
    };
    worker.onerror = () =>
      reject(
        Error("Unable to start the offline OCR worker. Use a current browser."),
      );
    worker.postMessage(data);
  });
}
export async function recognize(
  input: Input,
  lang: Language,
  range: string,
  txt: boolean,
  signal: AbortSignal,
  report: (s: string) => void,
): Promise<Result> {
  const indices = range.trim()
    ? Array.from(new Set(groups(range, input.count).flat()))
    : Array.from({ length: input.count }, (_, i) => i);
  const doc = await PDFDocument.create(),
    font = await doc.embedFont(StandardFonts.Helvetica);
  const supported = new Set(font.getCharacterSet());
  const url = URL.createObjectURL(
    new Blob([core, "\n", adapter], { type: "text/javascript" }),
  );
  const worker = new Worker(url);
  const pages: string[] = [];
  try {
    report("Loading " + languages[lang] + "…");
    const compressed = Uint8Array.from(atob(__MODELS__[lang]), (c) =>
      c.charCodeAt(0),
    );
    await request(worker, { model: gunzipSync(compressed), lang }, signal);
    for (const [n, i] of indices.entries()) {
      report("Reading page " + (n + 1) + " of " + indices.length);
      const { canvas, w, h } = await render(input.view!, i + 1, 0, 0, 200);
      const result = await request(
        worker,
        { image: await encode(canvas, "image/png") },
        signal,
      );
      pages.push(result.text.trim());
      if (!txt) {
        const page = doc.addPage([w, h]);
        const img = await doc.embedJpg(
          await encode(canvas, "image/jpeg", 0.94),
        );
        page.drawImage(img, { width: w, height: h });
        // Place searchable, transparent words at their recognized bounding boxes.
        for (const row of result.tsv.split("\n")) {
          const fields = row.split("\t");
          if (fields[0] !== "5" || fields.length < 12) continue;
          const [x, y, width, height] = fields.slice(6, 10).map(Number);
          const word = Array.from(fields[11].trim())
            .filter((c) => supported.has(c.codePointAt(0)!))
            .join("");
          if (!word || !width || !height) continue;
          const size = Math.min(
            ((height * h) / canvas.height) * 1.4,
            (width * w) / canvas.width / font.widthOfTextAtSize(word, 1),
          );
          page.drawText(word, {
            x: (x * w) / canvas.width,
            y: h - ((y + height) * h) / canvas.height,
            font,
            size,
            opacity: 0,
          });
        }
      }
      canvas.width = 0;
    }
    if (!pages.some(Boolean))
      throw Error(
        "No words found. Try a clearer scan or a different language.",
      );
    if (txt)
      return {
        name: input.file.name.slice(0, -4) + "-ocr.txt",
        blob: new Blob([pages.join("\n\n")], {
          type: "text/plain;charset=utf-8",
        }),
      };
    return {
      ...pdfResult(input, "searchable", await doc.save()),
      notice: "Check the recognized words before relying on the text.",
    };
  } finally {
    worker.terminate();
    URL.revokeObjectURL(url);
  }
}
