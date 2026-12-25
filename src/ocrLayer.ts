import {
  beginText,
  endText,
  PDFHexString,
  PDFName,
  type PDFPage,
  pushGraphicsState,
  popGraphicsState,
  setFontAndSize,
  setTextMatrix,
  setTextRenderingMode,
  showText,
  TextRenderingMode,
} from "pdf-lib";

// The scan supplies the visible glyphs. Encode the invisible text in logical
// Unicode order, including combining marks. Shaping Devanagari for display
// here would reorder vowels and could break search or copy/paste.
function addSearchFont(page: PDFPage, chars: string[]) {
  const ctx = page.doc.context;
  const blank = ctx.register(ctx.flateStream("500 0 d0"));
  const names = chars.map((_, i) => "ocr" + i);
  const mappings = chars.map((char, i) => {
    const code = (i + 1).toString(16).padStart(2, "0");
    const utf16 = PDFHexString.fromText(char).asString().slice(4);
    return "<" + code + "> <" + utf16 + ">";
  });
  const map = [
    "/CIDInit /ProcSet findresource begin",
    "12 dict begin begincmap",
    "/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def",
    "/CMapName /PaperkitOCR def /CMapType 2 def",
    "1 begincodespacerange <00> <FF> endcodespacerange",
  ];
  for (let i = 0; i < mappings.length; i += 100) {
    const chunk = mappings.slice(i, i + 100);
    map.push(chunk.length + " beginbfchar", ...chunk, "endbfchar");
  }
  map.push("endcmap CMapName currentdict /CMap defineresource pop end end");
  const font = ctx.obj({
    Type: "Font",
    Subtype: "Type3",
    FontBBox: [0, 0, 500, 1000],
    FontMatrix: [0.001, 0, 0, 0.001, 0, 0],
    CharProcs: Object.fromEntries(names.map((name) => [name, blank])),
    Encoding: { Type: "Encoding", Differences: [1, ...names] },
    FirstChar: 1,
    LastChar: chars.length,
    Widths: chars.map(() => 500),
    Resources: {},
    ToUnicode: ctx.register(ctx.flateStream(map.join("\n"))),
  });
  return page.node.newFontDictionary("OCR", ctx.register(font));
}

export function addOcrLayer(
  page: PDFPage,
  tsv: string,
  width: number,
  height: number,
) {
  const words = tsv.split("\n").flatMap((row) => {
    const fields = row.split("\t");
    if (fields[0] !== "5" || fields.length < 12) return [];
    const [x, y, w, h] = fields.slice(6, 10).map(Number);
    const letters = Array.from(fields[11].trim());
    return letters.length && w > 0 && h > 0 ? [{ x, y, w, h, letters }] : [];
  });
  if (!words.length) return;
  const codes = new Map<string, number>();
  for (const { letters } of words)
    for (const c of letters) if (!codes.has(c)) codes.set(c, codes.size);
  const chars = [...codes.keys()],
    fonts: PDFName[] = [];
  // A simple PDF font only supports one byte per character code.
  for (let i = 0; i < chars.length; i += 255)
    fonts.push(addSearchFont(page, chars.slice(i, i + 255)));
  const sx = page.getWidth() / width,
    sy = page.getHeight() / height;
  page.pushOperators(
    pushGraphicsState(),
    beginText(),
    setTextRenderingMode(TextRenderingMode.Invisible),
  );
  let current: PDFName | undefined;
  for (const { x, y, w, h, letters } of words) {
    page.pushOperators(
      setTextMatrix(
        (2 * w * sx) / letters.length,
        0,
        0,
        h * sy,
        x * sx,
        page.getHeight() - (y + h) * sy,
      ),
    );
    let hex = "";
    for (const letter of letters) {
      const code = codes.get(letter)!;
      const font = fonts[Math.floor(code / 255)];
      if (font !== current) {
        if (hex) page.pushOperators(showText(PDFHexString.of(hex)));
        hex = "";
        page.pushOperators(setFontAndSize(font, 1));
        current = font;
      }
      hex += (1 + (code % 255)).toString(16).padStart(2, "0");
    }
    page.pushOperators(showText(PDFHexString.of(hex)));
  }
  page.pushOperators(endText(), popGraphicsState());
}
