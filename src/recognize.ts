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
  "hin+eng": "Hindi + English",
  spa: "Spanish",
  fra: "French",
};
export type Language = keyof typeof languages;
export type ScanMode = "auto" | "original" | "enhance";
type Response = { text: string; tsv: string };
function request(
  worker: Worker,
  data:
    | { models: Record<string, string>; lang: Language }
    | { image: Uint8Array; quality: ScanMode; dpi: number },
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
export type OcrWord = {
  row: number;
  text: string;
  line: string;
  confidence: number;
  x: number;
  y: number;
  w: number;
  h: number;
};
export type Reading = Response & {
  num: number;
  words: OcrWord[];
  edits: Record<number, string>;
};

function parsePage(
  response: Response,
  num: number,
  width: number,
  height: number,
): Reading {
  const words = response.tsv.split("\n").flatMap((line, row) => {
    const f = line.split("\t");
    if (f[0] !== "5" || !f[11]?.trim()) return [];
    const [x, y, w, h, confidence] = f.slice(6, 11).map(Number);
    return [
      {
        row,
        line: f.slice(2, 5).join("."),
        text: f[11].trim(),
        confidence,
        x: x / width,
        y: y / height,
        w: w / width,
        h: h / height,
      },
    ];
  });
  return { ...response, num, words, edits: {} };
}

// Corrections change the text layer only. Keep the original word positions.
function corrected(page: Reading): Response {
  if (!Object.keys(page.edits).length) return page;
  const rows = page.tsv.split("\n");
  let line = "",
    text = "";
  for (const word of page.words) {
    const value = (page.edits[word.row] ?? word.text).trim();
    const fields = rows[word.row].split("\t");
    fields[11] = value;
    rows[word.row] = fields.join("\t");
    if (!value) continue;
    if (text) text += word.line === line ? " " : "\n";
    text += value;
    line = word.line;
  }
  return { text, tsv: rows.join("\n") };
}

export async function recognize(
  input: Input,
  lang: Language,
  range: string,
  txt: boolean,
  quality: ScanMode,
  dpi: number,
  signal: AbortSignal,
  report: (s: string) => void,
  previous: Reading[] | undefined,
  remember: (pages: Reading[]) => void,
): Promise<Result> {
  const indices = range.trim()
    ? Array.from(new Set(groups(range, input.count).flat()))
    : Array.from({ length: input.count }, (_, i) => i);
  const doc = txt ? undefined : await PDFDocument.create();
  const pages: Reading[] = [];
  const text: string[] = [];
  let worker: Worker | undefined, url: string | undefined;
  try {
    if (!previous) {
      report("Loading " + languages[lang] + "…");
      url = URL.createObjectURL(
        new Blob([core, "\n", adapter], { type: "text/javascript" }),
      );
      worker = new Worker(url);
      const models = Object.fromEntries(
        lang.split("+").map((id) => [id, __MODELS__[id]]),
      );
      await request(worker, { models, lang }, signal);
    }
    for (const [n, i] of indices.entries()) {
      signal.throwIfAborted();
      report(
        (previous ? "Preparing" : "Reading") +
          " page " +
          (n + 1) +
          " of " +
          indices.length,
      );
      const frame =
        doc || !previous
          ? await render(input.view!, i + 1, 0, 0, dpi, signal)
          : undefined;
      try {
        let page = previous?.[n];
        if (!page) {
          const { canvas } = frame!;
          const response = await request(
            worker!,
            { image: await encode(canvas, "image/png"), quality, dpi },
            signal,
          );
          page = parsePage(response, i + 1, canvas.width, canvas.height);
        }
        pages.push(page);
        const result = corrected(page);
        text.push(result.text.trim());
        if (doc && frame) {
          const { canvas, w, h } = frame;
          const output = doc.addPage([w, h]);
          const img = await doc.embedJpg(
            await encode(canvas, "image/jpeg", 0.94),
          );
          output.drawImage(img, { width: w, height: h });
          addOcrLayer(output, result.tsv, canvas.width, canvas.height);
        }
      } finally {
        if (frame) frame.canvas.width = 0;
      }
    }
    if (!text.some(Boolean))
      throw Error(
        "No words found. Try a clearer scan or a different language.",
      );
    signal.throwIfAborted();
    if (!previous) remember(pages);
    if (!doc)
      return {
        name: input.file.name.slice(0, -4) + "-ocr.txt",
        blob: new Blob([text.join("\n\n")], {
          type: "text/plain;charset=utf-8",
        }),
      };
    report("Building searchable PDF…");
    const bytes = await doc.save();
    signal.throwIfAborted();
    return {
      ...pdfResult(input, "searchable", bytes),
      notice: "Check names, amounts and dates before sharing.",
    };
  } finally {
    worker?.terminate();
    if (url) URL.revokeObjectURL(url);
  }
}
