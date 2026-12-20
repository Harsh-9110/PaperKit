import { chromium, expect } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import { createHash } from "node:crypto";
import { readFile, mkdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { fixture } from "../tests/coastal.js";

const file = process.argv[2] || "release/store-preview/Paperkit.html";
const hash = createHash("sha256")
  .update(await readFile(file))
  .digest("hex");
expect(hash).toBe(
  "e9e194b30da391a2952fb1416d16f7613e12d532f20bd3f743ce1c013ad84923",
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
      path: "store/screenshots/" + name + ".png",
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
  await open("Edit PDF");
  const art = page.locator(".art>svg");
  await button("Highlight").click();
  const r = await art.boundingBox();
  await page.mouse.move(r.x + r.width * 0.071, r.y + r.height * 0.289);
  await page.mouse.down();
  await page.mouse.move(r.x + r.width * 0.63, r.y + r.height * 0.315, {
    steps: 10,
  });
  await page.mouse.up();
  await button("Text").click();
  await page.getByPlaceholder("Enter your text").fill("Reviewed");
  await art.click({ position: { x: r.width * 0.7, y: r.height * 0.91 } });
  await button("Use #0a9f79").click();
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
  await shot("04-conversion");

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
        path: "store/assets/" + name + suffix + ".png",
        omitBackground: name !== "Listing",
      });
    }
  }
} finally {
  await browser.close();
}
