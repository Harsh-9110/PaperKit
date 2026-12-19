import { Ream, type FontBytesByVariant } from "reamkit";
import { PDFDocument } from "pdf-lib";
import PptxGenJS from "pptxgenjs";
import { type Input, type Result, groups, render } from "./pdf";
import { type ImportId, importTypes } from "./catalog";
import { article, workbook, textDoc } from "./openXml";
import { pdfResult } from "./raster";
import { archive } from "./preservation";

declare const __ARIMO__: string[];
let localFonts: FontBytesByVariant | undefined;
function fonts() {
  if (!localFonts) {
    const [regular, bold, italic, boldItalic] = __ARIMO__.map((s) =>
      Uint8Array.from(atob(s), (c) => c.charCodeAt(0)),
    );
    localFonts = { regular, bold, italic, boldItalic };
  }
  return localFonts;
}
export async function toPdf(input: Input, id: ImportId) {
  const source = new Uint8Array(await input.file.arrayBuffer());
  const html =
    id === "htmlIn" ? await article(new TextDecoder().decode(source)) : null;
  const file = Ream.parse(html?.data ?? source);
  if (!html && !importTypes[id].split(",").includes("." + file.format))
    throw Error("The file contents do not match the selected document format.");
  const { bytes, losses } = await file.convertWithReport("pdf", {
    fonts: fonts(),
    fileName: input.file.name,
  });
  const issues = Array.from(
    new Set(
      losses.filter((l) => l.severity !== "substituted").map((l) => l.detail),
    ),
  ).slice(0, 6);
  if (html?.omitted)
    issues.push("External or unsupported images omitted: " + html.omitted);
  return { result: pdfResult(input, "converted", bytes), issues };
}
export const formats = {
  wordOut: [
    "DOCX",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ],
  excelOut: [
    "XLSX",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ],
  slidesOut: [
    "PPTX",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ],
  markdown: ["MD", "text/markdown;charset=utf-8"],
  archive: ["PDF/A-2b", "application/pdf"],
} as const;
export type Target = keyof typeof formats;
type Fragment = {
  x: number;
  y: number;
  size: number;
  width: number;
  text: string;
  bold: boolean;
};
type PageLayout = { w: number; h: number; lines: Fragment[][] };
async function extract(input: Input, num: number): Promise<PageLayout> {
  const p = await input.view!.getPage(num);
  const view = p.getViewport({ scale: 1 }),
    content = await p.getTextContent();
  const parts: Fragment[] = [];
  for (const item of content.items) {
    if (!("str" in item) || !item.str.trim()) continue;
    const [x, y] = view.convertToViewportPoint(
      item.transform[4],
      item.transform[5],
    );
    const size = Math.abs(item.height) || 11;
    parts.push({
      x,
      y,
      text: item.str.trim(),
      width: item.width,
      size,
      bold: /bold/i.test(content.styles[item.fontName]?.fontFamily || ""),
    });
  }
  const lines: Fragment[][] = [];
  for (const f of parts.sort((a, b) => a.y - b.y || a.x - b.x)) {
    const row = lines.at(-1);
    if (
      row &&
      Math.abs(f.y - row[0].y) <
        Math.max(2, Math.min(f.size, row[0].size) * 0.32)
    )
      row.push(f);
    else lines.push([f]);
  }
  for (const line of lines) line.sort((a, b) => a.x - b.x);
  return { w: view.width, h: view.height, lines };
}
function table(layout: PageLayout, split: boolean) {
  const rows = layout.lines.map((line) => {
    if (!split)
      return [{ ...line[0], text: line.map((t) => t.text).join(" ") }];
    const merged: Fragment[] = [];
    for (const f of line) {
      const prev = merged.at(-1);
      const gap = prev ? f.x - prev.x - prev.width : Infinity;
      if (prev && gap < Math.max(9, f.size * 1.3)) {
        prev.text += (gap > 1.2 ? " " : "") + f.text;
        prev.width = Math.max(prev.width, f.x + f.width - prev.x);
      } else merged.push({ ...f });
    }
    return merged;
  });
  // Use the densest row as column anchors. Numeric cells often have right-aligned values.
  const anchors = rows.reduce(
    (a, b) => (a.length >= b.length ? a : b),
    [] as Fragment[],
  );
  return rows.map((row) => {
    const cells: string[] = [];
    let last = -1;
    for (const part of row) {
      const distance = (a: Fragment) =>
        Math.min(
          Math.abs(a.x - part.x),
          Math.abs(a.x + a.width - part.x - part.width),
        );
      let column = last + 1;
      for (let i = column + 1; i < anchors.length; i++)
        if (distance(anchors[i]) < distance(anchors[column])) column = i;
      cells[column] = part.text;
      last = column;
    }
    return cells;
  });
}
async function presentation(
  input: Input,
  pages: number[],
  editable: boolean,
  progress: (s: string) => void,
) {
  const deck = new PptxGenJS();
  deck.author = "Paperkit";
  deck.title = "Converted pages";
  const first = (await input.view!.getPage(pages[0])).getViewport({ scale: 1 });
  const factor = Math.min(1 / 72, 55 / Math.max(first.width, first.height));
  const W = first.width * factor,
    H = first.height * factor;
  deck.defineLayout({ name: "SOURCE", width: W, height: H });
  deck.layout = "SOURCE";
  let boxes = 0;
  for (const [i, n] of pages.entries()) {
    progress("Creating slide " + (i + 1) + " of " + pages.length);
    const slide = deck.addSlide();
    if (editable) {
      const { w, h, lines } = await extract(input, n);
      const k = Math.min(W / w, H / h);
      for (const line of lines)
        for (const t of line) {
          const size = t.size * k;
          slide.addText(t.text, {
            x: (W - k * w) / 2 + t.x * k,
            y: (H - k * h) / 2 + (t.y - t.size) * k,
            w: Math.max(0.12, t.width * k * 1.09),
            h: size * 1.3,
            fontSize: size * 72,
            fontFace: "Arial",
            margin: 0,
            wrap: false,
            bold: t.bold,
            valign: "middle",
            color: "222433",
          });
          boxes++;
        }
    } else {
      const { canvas, w, h } = await render(input.view!, n, 0, 0, 150);
      const k = Math.min(W / w, H / h);
      slide.addImage({
        data: canvas.toDataURL("image/png"),
        x: (W - k * w) / 2,
        y: (H - k * h) / 2,
        w: w * k,
        h: h * k,
      });
      canvas.width = 0;
    }
  }
  if (editable && !boxes)
    throw Error("No selectable text. Choose page images or run OCR PDF first.");
  return (await deck.write({
    outputType: "uint8array",
    compression: true,
  })) as Uint8Array;
}
async function subset(input: Input, pages: number[]) {
  const bytes = await input.file.arrayBuffer();
  if (pages.length === input.count && pages.every((v, i) => i + 1 === v))
    return new Uint8Array(bytes);
  const src = await PDFDocument.load(bytes),
    dest = await PDFDocument.create();
  for (const p of await dest.copyPages(
    src,
    pages.map((n) => n - 1),
  ))
    dest.addPage(p);
  return await dest.save();
}
export async function convert(
  input: Input,
  target: Target,
  range: string,
  option: string,
  progress: (s: string) => void,
): Promise<Result> {
  const pages = range.trim()
    ? Array.from(new Set(groups(range, input.count).flat()), (n) => n + 1)
    : Array.from({ length: input.count }, (_, i) => i + 1);
  if (target === "archive")
    return archive(input, pages, Number(option), progress);
  const [ext, type] = formats[target];
  const name = input.file.name.slice(0, -4) + "." + ext.toLowerCase();
  let bytes: Uint8Array, notice: string | undefined;
  if (target === "slidesOut")
    bytes = await presentation(input, pages, option === "editable", progress);
  else if (target === "excelOut" || option === "lines") {
    const sheets = [];
    for (const [i, n] of pages.entries()) {
      progress("Reading page " + (i + 1) + " of " + pages.length);
      sheets.push({
        title: "Page " + n,
        rows: table(await extract(input, n), option === "columns"),
      });
    }
    if (!sheets.some((s) => s.rows.length))
      throw Error("No selectable text. Run OCR PDF first.");
    bytes =
      target === "excelOut"
        ? workbook(sheets)
        : textDoc(sheets.map((s) => s.rows.map((r) => r.join(" "))));
  } else {
    const doc = Ream.parse(await subset(input, pages));
    const result = await doc.convertWithReport(
      target === "markdown" ? "md" : "docx",
      {
        fonts: fonts(),
        pageBreaks: "rule",
        images: option === "embed" ? "dataUri" : "drop",
      },
    );
    bytes = result.bytes;
    if (
      target === "markdown" &&
      !new TextDecoder().decode(bytes).replace(/[\s-]/g, "")
    )
      throw Error("No readable content. Run OCR PDF first or include images.");
    if (result.losses.some((l) => l.severity === "dropped"))
      notice =
        "Some elements could not be converted. Check the exported document.";
  }
  return { name, blob: new Blob([new Uint8Array(bytes)], { type }), notice };
}
