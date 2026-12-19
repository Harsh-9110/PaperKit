import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";
import {
  getDocument,
  GlobalWorkerOptions,
  type PDFDocumentProxy,
} from "pdfjs-dist";
import worker from "pdfjs-dist/build/pdf.worker.min.mjs?raw";
import { zipSync } from "fflate";
import type { Id } from "./catalog";

GlobalWorkerOptions.workerSrc = URL.createObjectURL(
  new Blob([worker], { type: "text/javascript" }),
);
export type Input = {
  file: File;
  count: number;
  view?: PDFDocumentProxy;
  url?: string;
};
export type Placement = { x: number; y: number; page: number };
export const initial = {
  range: "",
  split: "each",
  compression: "safe",
  angle: 90,
  dpi: 144,
  margin: 5,
  order: [] as { page: number; angle: number }[],
  message: "",
  opacity: 28,
  position: "Bottom center",
  size: 20,
  ink: "#22223a",
  signature: "",
  width: 30,
  at: { page: 1, x: 0.5, y: 0.5 },
  paper: "Original",
};
export type Settings = typeof initial;
export type Result = { name: string; blob: Blob; notice?: string };
export function dispose(a: Input) {
  if (a.url) URL.revokeObjectURL(a.url);
  void a.view?.destroy();
}
export async function open(file: File, image: boolean): Promise<Input> {
  if (!file.size) throw Error("This file is empty.");
  if (image) {
    const bitmap = await createImageBitmap(file).catch(() => {
      throw Error("Choose a valid JPG or PNG image.");
    });
    bitmap.close();
    return { file, count: 1, url: URL.createObjectURL(file) };
  }
  const job = getDocument({
    data: await file.arrayBuffer(),
    useSystemFonts: true,
    useWasm: false,
    verbosity: 0,
  });
  try {
    const view = await job.promise;
    return { view, count: view.numPages, file };
  } catch (e) {
    await job.destroy();
    throw Error(
      e instanceof Error && e.name === "PasswordException"
        ? "Password-protected files are not supported yet."
        : "Could not read this PDF. Try a different file.",
    );
  }
}
export function groups(input: string, n: number) {
  if (!input.trim())
    throw Error("Enter page numbers or ranges, for example 1, 3-5.");
  return input.split(",").map((chunk) => {
    const match = chunk.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    const a = Number(match?.[1]),
      b = Number(match?.[2] ?? a);
    if (!a || b < a || b > n)
      throw Error("Use ascending page ranges between 1 and " + n + ".");
    return Array.from({ length: b - a + 1 }, (_, i) => a + i - 1);
  });
}
export async function render(
  view: PDFDocumentProxy,
  num: number,
  width: number,
  rotation = 0,
  dpi = 0,
) {
  const page = await view.getPage(num);
  const base = page.getViewport({
    scale: 1,
    rotation: (page.rotate + rotation) % 360,
  });
  const scale = dpi ? dpi / 72 : width / base.width;
  if (
    base.width * base.height * scale ** 2 > 32000000 ||
    Math.max(base.height, base.width) * scale > 16000
  )
    throw Error("Page too large to render. Choose a lower resolution.");
  const viewport = page.getViewport({ scale, rotation: base.rotation });
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  await page.render({ canvas, viewport, background: "white" }).promise;
  return { canvas, w: base.width, h: base.height };
}
async function encode(canvas: HTMLCanvasElement, type: string, quality = 0.92) {
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, type, quality),
  );
  if (!blob) throw Error("Image export failed. Try a smaller resolution.");
  return new Uint8Array(await blob.arrayBuffer());
}
const fileResult = (
  name: string,
  data: Uint8Array,
  type = "application/pdf",
): Result => ({ name, blob: new Blob([new Uint8Array(data)], { type }) });
async function load(a: Input) {
  try {
    return await PDFDocument.load(await a.file.arrayBuffer(), {
      updateMetadata: false,
    });
  } catch {
    throw Error(
      "This PDF cannot be edited. Check for encryption or file damage.",
    );
  }
}
async function copy(
  src: PDFDocument,
  indices: number[],
  dest = PDFDocument.create(),
) {
  const out = await dest;
  const pages = await out.copyPages(src, indices);
  for (const p of pages) out.addPage(p);
  return out;
}
function markColor(s: string) {
  return rgb(
    ...([1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255) as [
      number,
      number,
      number,
    ]),
  );
}

export async function processFiles(
  id: Id,
  files: Input[],
  s: Settings,
  report: (msg: string) => void,
): Promise<Result> {
  const first = files[0],
    n = first.count;
  const stem = first.file.name.replace(/\.[^.]+$/, "").slice(0, 120);
  const name = stem + "-" + id;
  const indices = Array.from({ length: n }, (_, i) => i);
  const progress = async (i: number, total = n) => {
    report("Processing " + i + " of " + total);
    await new Promise((r) => setTimeout(r, 0));
  };
  const save = async (doc: PDFDocument) =>
    fileResult(name + ".pdf", await doc.save());
  if (id === "merge") {
    if (files.length < 2) throw Error("Add at least two PDFs to merge.");
    const out = await PDFDocument.create();
    for (const [i, f] of files.entries()) {
      await progress(i + 1, files.length);
      const source = await load(f);
      await copy(source, source.getPageIndices(), Promise.resolve(out));
    }
    return save(out);
  }
  if (id === "images") {
    const out = await PDFDocument.create();
    for (const [i, f] of files.entries()) {
      await progress(i + 1, files.length);
      const image = await createImageBitmap(f.file);
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      canvas.getContext("2d")!.drawImage(image, 0, 0);
      image.close();
      const pic = /png$/i.test(f.file.name)
        ? await out.embedPng(await encode(canvas, "image/png"))
        : await out.embedJpg(await encode(canvas, "image/jpeg", 0.97));
      const [w, h] =
        s.paper === "Original"
          ? [pic.width * 0.75, pic.height * 0.75]
          : s.paper === "A4"
            ? [595.28, 841.89]
            : [612, 792];
      const { width, height } = pic.scaleToFit(w, h);
      out
        .addPage([w, h])
        .drawImage(pic, {
          x: (w - width) / 2,
          y: (h - height) / 2,
          width,
          height,
        });
    }
    return save(out);
  }
  if (id === "text") {
    const lines: string[] = [];
    for (let i = 1; i <= n; i++) {
      await progress(i);
      const items = (await (await first.view!.getPage(i)).getTextContent())
        .items;
      lines.push(
        items
          .map((item) =>
            "str" in item ? item.str + (item.hasEOL ? "\n" : " ") : "",
          )
          .join("")
          .trim(),
      );
    }
    if (!lines.join("").trim())
      throw Error("No selectable text found. A scanned document needs OCR.");
    return {
      name: name + ".txt",
      blob: new Blob([lines.join("\n\n")], {
        type: "text/plain;charset=utf-8",
      }),
    };
  }
  if (
    id === "jpg" ||
    id === "png" ||
    (id === "compress" && s.compression !== "safe")
  ) {
    const out = await PDFDocument.create();
    const entries: Record<string, Uint8Array> = {};
    const pages =
      id !== "compress" && s.range.trim()
        ? Array.from(new Set(groups(s.range, n).flat()))
        : indices;
    for (const [j, i] of pages.entries()) {
      await progress(j + 1, pages.length);
      const { canvas, w, h } = await render(
        first.view!,
        i + 1,
        0,
        0,
        id === "compress" ? (s.compression === "small" ? 85 : 135) : s.dpi,
      );
      const type = id === "png" ? "image/png" : "image/jpeg";
      const data = await encode(
        canvas,
        type,
        id === "compress" ? (s.compression === "small" ? 0.55 : 0.78) : 0.93,
      );
      if (id === "compress") {
        const image = await out.embedJpg(data);
        out.addPage([w, h]).drawImage(image, { width: w, height: h });
      } else {
        const file = "page-" + String(i + 1).padStart(3, "0") + "." + id;
        if (pages.length === 1)
          return fileResult(stem + "-" + file, data, type);
        entries[file] = data;
      }
      canvas.width = 0;
    }
    if (id !== "compress")
      return fileResult(
        name + ".zip",
        zipSync(entries, { level: 0 }),
        "application/zip",
      );
    return smaller(await save(out), first.file);
  }
  const src = await load(first);
  if (id === "compress") return smaller(await save(src), first.file);
  if (id === "split") {
    const ranges =
      s.split === "each" ? indices.map((i) => [i]) : groups(s.range, n);
    const entries: Record<string, Uint8Array> = {};
    for (const [i, range] of ranges.entries()) {
      await progress(i + 1, ranges.length);
      const data = await (await copy(src, range)).save();
      if (ranges.length === 1) return fileResult(name + ".pdf", data);
      entries["part-" + String(i + 1).padStart(3, "0") + ".pdf"] = data;
    }
    return fileResult(
      name + ".zip",
      zipSync(entries, { level: 0 }),
      "application/zip",
    );
  }
  if (id === "arrange") {
    if (!s.order.length) throw Error("Keep at least one page.");
    const out = await copy(
      src,
      s.order.map((o) => o.page - 1),
    );
    out
      .getPages()
      .forEach((p, i) =>
        p.setRotation(
          degrees((p.getRotation().angle + s.order[i].angle) % 360),
        ),
      );
    return save(out);
  }
  const chosen = new Set(
    s.range.trim() || id === "remove" || id === "extract"
      ? groups(s.range, n).flat()
      : indices,
  );
  if (id === "remove" || id === "extract") {
    const keep =
      id === "remove" ? indices.filter((i) => !chosen.has(i)) : [...chosen];
    if (!keep.length) throw Error("Keep at least one page.");
    return save(await copy(src, keep));
  }
  const font = await src.embedFont(StandardFonts.Helvetica);
  if ((id === "edit" || id === "watermark") && !s.message.trim())
    throw Error("Enter the text to add.");
  if (id === "sign" && !s.signature) throw Error("Draw a signature first.");
  const sig = id === "sign" ? await src.embedPng(s.signature) : null;
  for (const i of chosen) {
    const page = src.getPage(i);
    const { x, y, width: w, height: h } = page.getCropBox();
    const r = ((page.getRotation().angle % 360) + 360) % 360;
    const W = r % 180 ? h : w,
      H = r % 180 ? w : h;
    // Convert visual coordinates (bottom left) back to the PDF coordinate system.
    function point(u: number, v: number) {
      if (r === 90) return { x: x + w - v, y: y + u };
      if (r === 180) return { x: x + w - u, y: y + h - v };
      if (r === 270) return { x: x + v, y: y + h - u };
      return { x: x + u, y: y + v };
    }
    if (id === "rotate") {
      page.setRotation(degrees((r + s.angle) % 360));
      continue;
    }
    if (id === "crop") {
      const d = s.margin / 100;
      page.setCropBox(x + w * d, y + h * d, w * (1 - 2 * d), h * (1 - 2 * d));
      continue;
    }
    if ((id === "edit" || id === "sign") && s.at.page !== i + 1) continue;
    if (sig) {
      const width = Math.min((W * s.width) / 100, (H * sig.width) / sig.height),
        height = (width * sig.height) / sig.width;
      const px = Math.max(0, Math.min(W - width, W * s.at.x - width / 2)),
        py = Math.max(0, Math.min(H - height, H * (1 - s.at.y) - height / 2));
      page.drawImage(sig, {
        ...point(px, py),
        width,
        height,
        rotate: degrees(r),
      });
      continue;
    }
    const label = id === "number" ? String(i + 1) : s.message;
    let units: number;
    try {
      units = font.widthOfTextAtSize(label, 1);
    } catch {
      throw Error(
        "Use Western Latin characters for added text in this version.",
      );
    }
    const size = Math.min(
      id === "number" ? 12 : id === "watermark" ? 65 : s.size,
      (W * 0.94) / units,
      H * 0.75,
    );
    const len = size * units;
    let u = W / 2 - len / 2,
      v = H / 2 - size * 0.35;
    if (id === "number") {
      v = s.position.startsWith("Top") ? H - 30 : 22;
      if (s.position.endsWith("right")) u = W - len - 24;
    } else if (id === "edit") {
      u = Math.min(W - len, Math.max(0, W * s.at.x - len / 2));
      v = Math.min(
        H - size,
        Math.max(size * 0.22, H * (1 - s.at.y) - size * 0.35),
      );
    }
    page.drawText(label, {
      ...point(u, v),
      font,
      size,
      color: markColor(s.ink),
      opacity: id === "watermark" ? s.opacity / 100 : 1,
      rotate: degrees(r),
    });
  }
  return save(src);
}
function smaller(result: Result, file: File) {
  if (result.blob.size >= file.size)
    throw Error(
      "No size reduction with this setting. Try a stronger setting or keep the original.",
    );
  return {
    ...result,
    notice:
      (100 - (result.blob.size / file.size) * 100).toFixed(1) + "% smaller",
  };
}
