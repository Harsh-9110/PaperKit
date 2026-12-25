import { PDFDocument } from "pdf-lib";
import { render, encode, groups, type Input, type Result } from "./pdf";
import { pdfResult } from "./raster";
import { addOcrLayer } from "./ocrLayer";
import core from "tesseract.js-core/tesseract-core-lstm.wasm.js?raw";
import adapter from "./recognize.worker.js?raw";
declare const __MODELS__: Record<string, string>;
export const languages = {
  eng: "English",
  hin: "Hindi (हिन्दी)",
  spa: "Spanish",
  fra: "French",
};
export type Language = keyof typeof languages;
export type ScanMode = "auto" | "original" | "enhance";
type Response = { text: string; tsv: string };
function request(
  worker: Worker,
  data:
    | { model: string; lang: Language }
    | { image: Uint8Array; quality: ScanMode },
  signal: AbortSignal,
) {
  return new Promise<Response>((resolve, reject) => {
    if (signal.aborted) return reject(Error("Recognition canceled."));
    function cancel() {
      reject(Error("Recognition canceled."));
    }
    signal.addEventListener("abort", cancel, { once: true });
    worker.onmessage = (e) => {
      signal.removeEventListener("abort", cancel);
      if (e.data.error) reject(Error(e.data.error));
      else resolve(e.data);
    };
    worker.onerror = () => {
      signal.removeEventListener("abort", cancel);
      reject(
        Error("Unable to start the offline OCR worker. Use a current browser."),
      );
    };
    worker.postMessage(data, "image" in data ? [data.image.buffer] : []);
  });
}
export async function recognize(
  input: Input,
  lang: Language,
  range: string,
  txt: boolean,
  quality: ScanMode,
  signal: AbortSignal,
  report: (s: string) => void,
): Promise<Result> {
  const indices = range.trim()
    ? Array.from(new Set(groups(range, input.count).flat()))
    : Array.from({ length: input.count }, (_, i) => i);
  const doc = await PDFDocument.create();
  const url = URL.createObjectURL(
    new Blob([core, "\n", adapter], { type: "text/javascript" }),
  );
  const worker = new Worker(url);
  const pages: string[] = [];
  try {
    report("Loading " + languages[lang] + "…");
    await request(worker, { model: __MODELS__[lang], lang }, signal);
    for (const [n, i] of indices.entries()) {
      report("Reading page " + (n + 1) + " of " + indices.length);
      const { canvas, w, h } = await render(
        input.view!,
        i + 1,
        0,
        0,
        200,
        signal,
      );
      const result = await request(
        worker,
        { image: await encode(canvas, "image/png"), quality },
        signal,
      );
      pages.push(result.text.trim());
      if (!txt) {
        const page = doc.addPage([w, h]);
        const img = await doc.embedJpg(
          await encode(canvas, "image/jpeg", 0.94),
        );
        page.drawImage(img, { width: w, height: h });
        addOcrLayer(page, result.tsv, canvas.width, canvas.height);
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
