import {
  PDFDocument,
  PDFPage,
  PDFDict,
  PDFName,
  PDFTextField,
  PDFCheckBox,
  PDFDropdown,
  PDFOptionList,
  PDFRadioGroup,
  PDFSignature,
  StandardFonts,
  pushGraphicsState,
  popGraphicsState,
  concatTransformationMatrix,
  LineCapStyle,
} from "pdf-lib";
import { zipSync } from "fflate";
import {
  groups,
  load,
  markColor,
  initial,
  processFiles,
  type Input,
  type Result,
} from "./pdf";

export type Point = { x: number; y: number };
export type Box = Point & { w: number; h: number };
export type Kind =
  "text" | "box" | "oval" | "pen" | "highlight" | "image" | "line";
export type Mark = Box & {
  id: number;
  page: number;
  kind: Kind;
  ink: string;
  size: number;
  content: string;
  points: Point[];
};
export type Trim = { left: number; top: number; right: number; bottom: number };
export const baseTrim: Trim = { left: 5, top: 5, right: 5, bottom: 5 };
export type Value = string | boolean | string[];
export type Field = {
  name: string;
  kind: string;
  value: Value;
  readonly: boolean;
  choices?: string[];
  multi?: boolean;
  limit?: number;
};
export type Answers = Record<string, Value>;
function formFor(doc: PDFDocument) {
  const acro = doc.catalog.lookupMaybe(PDFName.of("AcroForm"), PDFDict);
  if (acro?.has(PDFName.of("XFA")))
    throw Error("Dynamic XFA forms are unsupported. Your file is unchanged.");
  const form = doc.getForm();
  if (
    form
      .getFields()
      .some(
        (f) =>
          f instanceof PDFSignature && f.acroField.dict.has(PDFName.of("V")),
      )
  )
    throw Error("This document contains a signed field. Use an unsigned copy.");
  return form;
}
export async function fieldsFor(input: Input) {
  const form = formFor(await load(input));
  const fields: Field[] = [];
  for (const f of form.getFields()) {
    const common = { name: f.getName(), readonly: f.isReadOnly() };
    if (f instanceof PDFTextField && !f.isPassword())
      fields.push({
        ...common,
        kind: f.isMultiline() ? "paragraph" : "text",
        value: f.getText() || "",
        limit: f.getMaxLength(),
      });
    if (f instanceof PDFCheckBox)
      fields.push({ ...common, kind: "check", value: f.isChecked() });
    if (f instanceof PDFRadioGroup)
      fields.push({
        ...common,
        kind: "radio",
        value: f.getSelected() || "",
        choices: f.getOptions(),
      });
    if (f instanceof PDFDropdown || f instanceof PDFOptionList)
      fields.push({
        ...common,
        kind: "choice",
        value: f.getSelected(),
        choices: f.getOptions(),
        multi: f.isMultiselect(),
      });
  }
  if (new Set(fields.map((f) => f.name)).size !== fields.length)
    throw Error(
      "This form has ambiguous duplicate field names. Use a repaired copy.",
    );
  return fields;
}
function applyForm(doc: PDFDocument, answers: Answers) {
  const form = formFor(doc);
  for (const [name, val] of Object.entries(answers)) {
    const field = form.getField(name);
    if (field.isReadOnly()) continue;
    if (field instanceof PDFTextField && typeof val === "string")
      field.setText(val);
    if (field instanceof PDFCheckBox && typeof val === "boolean")
      val ? field.check() : field.uncheck();
    if (field instanceof PDFRadioGroup && typeof val === "string")
      val ? field.select(val) : field.clear();
    if (
      (field instanceof PDFDropdown || field instanceof PDFOptionList) &&
      Array.isArray(val)
    )
      val.length ? field.select(val) : field.clear();
  }
  form.updateFieldAppearances();
  form.acroForm.dict.delete(PDFName.of("NeedAppearances"));
}
// Map the visible page to a bottom-left coordinate space independent of rotation.
function frame(page: PDFPage) {
  const { x, y, width: w, height: h } = page.getCropBox();
  const r = ((page.getRotation().angle % 360) + 360) % 360;
  const matrix: [number, number, number, number, number, number] =
    r === 90
      ? [0, 1, -1, 0, x + w, y]
      : r === 180
        ? [-1, 0, 0, -1, x + w, y + h]
        : r === 270
          ? [0, -1, 1, 0, x, y + h]
          : [1, 0, 0, 1, x, y];
  return { matrix, W: r % 180 ? h : w, H: r % 180 ? w : h };
}
function crop(page: PDFPage, t: Trim) {
  const {
    matrix: [a, b, c, d, e, f],
    W,
    H,
  } = frame(page);
  const u = (W * t.left) / 100,
    v = (H * t.bottom) / 100,
    du = (W * (100 - t.left - t.right)) / 100,
    dv = (H * (100 - t.top - t.bottom)) / 100;
  if (du <= 0 || dv <= 0) throw Error("Keep a visible portion of the page.");
  const dx = a * du + c * dv,
    dy = b * du + d * dv;
  page.setCropBox(
    a * u + c * v + e + Math.min(0, dx),
    b * u + d * v + f + Math.min(0, dy),
    Math.abs(dx),
    Math.abs(dy),
  );
}
async function annotate(doc: PDFDocument, marks: Mark[]) {
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const images = new Map<
    string,
    Awaited<ReturnType<PDFDocument["embedPng"]>>
  >();
  for (const m of marks) {
    const page = doc.getPage(m.page - 1);
    const { matrix, H } = frame(page);
    page.pushOperators(
      pushGraphicsState(),
      concatTransformationMatrix(...matrix),
    );
    const x = m.x,
      y = H - m.y - m.h,
      width = m.w,
      height = m.h,
      color = markColor(m.ink);
    const border = { borderColor: color, borderWidth: m.size };
    if (m.kind === "text") {
      if (m.w > frame(page).W || m.h > H)
        throw Error(
          "Text extends beyond page " +
            m.page +
            ". Insert line breaks or reduce the font size.",
        );
      if (!m.content.trim())
        throw Error("Enter text for every text object or remove empty ones.");
      page.drawText(m.content, {
        x,
        y: H - m.y - m.size,
        font,
        color,
        size: m.size,
        lineHeight: m.size * 1.2,
      });
    }
    if (m.kind === "image") {
      const image = images.get(m.content) ?? (await doc.embedPng(m.content));
      images.set(m.content, image);
      page.drawImage(image, { x, y, width, height });
    }
    if (m.kind === "box")
      page.drawRectangle({ x, y, width, height, ...border });
    if (m.kind === "oval")
      page.drawEllipse({
        x: x + width / 2,
        y: y + height / 2,
        xScale: width / 2,
        yScale: height / 2,
        ...border,
      });
    if (m.kind === "highlight")
      page.drawRectangle({ x, y, width, height, color, opacity: 0.35 });
    if (m.kind === "line" || m.kind === "pen") {
      const pos = (p: Point) => ({
        x: x + width * p.x,
        y: y + height * (1 - p.y),
      });
      for (let i = 1; i < m.points.length; i++)
        page.drawLine({
          start: pos(m.points[i - 1]),
          end: pos(m.points[i]),
          thickness: m.size,
          color,
          lineCap: LineCapStyle.Round,
        });
    }
    page.pushOperators(popGraphicsState());
  }
}
export type Change =
  | { type: "edit"; marks: Mark[] }
  | { type: "crop"; trim: Trim; range: string }
  | { type: "forms"; answers: Answers };
export async function exportPdf(input: Input, change: Change): Promise<Result> {
  const doc = await load(input);
  try {
    if (change.type === "edit") {
      if (!change.marks.length)
        throw Error("Add an object to the page before exporting.");
      await annotate(doc, change.marks);
    }
    if (change.type === "forms") applyForm(doc, change.answers);
    if (change.type === "crop") {
      const pages = change.range.trim()
        ? groups(change.range, input.count).flat()
        : doc.getPageIndices();
      for (const i of new Set(pages)) crop(doc.getPage(i), change.trim);
    }
    return {
      name: input.file.name.slice(0, -4) + "-" + change.type + ".pdf",
      blob: new Blob(
        [new Uint8Array(await doc.save({ updateFieldAppearances: false }))],
        { type: "application/pdf" },
      ),
    };
  } catch (e) {
    if (String(e).includes("WinAnsi"))
      throw Error(
        "Some characters cannot be displayed in the built-in font. Use Western Latin text.",
      );
    throw e;
  }
}

export type Recipe = {
  angle: number;
  stamp: string;
  number: boolean;
  position: string;
};
export async function batch(
  files: Input[],
  recipe: Recipe,
  report: (v: string) => void,
): Promise<Result> {
  const entries: Record<string, Uint8Array> = {};
  if (!recipe.angle && !recipe.stamp.trim() && !recipe.number)
    throw Error("Choose at least one action.");
  for (const [index, item] of files.entries()) {
    report("Processing " + (index + 1) + " of " + files.length);
    await new Promise((r) => setTimeout(r, 0));
    let file = item.file;
    const settings = {
      ...initial,
      angle: recipe.angle,
      message: recipe.stamp,
      position: recipe.position,
    };
    for (const step of ["rotate", "watermark", "number"] as const) {
      if (
        (step === "rotate" && !recipe.angle) ||
        (step === "watermark" && !recipe.stamp.trim()) ||
        (step === "number" && !recipe.number)
      )
        continue;
      const out = await processFiles(
        step,
        [{ ...item, file }],
        settings,
        () => {},
      );
      file = new File([out.blob], file.name, { type: "application/pdf" });
    }
    const safeName = file.name.replace(/[^\p{L}\p{N} ._-]/gu, "_");
    entries[String(index + 1).padStart(3, "0") + "-" + safeName] =
      new Uint8Array(await file.arrayBuffer());
  }
  return {
    name: "Paperkit-batch.zip",
    blob: new Blob([new Uint8Array(zipSync(entries, { level: 0 }))], {
      type: "application/zip",
    }),
  };
}
