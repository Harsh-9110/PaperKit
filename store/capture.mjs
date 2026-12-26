import { chromium, expect } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import { createHash } from "node:crypto";
import { readFile, mkdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { fixture } from "../tests/coastal.js";

const file = process.argv[2] || "release/package/Paperkit.html";
const destination = process.argv[3] || "store";
const hash = createHash("sha256")
  .update(await readFile(file))
  .digest("hex");
expect(hash).toBe(
  "515a76668683be3b5f3c42df7baf51ca65d296b8db5b79e1c5905e3d8ddc215d",
);
const browser = await chromium.launch({
  channel: process.env.PAPERKIT_BROWSER || "msedge",
});
try {
  const page = await browser.newPage({
    viewport: { width: 1536, height: 864 },
    deviceScaleFactor: 1.25,
    offline: true,
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (request) => {
    if (/^https?:/.test(request.url())) errors.push(request.url());
  });
  const button = (name) => page.getByRole("button", { name, exact: true });
  const home = async () => {
    await page.goto("about:blank");
    await page.goto(pathToFileURL(file).href);
    await expect(page.locator(".card")).toHaveCount(37);
  };
  const open = async (name) => {
    await home();
    await page.locator(".card").getByText(name, { exact: true }).click();
    await page
      .locator(".workspace > input[type=file]")
      .setInputFiles(await fixture("en", false));
    await expect(page.locator(".preview img").first()).toBeVisible();
  };
  const shot = async (name) => {
    await page.mouse.move(2, 2);
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map((img) => img.decode()));
    });
    await page.screenshot({
      path: destination + "/screenshots/" + name + ".png",
      animations: "disabled",
    });
    console.log(name);
  };
  await home();
  await shot("01-library");
  const logo = await page
    .locator('svg[viewBox="0 0 40 40"]')
    .first()
    .evaluate((svg) => svg.outerHTML);

  await button("Dark mode").click();
  await shot("06-dark");
  await button("Light mode").click();
  await open("Rotate PDF");
  await button("Home").click();
  await page
    .locator(".hero input")
    .setInputFiles({
      ...(await fixture("en", false)),
      name: "Field notes.pdf",
    });
  await page.locator(".picker button").filter({ hasText: "Edit PDF" }).click();
  await page.locator(".thumbList img").last().waitFor();
  const art = page.locator(".art>svg");
  await button("Highlight").click();
  const r = await art.boundingBox();
  await page.mouse.move(r.x + r.width * 0.071, r.y + r.height * 0.289);
  await page.mouse.down();
  await page.mouse.move(r.x + r.width * 0.57, r.y + r.height * 0.315, {
    steps: 10,
  });
  await page.mouse.up();
  await button("Text").click();
  await page.getByPlaceholder("Enter your text").fill("Reviewed");
  await art.click({ position: { x: r.width * 0.7, y: r.height * 0.91 } });
  await button("Use #0a9f79").click();
  await button("Select").click();
  await shot("02-editor");
  await open("Summarize PDF");
  await page.getByLabel("Maximum sentences").selectOption("3");
  await button("Summarize").click();
  await expect(page.locator(".sourcePage")).toHaveCount(3);
  await shot("03-summary");
  await home();
  await page.locator(".hero input").setInputFiles("tests/fixtures/survey.pptx");
  await expect(page.locator(".controls a.primary")).toBeVisible({
    timeout: 15000,
  });
  await expect(page.getByAltText("Preview page 1")).toBeVisible({
    timeout: 15000,
  });
  await shot("04-conversion");

  async function sampleScan(page) {
    const font = (
      await readFile(
        "node_modules/@fontsource/noto-sans-devanagari/files/noto-sans-devanagari-devanagari-400-normal.woff2",
      )
    ).toString("base64");
    const data = await page.evaluate(async (font) => {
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

      ctx.font = "bold 56px Arial";
      ctx.fillText("INVOICE NUMBER 8243", 85, 420);
      return c.toDataURL();
    }, font);

    const doc = await PDFDocument.create(),
      image = await doc.embedPng(data);
    doc.addPage([450, 234]).drawImage(image, { width: 450, height: 234 });
    return {
      buffer: Buffer.from(await doc.save()),
      name: "printed.pdf",
      mimeType: "application/pdf",
    };
  }

  await home();
  await page.locator(".card").getByText("OCR PDF", { exact: true }).click();
  await page
    .locator(".workspace > input[type=file]")
    .setInputFiles(await sampleScan(page));
  await page.getByLabel("Document language").selectOption("hin+eng");
  await page.getByLabel("Resolution").selectOption("300");
  await page.getByLabel("Output").selectOption("text");
  await page.locator(".controls button.primary").click();
  await button("Review words").click({ timeout: 60000 });
  await page.locator(".readBox").waitFor();
  await shot("05-ocr");
  await open("Rotate PDF");
  await page.locator(".controls .primary").click();
  const wait = page.waitForEvent("download");
  await page.locator(".done a").click();
  const output = "release/store-preview/rotated.pdf";
  await mkdir("release/store-preview", { recursive: true });
  await (await wait).saveAs(output);
  const result = await PDFDocument.load(await readFile(output));
  expect(result.getPages().map((p) => p.getRotation().angle)).toEqual([90, 90]);
  expect(errors).toEqual([]);
  console.log("Offline save and reopen passed");

  // Render Paperkit's actual SVG at each Windows asset size.
  const icons = await browser.newPage({ offline: true });
  for (const [name, size] of [
    ["Square44x44Logo", 44],
    ["Square150x150Logo", 150],
    ["StoreLogo", 50],
    ["Listing", 300],
  ]) {
    for (const scale of name === "Listing" ? [1] : [1, 2, 4]) {
      const width = size * scale;
      const suffix = scale === 1 ? "" : ".scale-" + scale * 100;
      await icons.setViewportSize({ width, height: width });
      await icons.setContent(
        "<style>body{margin:0;display:grid;place-items:center;height:100vh}svg{width:80%;height:auto}</style>" +
          logo,
      );
      await icons.screenshot({
        path: destination + "/assets/" + name + suffix + ".png",
        omitBackground: name !== "Listing",
      });
    }
  }
} finally {
  await browser.close();
}
