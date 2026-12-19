import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { test, expect } from "@playwright/test";
import { PDFDocument, PDFName, degrees } from "pdf-lib";
import { readFile } from "node:fs/promises";
import { unzipSync, strFromU8 } from "fflate";
const app = new URL("../dist/index.html", import.meta.url).href;
test.beforeEach(async ({ page }) => {
  page.on("pageerror", (e) => console.error(e.message));
  await page.addInitScript(() => {
    window.violations = [];
    document.addEventListener("securitypolicyviolation", (e) =>
      window.violations.push(e.violatedDirective),
    );
  });
  await page.goto(app);
  await expect(page.locator("article")).toHaveCount(35);
});
test.afterEach(async ({ page }) => {
  expect(await page.evaluate(() => window.violations)).toEqual([]);
});
async function firstPageText(bytes) {
  const task = getDocument({
    data: new Uint8Array(bytes),
    useSystemFonts: true,
  });
  try {
    const doc = await task.promise;
    const page = await doc.getPage(1);
    return (await page.getTextContent()).items.map((t) => t.str).join(" ");
  } finally {
    await task.destroy();
  }
}
async function start(page, name, input) {
  await page.locator(".card").getByText(name, { exact: true }).click();
  await page.locator(".workspace > input[type=file]").setInputFiles(input);
}
async function download(page, info, preview = false) {
  if (!preview) await page.locator(".controls button.primary").click();
  const selector = preview ? ".controls a.primary" : ".done a";
  await expect(page.locator(selector + ",.error").first()).toBeVisible();
  expect(await page.locator(".error").allTextContents()).toEqual([]);
  if (preview) {
    await expect(page.getByAltText("Preview page 1")).toBeVisible();
    await page.screenshot({
      path: info.outputPath("convert.png"),
      fullPage: true,
    });
  }
  const waiting = page.waitForEvent("download");
  await page.locator(selector).click();
  const file = await waiting;
  const path = info.outputPath(file.suggestedFilename());
  await file.saveAs(path);
  return readFile(path);
}
for (const [name, file, phrase] of [
  ["Word", "notes.docx", "Field notes"],
  ["Excel", "stock.xlsx", "Lemons"],
  ["PowerPoint", "survey.pptx", "Reef coverage"],
]) {
  test(name + " offline import", async ({ page }, info) => {
    await page.locator(".hero input").setInputFiles("tests/fixtures/" + file);
    await expect(page.locator(".workspace")).toContainText(name + " to PDF");
    const bytes = await download(page, info, true);
    expect(await firstPageText(bytes)).toContain(phrase);
    const pdf = await PDFDocument.load(bytes);
    expect(pdf.getPageCount()).toBe(1);
    const first = pdf.getPage(0);
    if (name === "PowerPoint")
      expect(first.getWidth() / first.getHeight()).toBeCloseTo(16 / 9, 2);
    expect(first.node.Contents()).toBeDefined();
  });
}
test("HTML article omits scripts and external resources", async ({
  page,
}, info) => {
  const src = await photo(page);
  const html =
    '<h1>Summer survey</h1><script>window.executed=true</script><p>Sample <b>results</b></p><img src="https://example.invalid/pic.png"><table><tr><th>Place</th><th>Score</th></tr><tr><td>Forest</td><td>72</td></tr></table><img src="' +
    src +
    '">';
  await start(page, "HTML to PDF", {
    name: "article.htm",
    mimeType: "text/html",
    buffer: Buffer.from(html),
  });
  const bytes = await download(page, info, true);
  const text = await firstPageText(bytes);
  expect(text).toContain("Forest");
  expect(text).not.toContain("window.executed");
  const doc = await PDFDocument.load(bytes);
  expect(doc.getPageCount()).toBe(1);
  expect(
    doc.getPage(0).node.Resources().lookup(PDFName.of("XObject")).keys().length,
  ).toBeGreaterThan(0);
  expect(await page.evaluate(() => window.executed)).toBeUndefined();
  await page.locator("details summary").click();
  await expect(page.locator("details")).toContainText("omitted: 1");
});
test("bad Office input has no download", async ({ page }) => {
  await start(page, "Word to PDF", {
    name: "invalid.docx",
    mimeType: "application/octet-stream",
    buffer: Buffer.from("bad file"),
  });
  await expect(page.getByRole("alert")).toContainText("Cannot convert");
  await expect(page.locator("a[download]")).toHaveCount(0);
});
async function sample(image) {
  const pdf = await PDFDocument.create();
  const p = pdf.addPage([450, 500]);
  p.drawText("Northwind report", { x: 30, y: 440, size: 19 });
  p.drawLine({ start: { x: 30, y: 420 }, end: { x: 420, y: 420 } });
  for (const [i, row] of [
    ["Region", "Units"],
    ["Coast", "190"],
    ["=1+1", "35"],
  ].entries()) {
    row.forEach((s, j) =>
      p.drawText(s, { x: 30 + j * 230, y: 380 - i * 24, size: 12 }),
    );
  }
  if (image)
    p.drawImage(await pdf.embedPng(image), {
      x: 30,
      y: 30,
      width: 290,
      height: 250,
    });
  const two = pdf.addPage([360, 480]);
  two.drawText("Appendix", { x: 35, y: 395, size: 19 });
  if (image) two.setRotation(degrees(90));
  return {
    name: "sample.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await pdf.save()),
  };
}
for (const [name, mode] of [
  ["Word", 0],
  ["Word", 1],
  ["Excel", 0],
  ["Excel", 1],
  ["PowerPoint", 0],
  ["PowerPoint", 1],
  ["Markdown", 0],
  ["Markdown", 1],
]) {
  test("PDF to " + name + " mode " + mode, async ({ page }, info) => {
    await start(
      page,
      "PDF to " + name,
      await sample(name === "Markdown" && mode ? await photo(page) : null),
    );
    await page.getByLabel("Conversion mode").selectOption(String(mode));
    const range = page.getByLabel("Pages to export");
    await range.fill("9");
    await page.locator(".controls button.primary").click();
    await expect(page.locator(".error")).toBeVisible();
    await range.fill(name === "Excel" ? "1-2" : "1");
    const bytes = await download(page, info);
    if (name === "Markdown") {
      if (mode) expect(bytes.toString().includes("data:image/")).toBe(true);
      expect(bytes.toString()).toContain("Northwind");
      expect(bytes.toString()).not.toContain("Appendix");
      return;
    }
    const parts = unzipSync(bytes);
    const xml = (s) => strFromU8(parts[s]);
    if (name === "Word") {
      expect(xml("word/document.xml")).toContain("Northwind");
      expect(xml("word/document.xml")).not.toContain("Appendix");
    } else if (name === "Excel") {
      const sheet = xml("xl/worksheets/sheet1.xml");
      expect(sheet).toContain("=1+1");
      expect(sheet).not.toContain("<f>");
      expect(sheet).toContain(mode ? "Coast 190" : '<c r="B3"><v>190');
      expect(xml("xl/worksheets/sheet2.xml")).toContain("Appendix");
    } else {
      expect(parts["ppt/slides/slide2.xml"]).toBeUndefined();
      expect(xml("ppt/slides/slide1.xml")).toContain(
        mode ? "Northwind" : "<p:pic>",
      );
      if (!mode)
        expect(
          Object.keys(parts).some(
            (k) => k.startsWith("ppt/media/") && parts[k].length > 1000,
          ),
        ).toBe(true);
    }
  });
}
async function photo(page) {
  return page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 360;
    canvas.height = 320;
    const ctx = canvas.getContext("2d");
    const data = ctx.createImageData(360, 320);
    let seed = 77;
    for (let i = 0; i < data.data.length; i++) {
      seed = (seed * 16807) % 2147483647;
      data.data[i] = i % 4 === 3 ? 255 : seed % 256;
    }
    ctx.putImageData(data, 0, 0);
    return canvas.toDataURL();
  });
}
test("archive pages preserve rotated geometry", async ({ page }, info) => {
  await start(page, "PDF to PDF/A", await sample(await photo(page)));
  const bytes = await download(page, info);
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  expect(doc.catalog.has(PDFName.of("OutputIntents"))).toBe(true);
  expect(bytes.toString()).toContain("<pdfaid:part>2</pdfaid:part>");
  expect(doc.getPages().map((p) => p.getSize())).toEqual([
    { width: 450, height: 500 },
    { width: 480, height: 360 },
  ]);
});
test("photo compression reduces image bytes while keeping page content", async ({
  page,
}, info) => {
  const src = await sample(await photo(page));
  await start(page, "Compress PDF", src);
  await page.locator(".controls select").selectOption("images");
  const bytes = await download(page, info);
  expect(await firstPageText(bytes)).toContain("Northwind");
  expect(bytes.length).toBeLessThan(src.buffer.length * 0.8);
  const doc = await PDFDocument.load(bytes);
  expect(doc.getPage(0).node.Resources().has(PDFName.of("Font"))).toBe(true);
  expect(bytes.toString("latin1")).toContain("/DCTDecode");
});

test("fine PDF/A exports just the selected page", async ({ page }, info) => {
  await start(page, "PDF to PDF/A", await sample());
  await page.getByLabel("Conversion mode").selectOption("1");
  await page.getByLabel("Pages to export").fill("2");
  const doc = await PDFDocument.load(await download(page, info));
  expect(doc.getPageCount()).toBe(1);
  const assets = doc.getPage(0).node.Resources().lookup(PDFName.of("XObject"));
  const img = assets.lookup(assets.keys()[0]);
  expect(img.dict.get(PDFName.of("Width")).asNumber()).toBe(1200);
});
