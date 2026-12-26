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
  await expect(page.locator("article")).toHaveCount(37);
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
  const picker = page.locator(".workspace > input[type=file]");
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
  await expect(page.locator(".picker button")).toHaveCount(31);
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

async function start(page, title, files) {
  await page
    .locator(".card")
    .filter({ has: page.getByText(title, { exact: true }) })
    .click();
  await page.locator(".workspace > input[type=file]").setInputFiles(files);
}
async function saveFile(page, info) {
  await page.locator(".controls .primary").click();
  await expect(page.locator(".done,.error").first()).toBeVisible();
  expect(await page.locator(".error").allTextContents()).toEqual([]);
  const wait = page.waitForEvent("download");
  await page.locator(".done a").click();
  const download = await wait;
  const path = info.outputPath(download.suggestedFilename());
  await download.saveAs(path);
  return readFile(path);
}
async function sampleDoc(forms = false, modified = false) {
  const d = await PDFDocument.create(),
    p = d.addPage([520, 620]);
  const indigo = rgb(0.27, 0.2, 0.7),
    dark = rgb(0.12, 0.12, 0.24),
    gray = rgb(0.35, 0.36, 0.48);
  const line = (text, x, y, size, color = dark) =>
    p.drawText(text, { x, y, size, color });
  p.drawRectangle({ x: 30, y: 550, width: 10, height: 28, color: indigo });
  line("LUMEN   /   DESIGN STUDIO", 50, 560, 12, indigo);
  line("PROJECT  026", 398, 560, 10, gray);
  line(forms ? "Studio intake" : "Project overview", 30, 491, 32);
  line(
    "Brand identity   /   Product design   /   Illustration",
    30,
    462,
    13,
    gray,
  );
  p.drawLine({
    start: { x: 30, y: 438 },
    end: { x: 489, y: 438 },
    color: indigo,
  });
  if (forms) {
    const form = d.getForm();
    const f = form.createTextField("Full name");
    const cb = form.createCheckBox("Subscribe");
    const sel = form.createDropdown("Team");
    const radio = form.createRadioGroup("Session");
    const list = form.createOptionList("Package");
    line("Full name", 30, 399, 14);
    f.addToPage(p, { x: 30, y: 343, width: 400, height: 34 });
    cb.addToPage(p, { x: 30, y: 303, width: 18, height: 18 });
    line("Subscribe", 62, 306, 14);
    sel.addOptions(["Studio", "Product"]);
    sel.addToPage(p, { x: 30, y: 236, width: 180, height: 28 });
    for (const [i, v] of ["AM", "PM"].entries()) {
      radio.addOptionToPage(v, p, {
        x: 30 + 90 * i,
        y: 181,
        width: 16,
        height: 16,
      });
      line(v, 58 + 90 * i, 183, 14);
    }
    list.addOptions(["Starter", "Plus"]);
    list.addToPage(p, { x: 30, y: 61, width: 180, height: 89 });
  } else {
    line("01    Scope of work", 30, 399, 18);
    line(
      "Create a flexible identity system for the spring collection.",
      30,
      364,
      14,
      gray,
    );
    line(
      "Deliver a style guide, packaging concepts and launch assets.",
      30,
      342,
      14,
      gray,
    );
    p.drawRectangle({
      x: 30,
      y: 204,
      width: 460,
      height: 95,
      color: rgb(0.94, 0.93, 0.99),
    });
    line("DESIGN REVIEW", 46, 270, 10, indigo);
    line(modified ? "28 April" : "21 April", 46, 231, 23);
    line("DELIVERY", 300, 270, 10, indigo);
    line("10 May", 300, 231, 23);
    line("02    Approval", 30, 156, 18);
    p.drawLine({
      start: { x: 30, y: 83 },
      end: { x: 258, y: 83 },
      color: gray,
      thickness: 0.6,
    });
    line("Project lead", 30, 63, 11, gray);
    const second = d.addPage([360, 600]);
    second.setRotation(degrees(90));
  }
  return {
    name: "brief.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await d.save()),
  };
}
test("editor layers and rotated export", async ({ page }, info) => {
  await start(page, "Edit PDF", await sampleDoc());
  const svg = page.locator(".art>svg");
  const button = (name) => page.getByRole("button", { name, exact: true });
  const drag = async (x, y, a, b) => {
    const r = await svg.boundingBox();
    await page.mouse.move(r.x + x * r.width, r.y + y * r.height);
    await page.mouse.down();
    await page.mouse.move(r.x + a * r.width, r.y + b * r.height, { steps: 8 });
    await page.mouse.up();
  };
  await expect(svg).toBeVisible();
  await button("Highlight").click();
  await drag(0.056, 0.393, 0.37, 0.42);
  await button("Ellipse").click();
  await drag(0.068, 0.573, 0.27, 0.649);
  await button("Text").click();
  await page.getByPlaceholder("Enter your text").fill("Approved");
  await drag(0.09, 0.799, 0.09, 0.799);
  await button("Use #0a9f79").click();
  await button("Duplicate").click();
  await button("Delete object").click();
  await button("Undo").click();
  await expect(svg.locator("text")).toHaveCount(2);
  await button("Redo").click();
  await expect(svg.locator("text")).toHaveCount(1);
  await page.mouse.move(5, 5);
  await page.screenshot({
    path: info.outputPath("editor.png"),
    fullPage: true,
  });
  await button("Next page").click();
  await expect(page.getByAltText("Page 2")).toBeVisible();
  await button("Rectangle").click();
  await drag(0.08, 0.11, 0.45, 0.34);
  await button("Draw").click();
  await drag(0.2, 0.55, 0.62, 0.71);
  await button("Line").click();
  await drag(0.04, 0.81, 0.91, 0.81);
  const png = await page
    .getByRole("button", { name: "PaperKit library" })
    .screenshot();
  await page
    .getByLabel("Insert image")
    .setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: png });
  await expect(svg.locator("image")).toHaveCount(1);
  const image = svg.locator("image");
  const origin = await image.boundingBox();
  await drag(0.5, 0.5, 0.74, 0.27);
  const moved = await image.boundingBox();
  expect(moved.x).toBeGreaterThan(origin.x);
  const grip = await svg.locator("[data-handle]").boundingBox();
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
  await page.mouse.down();
  await page.mouse.move(grip.x - 50, grip.y - 15, { steps: 6 });
  await page.mouse.up();
  expect((await image.boundingBox()).width).toBeLessThan(origin.width);
  await button("Text").click();
  await page.getByPlaceholder("Enter your text").fill("Rotated");
  await drag(0.111, 0.15, 0.111, 0.15);
  const bytes = await saveFile(page, info);
  const out = await PDFDocument.load(bytes);
  expect(out.getPage(1).getRotation().angle).toBe(90);
  expect(out.getPageCount()).toBe(2);
});
test("interactive forms", async ({ page }, info) => {
  await start(page, "Fill forms", await sampleDoc(true));
  await page.getByLabel("Full name").fill("Sam Lee");
  await page.getByLabel("Subscribe").check();
  await page.getByLabel("Team").selectOption("Studio");
  await page.getByLabel("Session").selectOption("PM");
  await page.getByLabel("Package").selectOption("Plus");
  await expect(
    page.getByRole("button", { name: "Save filled PDF" }),
  ).toBeEnabled();
  await expect(page.getByAltText("Form preview")).toBeVisible();
  await page.screenshot({ path: info.outputPath("forms.png"), fullPage: true });
  const bytes = await saveFile(page, info);
  const form = (await PDFDocument.load(bytes)).getForm();
  expect(form.getTextField("Full name").getText()).toEqual("Sam Lee");
  expect(form.getCheckBox("Subscribe").isChecked()).toBe(true);
  expect(form.getDropdown("Team").getSelected()).toEqual(["Studio"]);
  expect(form.getRadioGroup("Session").getSelected()).toEqual("PM");
  expect(form.getOptionList("Package").getSelected()).toEqual(["Plus"]);
});
test("crop rotated page independently", async ({ page }, info) => {
  await start(page, "Crop PDF", await sampleDoc());
  await page.getByRole("button", { name: "Next page" }).click();
  await page.getByRole("button", { name: "Current page" }).click();
  await page.getByLabel("Left (%)").fill("10");
  await page.getByLabel("Top (%)").fill("20");
  const result = await PDFDocument.load(await saveFile(page, info));
  expect(result.getPage(1).getCropBox()).toEqual({
    x: 72,
    y: 60,
    width: 270,
    height: 510,
  });
  expect(result.getPage(0).getCropBox().width).toBe(520);
});
test("compare matching and changed pages", async ({ page }) => {
  await start(page, "Compare PDFs", [
    await sampleDoc(),
    await sampleDoc(false, true),
  ]);
  await expect(page.getByRole("status")).toContainText("pixels differ");
  await page.getByText("Highlight changes").click();
  await expect(
    page.getByAltText("Changed pixels highlighted in pink"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Next page" }).click();
  await expect(page.getByRole("status")).toHaveText(
    "No visible differences detected",
  );
});
test("reusable workflows", async ({ page }, info) => {
  await start(page, "Batch workflows", [await sampleDoc(), await sampleDoc()]);
  await page.getByLabel("Rotation").selectOption("90");
  await page.getByLabel("Watermark").fill("TEST");
  await page.getByPlaceholder("Workflow name").fill("Review");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.reload();
  await start(page, "Batch workflows", [await sampleDoc(), await sampleDoc()]);
  await page.getByText("Review", { exact: true }).click();
  await expect(page.getByLabel("Watermark")).toHaveValue("TEST");
  const parts = Object.values(unzipSync(await saveFile(page, info)));
  expect(parts).toHaveLength(2);
  for (const part of parts)
    expect(
      (await PDFDocument.load(part))
        .getPages()
        .map((p) => p.getRotation().angle),
    ).toEqual([90, 180]);
});

test("editor on narrow screens and unsaved edits", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await start(page, "Edit PDF", await sampleDoc());
  await page.locator(".art>svg").click();
  await expect(
    page.locator("svg text").filter({ hasText: "Your text" }),
  ).toHaveCount(1);
  await page.getByRole("button", { name: "Select", exact: true }).click();
  await page.keyboard.press("Control+z");
  await expect(page.locator(".art>svg text")).toHaveCount(0);
  await page.keyboard.press("Control+y");
  await expect(page.locator(".art>svg text")).toHaveCount(1);
  expect(
    await page.locator("body").evaluate((el) => el.scrollWidth),
  ).toBeLessThanOrEqual(390);
  page.once("dialog", (d) => d.dismiss());
  await page.locator(".back").click();
  await expect(page.locator(".art>svg text")).toHaveCount(1);
});
test("a flat PDF has no form fields", async ({ page }) => {
  await start(page, "Fill forms", await sampleDoc());
  await expect(page.getByText(/No supported form fields/)).toBeVisible();
  await expect(page.locator(".controls a")).toHaveCount(0);
});
