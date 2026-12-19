import { zipSync, strToU8 } from "fflate";
import { parse, type DefaultTreeAdapterMap } from "parse5";

const prolog = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const relationship =
  "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const main = "http://schemas.openxmlformats.org/";
export function esc(value: string) {
  return value
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
const xml = (body: string) => strToU8(prolog + body);
function rels(list: string[][]) {
  return xml(
    '<Relationships xmlns="' +
      main +
      'package/2006/relationships">' +
      list
        .map(
          ([kind, target], i) =>
            '<Relationship Id="rId' +
            (i + 1) +
            '" Type="' +
            relationship +
            "/" +
            kind +
            '" Target="' +
            target +
            '"/>',
        )
        .join("") +
      "</Relationships>",
  );
}
function types(parts: string[][]) {
  return xml(
    '<Types xmlns="' +
      main +
      'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpg" ContentType="image/jpeg"/>' +
      parts
        .map(
          ([file, type]) =>
            '<Override PartName="/' +
            file +
            '" ContentType="application/vnd.openxmlformats-officedocument.' +
            type +
            '+xml"/>',
        )
        .join("") +
      "</Types>",
  );
}
function letter(col: number): string {
  return (
    (col > 25 ? letter(Math.floor(col / 26) - 1) : "") +
    String.fromCharCode(65 + (col % 26))
  );
}
// Only numeric values and inline strings are emitted. Extracted text never becomes a formula.
export function workbook(sheets: { title: string; rows: string[][] }[]) {
  const files: Record<string, Uint8Array> = {};
  const ns = main + "spreadsheetml/2006/main";
  const names = sheets.map((_, i) => "worksheets/sheet" + (i + 1) + ".xml");
  files["_rels/.rels"] = rels([["officeDocument", "xl/workbook.xml"]]);
  files["[Content_Types].xml"] = types([
    ["xl/workbook.xml", "spreadsheetml.sheet.main"],
    ...names.map((n) => ["xl/" + n, "spreadsheetml.worksheet"]),
  ]);
  files["xl/_rels/workbook.xml.rels"] = rels(
    names.map((n) => ["worksheet", n]),
  );
  files["xl/workbook.xml"] = xml(
    '<workbook xmlns="' +
      ns +
      '" xmlns:r="' +
      relationship +
      '"><sheets>' +
      sheets
        .map(
          ({ title }, i) =>
            '<sheet name="' +
            esc(title) +
            '" sheetId="' +
            (i + 1) +
            '" r:id="rId' +
            (i + 1) +
            '"/>',
        )
        .join("") +
      "</sheets></workbook>",
  );
  sheets.forEach(({ rows }, i) => {
    const widths: number[] = [];
    const content = rows
      .map((row, j) => {
        const cells = row
          .map((value, k) => {
            if (!value) return "";
            widths[k] = Math.max(
              widths[k] || 12,
              Math.min(70, value.length + 3),
            );
            const ref = letter(k) + (j + 1);
            const num =
              /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(value) &&
              value.replace(/\D/g, "").length <= 15;
            return num
              ? '<c r="' + ref + '"><v>' + value + "</v></c>"
              : '<c r="' +
                  ref +
                  '" t="inlineStr"><is><t xml:space="preserve">' +
                  esc(value.slice(0, 32767)) +
                  "</t></is></c>";
          })
          .join("");
        return '<row r="' + (j + 1) + '">' + cells + "</row>";
      })
      .join("");
    const cols = widths
      .map(
        (width, k) =>
          '<col min="' +
          (k + 1) +
          '" max="' +
          (k + 1) +
          '" width="' +
          width +
          '" customWidth="1"/>',
      )
      .join("");
    files["xl/" + names[i]] = xml(
      '<worksheet xmlns="' +
        ns +
        '">' +
        (cols ? "<cols>" + cols + "</cols>" : "") +
        "<sheetData>" +
        content +
        "</sheetData></worksheet>",
    );
  });
  return zipSync(files);
}

type Node = DefaultTreeAdapterMap["node"];
type Face = {
  bold?: boolean;
  italic?: boolean;
  color?: string;
  size?: number;
  align?: string;
};
const tag = (node: Node) => ("tagName" in node ? node.tagName : "");
const attr = (node: Node, k: string) =>
  "attrs" in node ? node.attrs.find((a) => a.name === k)?.value || "" : "";
const children = (node: Node) => ("childNodes" in node ? node.childNodes : []);
function ignored(n: Node) {
  return (
    [
      "head",
      "script",
      "style",
      "noscript",
      "template",
      "iframe",
      "form",
      "object",
      "embed",
      "svg",
      "video",
      "audio",
      "canvas",
    ].includes(tag(n)) ||
    ("attrs" in n && n.attrs.some((a) => a.name === "hidden"))
  );
}
function descendants(node: Node, kind: string): Node[] {
  return children(node)
    .filter((c) => !ignored(c))
    .flatMap((child): Node[] =>
      tag(child) === kind ? [child] : descendants(child, kind),
    );
}
function run(text: string, f: Face) {
  return (
    "<w:r><w:rPr>" +
    (f.bold ? "<w:b/>" : "") +
    (f.italic ? "<w:i/>" : "") +
    '<w:color w:val="' +
    (f.color || "202435") +
    '"/><w:sz w:val="' +
    (f.size || 23) +
    '"/></w:rPr><w:t xml:space="preserve">' +
    esc(text) +
    "</w:t></w:r>"
  );
}
function para(runs: string, align = "left") {
  return (
    '<w:p><w:pPr><w:jc w:val="' +
    align +
    '"/><w:spacing w:after="160" w:line="285" w:lineRule="auto"/></w:pPr>' +
    runs +
    "</w:p>"
  );
}
function wordPackage(
  body: string,
  files: Record<string, Uint8Array>,
  assets: string[][],
) {
  files["[Content_Types].xml"] = types([
    ["word/document.xml", "wordprocessingml.document.main"],
  ]);
  files["_rels/.rels"] = rels([["officeDocument", "word/document.xml"]]);
  files["word/_rels/document.xml.rels"] = rels(assets);
  files["word/document.xml"] = xml(
    '<w:document xmlns:w="' +
      main +
      'wordprocessingml/2006/main" xmlns:r="' +
      relationship +
      '" xmlns:wp="' +
      main +
      'drawingml/2006/wordprocessingDrawing" xmlns:a="' +
      main +
      'drawingml/2006/main" xmlns:pic="' +
      main +
      'drawingml/2006/picture"><w:body>' +
      body +
      '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1080" w:right="1080" w:bottom="1080" w:left="1080" w:header="500" w:footer="500" w:gutter="0"/></w:sectPr></w:body></w:document>',
  );
  return zipSync(files);
}
export function readingDoc(
  title: string,
  label: string,
  rows: { page: number; text: string }[],
  missing: number[],
) {
  const marker = { color: "5A3ECC", bold: true, size: 21 };
  let body =
    para(run("PAPERKIT     /     " + label, marker)) +
    para(run(title, { bold: true, size: 42 }));
  let current = 0;
  for (const row of rows) {
    if (current !== row.page) {
      current = row.page;
      body += para(run("Page " + current, marker));
    }
    for (const line of row.text.split("\n"))
      body += para(run(line, { size: 24 }));
  }
  if (missing.length)
    body += para(
      run("No text on pages " + missing.join(", "), {
        italic: true,
        color: "626879",
      }),
    );
  return wordPackage(body, {}, []);
}
export function textDoc(pages: string[][]) {
  return wordPackage(
    pages
      .map((lines) => lines.map((s) => para(run(s, {}))).join(""))
      .join('<w:p><w:r><w:br w:type="page"/></w:r></w:p>'),
    {},
    [],
  );
}
// Parse as data. Never insert the source document or its markup into the application DOM.
export async function article(html: string) {
  const tree = parse(html);
  const assets: string[][] = [],
    files: Record<string, Uint8Array> = {};
  let body = "",
    runs = "",
    alignment = "left",
    omitted = 0;
  function flush() {
    if (runs) {
      body += para(runs, alignment);
      runs = "";
    }
  }
  async function image(n: Node) {
    const match = attr(n, "src").match(
      /^data:image\/(png|jpe?g);base64,([a-z0-9+/=\s]+)$/i,
    );
    if (match) {
      try {
        const data = Uint8Array.from(atob(match[2]), (c) => c.charCodeAt(0));
        const bmp = await createImageBitmap(new Blob([data]));
        const factor = Math.min(
          9525,
          6000000 / bmp.width,
          7700000 / bmp.height,
        );
        const w = Math.round(bmp.width * factor),
          h = Math.round(bmp.height * factor);
        bmp.close();
        const id = assets.length + 1,
          name =
            "media/photo" +
            id +
            (match[1].toLowerCase() === "png" ? ".png" : ".jpg");
        assets.push(["image", name]);
        files["word/" + name] = data;
        runs +=
          '<w:r><w:drawing><wp:inline><wp:extent cx="' +
          w +
          '" cy="' +
          h +
          '"/><wp:docPr id="' +
          id +
          '" name="Photo"/><a:graphic><a:graphicData uri="' +
          main +
          'drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="' +
          id +
          '" name="Photo"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rId' +
          id +
          '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' +
          w +
          '" cy="' +
          h +
          '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>';
        return;
      } catch {
        /* Keep the alternative text below. */
      }
    }
    omitted++;
    if (attr(n, "alt")) runs += run(attr(n, "alt"), { italic: true });
  }
  function plain(n: Node): string {
    if (ignored(n)) return "";
    return "value" in n ? n.value : children(n).map(plain).join("");
  }
  function table(n: Node) {
    const rows = descendants(n, "tr").map((r) =>
      children(r).filter((c) => ["th", "td"].includes(tag(c))),
    );
    const cols = Math.max(1, ...rows.map((r) => r.length)),
      width = Math.floor(9700 / cols);
    const edges = ["top", "bottom", "left", "right", "insideH", "insideV"]
      .map((d) => "<w:" + d + ' w:val="single" w:sz="5" w:color="D6D9E6"/>')
      .join("");
    body +=
      '<w:tbl><w:tblPr><w:tblW w:w="9700" w:type="dxa"/><w:tblBorders>' +
      edges +
      "</w:tblBorders></w:tblPr><w:tblGrid>" +
      ('<w:gridCol w:w="' + width + '"/>').repeat(cols) +
      "</w:tblGrid>" +
      rows
        .map(
          (r) =>
            "<w:tr>" +
            r
              .map(
                (c) =>
                  '<w:tc><w:tcPr><w:tcW w:w="' +
                  width +
                  '" w:type="dxa"/>' +
                  (tag(c) === "th" ? '<w:shd w:fill="EDEAFB"/>' : "") +
                  "</w:tcPr>" +
                  para(
                    run(plain(c).trim(), { bold: tag(c) === "th", size: 21 }),
                  ) +
                  "</w:tc>",
              )
              .join("") +
            "</w:tr>",
        )
        .join("") +
      "</w:tbl>";
  }
  async function visit(n: Node, parent: Face, depth: number, marker = "") {
    if (depth > 100)
      throw Error("This HTML file has too many nested elements.");
    const t = tag(n);
    if (ignored(n)) return;
    if ("value" in n) {
      const text = n.value.replace(/\s+/g, " ");
      if (text.trim() || runs) runs += run(text, parent);
      return;
    }
    if (t === "br") {
      runs += "<w:r><w:br/></w:r>";
      return;
    }
    if (t === "img") {
      await image(n);
      return;
    }
    if (t === "table") {
      flush();
      table(n);
      return;
    }
    const heading = /^h[1-6]$/.test(t);
    const block =
      heading ||
      [
        "p",
        "div",
        "section",
        "article",
        "header",
        "main",
        "footer",
        "blockquote",
        "li",
        "tr",
        "pre",
        "hr",
        "figure",
      ].includes(t);
    if (block) flush();
    const f = { ...parent },
      css = attr(n, "style");
    if (heading) {
      f.bold = true;
      f.size = [46, 35, 29, 26, 24, 23][Number(t[1]) - 1];
    }
    if (
      ["strong", "b"].includes(t) ||
      /font-weight:\s*(bold|[7-9]00)/i.test(css)
    )
      f.bold = true;
    if (["em", "i", "blockquote"].includes(t)) f.italic = true;
    const color = css.match(/(?:^|;)\s*color:\s*#([0-9a-f]{6})\b/i);
    if (color) f.color = color[1];
    f.align =
      css.match(/text-align:\s*(left|center|right)/i)?.[1].toLowerCase() ||
      parent.align;
    if (block) alignment = f.align || "left";
    if (t === "li") runs += run(marker + " ", f);
    let index = 0;
    for (const child of children(n))
      await visit(
        child,
        f,
        depth + 1,
        t === "ol" && tag(child) === "li" ? ++index + "." : "•",
      );
    if (block) {
      flush();
      alignment = parent.align || "left";
    }
  }
  await visit(tree, {}, 0);
  flush();
  if (!body) throw Error("No readable content in this HTML document.");
  return { data: wordPackage(body, files, assets), omitted };
}
