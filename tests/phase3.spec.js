import { inflateSync } from "node:zlib";
import { test, expect } from "@playwright/test";
import { PDFDocument, degrees, PDFName } from "pdf-lib";
import { readFile, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";

const app = new URL("../dist/index.html", import.meta.url).href;
test.beforeEach(async ({ page }) => {
  page.on("pageerror", (e) => console.error(e.message.slice(0, 220)));
  await page.addInitScript(() => {
    window.violations = [];
    document.addEventListener("securitypolicyviolation", (e) =>
      window.violations.push(e.violatedDirective),
    );
  });
  await page.goto(app);
  await expect(page.locator("article")).toHaveCount(37);
});
test.afterEach(async ({ page }) =>
  expect(await page.evaluate(() => window.violations)).toEqual([]),
);

function pdf(buffer, name = "report.pdf") {
  return { name, mimeType: "application/pdf", buffer: Buffer.from(buffer) };
}
async function fixture(hidden = false) {
  const doc = await PDFDocument.create();
  const p = doc.addPage([450, 550]);
  p.drawText("INVOICE 2026", { x: 36, y: 484, size: 24 });
  p.drawText("Confidential customer number", { x: 36, y: 370, size: 16 });
  p.drawText("PRIVATE 73298", { x: 36, y: 310, size: 25 });
  p.drawText("Total 250.00", { x: 36, y: 110, size: 22 });
  if (hidden) {
    doc.setTitle("HIDDEN private metadata");
    await doc.attach(new TextEncoder().encode("PRIVATE notes"), "notes.txt");
    const field = doc.getForm().createTextField("secretField");
    field.setText("PRIVATE form field");
    field.addToPage(p, { x: 36, y: 246, width: 260, height: 30 });
    const second = doc.addPage([350, 500]);
    second.setRotation(degrees(90));
    second.drawText("ROTATED", { x: 140, y: 85, size: 22 });
  }
  return pdf(await doc.save({ useObjectStreams: false }));
}
async function start(page, name, files) {
  await page
    .locator(".card")
    .filter({ has: page.getByText(name, { exact: true }) })
    .click();
  await page.locator(".workspace > input[type=file]").setInputFiles(files);
}
async function download(page, info) {
  await page.locator(".controls button.primary").click();
  await expect(page.locator(".done,.error").first()).toBeVisible({
    timeout: 35000,
  });
  expect(await page.locator(".error").allTextContents()).toEqual([]);
  const wait = page.waitForEvent("download");
  await page.locator(".done a").click();
  const result = await wait;
  const path = info.outputPath(result.suggestedFilename());
  await result.saveAs(path);
  return readFile(path);
}
async function scan(page, skew = 0) {
  const data = await page.evaluate((angle) => {
    const canvas = document.createElement("canvas");
    canvas.width = 1250;
    canvas.height = 910;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.translate(625, 455);
    ctx.rotate((angle * Math.PI) / 180);
    ctx.fillStyle = "black";
    ctx.font = "bold 58px Arial";
    ctx.fillText("RIVER STATION", -470, -275);
    ctx.font = "40px Arial";
    for (const [i, line] of [
      "Station report for January",
      "Delivery number 8243",
      "Total passengers this month",
      "Please review this notice",
      "Travel office",
      "La casa de la familia",
      "Bonjour le monde",
    ].entries())
      ctx.fillText(line, -470, i * 79 - 135);
    return canvas.toDataURL();
  }, skew);
  return {
    name: "station.png",
    mimeType: "image/png",
    buffer: Buffer.from(data.split(",")[1], "base64"),
  };
}
test("scan import and deskew", async ({ page }, info) => {
  const image = await scan(page, 4);
  await start(page, "Scan to PDF", [image, image]);
  await expect(page.getByAltText("Adjusted scan")).toBeVisible();
  await page.getByText("Auto straighten").click();
  await expect
    .poll(async () =>
      Number(await page.getByLabel("Fine rotation").inputValue()),
    )
    .toBeLessThan(-3.5);
  expect(
    Number(await page.getByLabel("Fine rotation").inputValue()),
  ).toBeGreaterThan(-4.6);
  await page.getByLabel("Page appearance").selectOption("gray");
  await page.getByLabel("Next page").click();
  await page.getByText("Rotate", { exact: true }).click();
  const bytes = await download(page, info);
  const doc = await PDFDocument.load(bytes);
  expect(doc.getPageCount()).toBe(2);
  expect(doc.getPage(1).getWidth()).toBeLessThan(doc.getPage(1).getHeight());
});
test("recognition on image-only pages in three offline languages", async ({
  page,
}, info) => {
  test.setTimeout(100000);
  const input = await PDFDocument.create(),
    image = await input.embedPng((await scan(page)).buffer);
  input.addPage([450, 327.6]).drawImage(image, { width: 450, height: 327.6 });
  const file = pdf(await input.save(), "station.pdf");
  await start(page, "OCR PDF", file);
  const bytes = await download(page, info);
  await page.locator(".back").click();
  await start(page, "PDF to text", pdf(bytes, "words.pdf"));
  const text = await download(page, info);
  expect(text.toString()).toMatch(/RIVER\s+STATION/i);
  await page.locator(".back").click();
  await start(page, "OCR PDF", file);
  await page.getByLabel("Output").selectOption("text");
  for (const [lang, word] of [
    ["spa", /familia/i],
    ["fra", /bonjour/i],
  ]) {
    await page.getByLabel("Document language").selectOption(lang);
    const txt = await download(page, info);
    expect(txt.toString()).toMatch(word);
  }
});
async function hindiScan(page, mixed = false) {
  const font = (
    await readFile(
      "node_modules/@fontsource/noto-sans-devanagari/files/noto-sans-devanagari-devanagari-400-normal.woff2",
    )
  ).toString("base64");
  const data = await page.evaluate(
    async ({ font, mixed }) => {
      const c = document.createElement("canvas");
      c.width = 1250;
      c.height = 650;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.fillStyle = "black";
      const face = new FontFace(
        "HindiTest",
        "url(data:font/woff2;base64," + font + ")",
      );
      document.fonts.add(await face.load());
      ctx.font = "58px HindiTest";
      ctx.fillText("भारत की राजधानी नई दिल्ली है", 85, 180);
      ctx.fillText("हिन्दी भाषा", 85, 290);
      if (mixed) {
        ctx.font = "bold 56px Arial";
        ctx.fillText("INVOICE NUMBER 8243", 85, 420);
      }
      return c.toDataURL();
    },
    { font, mixed },
  );
  return printedScan(data);
}
async function printedScan(data) {
  const doc = await PDFDocument.create(),
    image = await doc.embedPng(data);
  doc.addPage([450, 234]).drawImage(image, { width: 450, height: 234 });
  return pdf(await doc.save(), "printed.pdf");
}

test("Hindi text survives offline OCR, searchable PDF and re-extraction", async ({
  page,
}, info) => {
  const network = [];
  page.on("request", (r) => {
    if (/^https?:/.test(r.url())) network.push(r.url());
  });
  await start(page, "OCR PDF", await hindiScan(page));
  await page.getByLabel("Document language").selectOption("hin");
  const copy = await download(page, info);
  await page.getByLabel("Output").selectOption("text");
  const text = await download(page, info);
  await page.locator(".back").click();
  await start(page, "PDF to text", pdf(copy, "search.pdf"));
  const extracted = await download(page, info);
  for (const bytes of [text, extracted]) {
    expect(bytes.toString().replace(/\s+/g, " ")).toContain(
      "भारत की राजधानी नई दिल्ली",
    );
  }
  expect(network).toEqual([]);
});
test("auto and enhanced OCR recover details lost on a blurred scan", async ({
  page,
}, info) => {
  // Pin the 3.5px blur and rasterized glyphs. System font rendering differs across Windows machines.
  await start(
    page,
    "OCR PDF",
    await printedScan(await readFile("tests/fixtures/blurred-invoice.png")),
  );
  await page.getByLabel("Output").selectOption("text");
  for (const quality of ["auto", "original", "enhance"]) {
    const select = page.getByLabel("Scan quality");
    if (quality === "auto") await expect(select).toHaveValue("auto");
    else await select.selectOption(quality);
    const text = (await download(page, info)).toString();
    expect(text).toContain("8243");
    if (quality !== "original") {
      expect(text).toContain("2026");
      expect(text).toContain("AB-9514");
    }
  }
});
test("password round trip and wrong password rejection", async ({
  page,
}, info) => {
  await start(page, "Protect PDF", await fixture());
  const pass = "test-only 8723456";
  await page.getByLabel("New password").fill(pass);
  await page.getByLabel("Confirm password").fill(pass);
  const protectedFile = await download(page, info);
  await expect(PDFDocument.load(protectedFile)).rejects.toThrow(/encrypted/);
  await page.locator(".back").click();
  await start(page, "Unlock PDF", pdf(protectedFile, "protected.pdf"));
  await page.getByLabel("PDF password").fill("wrong password");
  await page.locator(".controls .primary").click();
  await expect(page.getByRole("alert")).toContainText("password");
  await expect(page.locator(".done a")).toHaveCount(0);
  await page.getByLabel("PDF password").fill(pass);
  const bytes = await download(page, info);
  expect((await PDFDocument.load(bytes)).getPageCount()).toBe(1);
  await page.locator(".back").click();
  await start(page, "PDF to text", pdf(bytes));
  expect((await download(page, info)).toString()).toContain("PRIVATE 73298");
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(
    pass,
  );
});
test("repair a broken cross-reference pointer", async ({ page }, info) => {
  const sample = await fixture();
  const broken = Buffer.from(
    sample.buffer.toString("latin1").replace(/startxref\s+\d+/, "startxref\n0"),
    "latin1",
  );
  expect(broken.equals(sample.buffer)).toBe(false);
  await start(page, "Repair PDF", pdf(broken));
  const bytes = await download(page, info);
  expect((await PDFDocument.load(bytes)).getPageCount()).toBe(1);
  const offset = Number(
    bytes.toString("latin1").match(/startxref\s+(\d+)\s+%%EOF\s*$/)?.[1],
  );
  expect(bytes.subarray(offset, offset + 4).toString()).toBe("xref");
  await page.locator(".back").click();
  await start(page, "PDF to text", pdf(bytes));
  expect((await download(page, info)).toString()).toContain("INVOICE 2026");
});
test("redaction rebuilds all pages and strips hidden data", async ({
  page,
}, info) => {
  await start(page, "Redact PDF", await fixture(true));
  const sheet = page.locator(".maskSheet");
  async function mask(x1, y1, x2, y2) {
    await expect(sheet).toBeVisible();
    const r = await sheet.boundingBox();
    await page.mouse.move(r.x + x1 * r.width, r.y + y1 * r.height);
    await page.mouse.down();
    await page.mouse.move(r.x + x2 * r.width, r.y + y2 * r.height, {
      steps: 8,
    });
    await page.mouse.up();
  }
  await mask(0.05, 0.36, 0.7, 0.58);
  await expect(page.locator(".blackout")).toHaveCount(1);
  await page.getByLabel("Next page").click();
  await expect(page.getByAltText("Page 2")).toBeVisible();
  await mask(0.14, 0.32, 0.25, 0.86);
  await page.getByLabel("Previous page").click();
  await expect(page.getByAltText("Page 1")).toBeVisible();
  await page.screenshot({
    path: info.outputPath("redact.png"),
    fullPage: true,
  });
  const bytes = await download(page, info),
    doc = await PDFDocument.load(bytes);
  expect(doc.getPageCount()).toEqual(2);
  expect(doc.getTitle()).toBeUndefined();
  expect(doc.catalog.has(PDFName.of("AcroForm"))).toBe(false);
  expect(doc.catalog.has(PDFName.of("Names"))).toBe(false);
  for (const [i, p] of doc.getPages().entries()) {
    expect(p.node.Annots()?.size() || 0).toBe(0);
    const resources = p.node.Resources();
    expect(resources.get(PDFName.of("Font")).keys()).toHaveLength(0);
    const objects = resources.get(PDFName.of("XObject"));
    expect(objects.keys()).toHaveLength(1);
    const image = objects.lookup(objects.keys()[0]);
    const w = image.dict.get(PDFName.of("Width")).asNumber(),
      h = image.dict.get(PDFName.of("Height")).asNumber();
    const rgb = inflateSync(image.getContents());
    expect(rgb.length).toBe(w * h * 3);
    const [x, y, r, b] = i
      ? [0.15, 0.33, 0.24, 0.85]
      : [0.06, 0.37, 0.69, 0.57];
    let nonBlack = false;
    for (let row = Math.ceil(y * h); row < Math.floor(b * h); row++) {
      const data = rgb.subarray(
        (row * w + Math.ceil(x * w)) * 3,
        (row * w + Math.floor(r * w)) * 3,
      );
      if (data.some(Boolean)) nonBlack = true;
    }
    expect(nonBlack).toBe(false);
  }
});
test("certificate signature verifies with OpenSSL", async ({ page }, info) => {
  const path = "C:/Program Files/Git/usr/bin/openssl.exe";
  const binary = existsSync(path) ? path : "openssl";
  const cmd = (args, input) =>
    execFileSync(binary, args, { input, stdio: ["pipe", "pipe", "pipe"] });
  // The fixture is generated in memory and is unrelated to any real identity.
  const pem = cmd([
    "req",
    "-new",
    "-x509",
    "-newkey",
    "rsa:2048",
    "-nodes",
    "-days",
    "1",
    "-subj",
    "/CN=Paperkit CI Test",
    "-keyout",
    "-",
    "-out",
    "-",
  ]);
  const pfx = cmd(
    ["pkcs12", "-export", "-passout", "pass:test-certificate"],
    pem,
  );
  await start(page, "Digital signature", await fixture());
  await page.locator(".controls input[type=file]").setInputFiles({
    name: "fixture.p12",
    mimeType: "application/x-pkcs12",
    buffer: pfx,
  });
  await page.getByLabel("Certificate password").fill("incorrect");
  await page.locator(".controls .primary").click();
  await expect(page.getByRole("alert")).toContainText("signing key");
  await page.getByLabel("Certificate password").fill("test-certificate");
  await page.getByLabel("Reason").fill("Review");
  const bytes = await download(page, info);
  const range = bytes
    .toString("latin1")
    .match(/\/ByteRange\s*\[\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s*\]/);
  expect(range).toBeTruthy();
  const [startOffset, len, next, last] = range.slice(1).map(Number);
  expect(startOffset).toBe(0);
  expect(next + last).toBe(bytes.length);
  const sig = Buffer.from(
    bytes.subarray(len + 1, next - 1).toString("ascii"),
    "hex",
  );
  const content = Buffer.concat([bytes.subarray(0, len), bytes.subarray(next)]);
  const data = info.outputPath("content.bin");
  await writeFile(data, content);
  const verify = [
    "cms",
    "-verify",
    "-binary",
    "-inform",
    "DER",
    "-content",
    data,
    "-noverify",
  ];
  expect(cmd(verify, sig).equals(content)).toBe(true);
  content[10] ^= 1;
  await writeFile(data, content);
  expect(() => cmd(verify, sig)).toThrow();
});

test("recovery as page images and rejection of invalid input", async ({
  page,
}, info) => {
  await start(page, "Repair PDF", pdf(Buffer.from("bad PDF data")));
  await page.locator(".controls .primary").click();
  await expect(page.getByRole("alert")).toBeVisible();
  await page
    .locator(".workspace > input[type=file]")
    .setInputFiles(await fixture());
  await page.getByLabel("Recovery method").selectOption("images");
  const bytes = await download(page, info);
  const doc = await PDFDocument.load(bytes);
  expect(doc.getPageCount()).toBe(1);
  expect(
    doc.getPage(0).node.Resources().get(PDFName.of("XObject")).keys(),
  ).toHaveLength(1);
});
test("review mixed Hindi and English once and reuse corrections in both exports", async ({
  page,
}, info) => {
  test.setTimeout(90000);
  await start(page, "OCR PDF", await hindiScan(page, true));
  await page.getByLabel("Document language").selectOption("hin+eng");
  await page.getByLabel("Resolution").selectOption("300");
  await page.getByLabel("Output").selectOption("text");
  const raw = (await download(page, info)).toString();
  expect(raw).toContain("भारत");
  expect(raw).toContain("8243");
  await page.getByRole("button", { name: "Review words" }).click();
  const select = page.getByLabel("Recognized word");
  await select.selectOption({
    index: (await select.locator("option").allTextContents()).findIndex((w) =>
      w.includes("8243"),
    ),
  });
  await expect(page.locator(".readBox")).toBeVisible();
  const correction = page.getByLabel("Correction", { exact: true });
  await correction.fill("82.43");
  await expect(page.locator(".done a")).toHaveCount(0);
  await page.getByRole("button", { name: "Restore word" }).click();
  await expect(correction).toHaveValue("8243");
  await correction.fill("82.43");
  await page.evaluate(() => {
    const worker = window.Worker;
    window.Worker = class extends worker {
      constructor(...args) {
        if (String(args[0]).startsWith("blob:"))
          throw Error("Unexpected second OCR worker");
        super(...args);
      }
    };
  });
  expect((await download(page, info)).toString()).toContain("82.43");
  await page.getByLabel("Output").selectOption("pdf");
  const copy = await download(page, info);
  await page.reload();
  await start(page, "PDF to text", pdf(copy));
  const text = (await download(page, info)).toString();
  expect(text).toContain("82.43");
  expect(text).toContain("भारत");
});
