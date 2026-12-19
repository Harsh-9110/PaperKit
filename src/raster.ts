import { PDFDocument } from "pdf-lib";
import { render, encode, type Input, type Result } from "./pdf";
export type Region = {
  page: number;
  x: number;
  y: number;
  w: number;
  h: number;
};
export function pdfResult(
  input: Input,
  suffix: string,
  bytes: Uint8Array,
): Result {
  return {
    name: input.file.name.replace(/\.[^.]+$/, "") + "-" + suffix + ".pdf",
    blob: new Blob([new Uint8Array(bytes)], { type: "application/pdf" }),
  };
}
// Nothing from the source object graph is copied. Even unmarked pages are re-rendered.
export async function imageCopy(
  input: Input,
  regions: Region[],
  report: (s: string) => void,
  suffix = "redacted",
) {
  if (suffix === "redacted" && !regions.length)
    throw Error("Mark at least one area first.");
  const doc = await PDFDocument.create();
  for (let i = 1; i <= input.count; i++) {
    report("Rebuilding page " + i + " of " + input.count);
    const { canvas, w, h } = await render(input.view!, i, 0, 0, 180);
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#000";
    for (const r of regions.filter((m) => m.page === i)) {
      const x = Math.floor(r.x * canvas.width) - 2,
        y = Math.floor(r.y * canvas.height) - 2;
      const right = Math.ceil((r.x + r.w) * canvas.width) + 2,
        bottom = Math.ceil((r.y + r.h) * canvas.height) + 2;
      ctx.fillRect(x, y, right - x, bottom - y);
    }
    const image = await doc.embedPng(await encode(canvas, "image/png"));
    doc.addPage([w, h]).drawImage(image, { width: w, height: h });
    canvas.width = 0;
  }
  return pdfResult(input, suffix, await doc.save());
}
