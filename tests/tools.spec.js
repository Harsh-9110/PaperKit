import { test, expect } from "@playwright/test";
import { PDFDocument, degrees, rgb } from "pdf-lib";
import { unzipSync } from "fflate";
import { readFile } from "node:fs/promises";
const app = new URL("../dist/index.html", import.meta.url).href;

async function fixture(name = "sample.pdf", count = 3) {
  const doc = await PDFDocument.create();
  for (let i = 0; i < count; i++) {
    const p = doc.addPage([400 + i * 20, 550]);
    p.drawText("Paperkit sample " + (i + 1), {
      x: 32,
      y: 480,
      size: 22,
      color: rgb(0.2, 0.1, 0.6),
    });
    p.drawLine({
      start: { x: 32, y: 465 },
      end: { x: 370, y: 465 },
      color: rgb(0.4, 0.2, 0.9),
    });
    p.drawText("Document conversion test", { x: 32, y: 440, size: 14 });
    if (i === 1) p.setRotation(degrees(90));
  }
  return {
    name,
    mimeType: "application/pdf",
    buffer: Buffer.from(await doc.save({ useObjectStreams: false })),
  };
}
test.beforeEach(async ({ page }) => {
  page.on("pageerror", (e) => console.error(e.message));
  await page.addInitScript(() => {
    window.violations = [];
    document.addEventListener("securitypolicyviolation", (e) =>
      window.violations.push(e.violatedDirective),
    );
  });
  await page.goto(app);
  await expect(page.locator("article")).toHaveCount(16);
});
test.afterEach(async ({ page }) => {
  expect(await page.evaluate(() => window.violations)).toEqual([]);
});
test("drop a file, reject damaged input and retry", async ({ page }) => {
  const pdf = await fixture();
  const data = await page.evaluateHandle(
    (bytes) => {
      const dt = new DataTransfer();
      dt.items.add(
        new File([new Uint8Array(bytes)], "dropped.pdf", {
          type: "application/pdf",
        }),
      );
      return dt;
    },
    [...pdf.buffer],
  );
  await page.locator(".hero").dispatchEvent("drop", { dataTransfer: data });
  await expect(page.locator("dialog[open]")).toContainText("dropped.pdf");
  await page.keyboard.press("Escape");
  await page.locator(".card").first().click();
  const picker = page.locator(".workspace input[type=file]");
  await picker.setInputFiles({ ...pdf, buffer: Buffer.from("not a PDF") });
  await expect(page.getByRole("alert")).toBeVisible();
  await picker.setInputFiles(pdf);
  await page.locator(".controls .primary").click();
  await expect(page.getByRole("alert")).toContainText("at least two");
});
test("offline home, search, favorites, list and file routing", async ({
  page,
}, info) => {
  await page.screenshot({ path: info.outputPath("home.png") });
  await page.getByLabel("Favorite Merge PDF").click();
  await page.getByText("Favorites", { exact: false }).first().click();
  await expect(page.locator("article")).toHaveCount(1);
  await page.keyboard.press("Control+k");
  await page.keyboard.type("compress");
  await expect(page.locator("article")).toContainText("Compress PDF");
  await page.keyboard.press("Escape");
  await page.getByLabel("List view").click();
  await page.locator(".brand").click();
  await page.locator(".hero input").setInputFiles(await fixture());
  await expect(page.locator(".picker button")).toHaveCount(15);
  await page.locator(".picker button").first().click();
  await expect(page.locator(".file")).toHaveCount(1);
  await page.locator(".back").click();
  await page
    .locator(".hero input")
    .setInputFiles([await fixture(), await fixture("two.pdf")]);
  await expect(page.locator(".file")).toHaveCount(2);
  await page.locator(".back").click();
  await page.getByLabel("Grid view").click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: info.outputPath("mobile.png") });
  expect(
    await page.locator("body").evaluate((el) => el.scrollWidth),
  ).toBeLessThanOrEqual(390);
});
const tools = [
  "Merge PDF",
  "Split PDF",
  "Compress PDF",
  "PDF to JPG",
  "Images to PDF",
  "Edit PDF",
  "Sign PDF",
  "Rotate PDF",
  "Organize PDF",
  "Watermark",
  "Page numbers",
  "Crop PDF",
  "Extract pages",
  "Remove pages",
  "PDF to PNG",
  "PDF to text",
];
for (const [index, name] of tools.entries())
  test(name, async ({ page }, info) => {
    await page.locator(".card").nth(index).click();
    await expect(page.locator("h1")).toHaveText(name);
    const sample = await fixture();
    let files = [sample];
    if (index === 0) files.push(await fixture("second.pdf", 1));
    if (index === 4)
      files = [
        {
          name: "pic.png",
          mimeType: "image/png",
          buffer: await page.locator(".toolTitle").screenshot(),
        },
      ];
    await page.locator(".workspace input[type=file]").setInputFiles(files);
    await expect(page.locator(".preview img").first()).toBeVisible();
    if (index === 0) await page.getByLabel("Move up").last().click();
    if (index === 1) {
      await page.locator("select").selectOption("custom");
      await page.locator(".settings input").fill("1-2, 3");
    }
    if ([5, 9].includes(index))
      await page.getByPlaceholder("Enter your text").fill("REVIEW");
    if (index === 6) {
      const r = await page.locator("canvas").boundingBox();
      await page.mouse.move(r.x + 18, r.y + 20);
      await page.mouse.down();
      await page.mouse.move(r.x + 63, r.y + 45, { steps: 10 });
      await page.mouse.move(r.x + 121, r.y + 14, { steps: 12 });
      await page.mouse.up();
      await expect(page.locator(".target img")).toBeVisible();
    }
    if ([5, 6].includes(index))
      await page.locator(".sheet").click({ position: { x: 110, y: 220 } });
    if (index === 8) {
      await page.getByLabel("Move right").first().click();
      await page.getByLabel("Remove page").last().click();
      await page.screenshot({ path: info.outputPath("workspace.png") });
    }
    if ([12, 13].includes(index)) {
      await page.locator(".settings input").fill("0-99");
      await page.locator(".controls .primary").click();
      await expect(page.getByRole("alert")).toBeVisible();
      await page.locator(".settings input").fill("3, 1");
    }
    if (index === 14) await page.locator(".settings input").fill("1");
    await page.locator(".controls .primary").click();
    await expect(page.locator(".done,.error").first()).toBeVisible();
    expect(await page.locator(".error").allTextContents()).toEqual([]);
    const wait = page.waitForEvent("download");
    await page.locator(".done a").click();
    const download = await wait;
    const path = info.outputPath(download.suggestedFilename());
    await download.saveAs(path);
    const bytes = await readFile(path);
    if (index === 1 || index === 3) {
      const parts = Object.values(unzipSync(bytes));
      expect(parts.length).toBe(index === 1 ? 2 : 3);
      if (index === 1)
        expect((await PDFDocument.load(parts[0])).getPageCount()).toBe(2);
      else expect([...parts[0].slice(0, 2)]).toEqual([255, 216]);
    } else if (index === 14) expect(bytes.toString("ascii", 1, 4)).toBe("PNG");
    else if (index === 15)
      expect(bytes.toString()).toContain("Paperkit sample 3");
    else {
      const out = await PDFDocument.load(bytes);
      expect(out.getPageCount()).toBe(
        { 0: 4, 4: 1, 8: 2, 12: 2, 13: 1 }[index] || 3,
      );
      const widths = out.getPages().map((p) => p.getWidth());
      if (index === 0) expect(widths).toEqual([400, 400, 420, 440]);
      if (index === 2) expect(bytes.length).toBeLessThan(sample.buffer.length);
      if (index === 7)
        expect(out.getPages().map((p) => p.getRotation().angle)).toEqual([
          90, 180, 90,
        ]);
      if (index === 8) expect(widths).toEqual([420, 400]);
      if (index === 11) expect(out.getPage(0).getCropBox().width).toBe(360);
      if (index === 12) expect(widths).toEqual([440, 400]);
      if (index === 13) expect(widths).toEqual([420]);
    }
  });
