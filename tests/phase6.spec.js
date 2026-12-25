import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { PDFDocument } from "pdf-lib";

const app = new URL("../dist/index.html", import.meta.url).href;
async function sample() {
  const pdf = await PDFDocument.create();
  for (let n = 1; n <= 4; n++)
    pdf.addPage([420, 560]).drawText("Release check " + n, { x: 26, y: 480 });
  return {
    name: "check.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await pdf.save()),
  };
}
test.beforeEach(async ({ page }) => {
  page.on("pageerror", (e) => console.error(e.message.slice(0, 180)));
  await page.goto(app);
  await expect(page.locator("article")).toHaveCount(37);
});

test("accessibility checks for the library, help and document workspace", async ({
  page,
}, info) => {
  await page.addScriptTag({
    content: await readFile("node_modules/axe-core/axe.min.js", "utf8"),
  });
  async function check() {
    const results = await page.evaluate(async () => {
      const { violations } = await window.axe.run({
        runOnly: {
          type: "tag",
          values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"],
        },
      });
      return violations.map((v) => [
        v.id,
        v.nodes.slice(0, 3).map((n) => [n.target, n.failureSummary]),
      ]);
    });
    expect.soft(results).toEqual([]);
  }
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: info.outputPath("home.png") });
  await check();
  const help = page.getByRole("button", { name: "Help & shortcuts" });
  await help.click();
  await expect(
    page.getByRole("dialog", { name: "Help & shortcuts" }),
  ).toBeVisible();
  await check();
  await page.keyboard.press("Escape");
  await expect(help).toBeFocused();
  await page.getByLabel("Dark mode").click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await check();
  await page.locator(".hero input").setInputFiles(await sample());
  await expect(
    page.getByRole("dialog", { name: "Choose a tool" }),
  ).toBeVisible();
  await check();
  await page
    .locator(".picker button")
    .filter({ hasText: "Rotate PDF" })
    .click();
  await expect(page.locator(".preview img").first()).toBeVisible();
  await check();
});

test("keyboard users can open a tool, return and use narrow navigation", async ({
  page,
}) => {
  await page.keyboard.press("Control+k");
  await page.keyboard.type("Merge PDF");
  const card = page.locator(".card").first();
  await card.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".toolTitle h1")).toBeFocused();
  await page.locator(".workspace .back").focus();
  await page.keyboard.press("Enter");
  await expect(card).toBeFocused();
  await page.setViewportSize({ width: 390, height: 820 });
  const toggle = page.getByRole("button", { name: "Navigation", exact: true });
  await toggle.click();
  await expect(page.locator(".brand")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(toggle).toBeFocused();
});

test("preview buffers and document workers are released on tool exit", async ({
  page,
}) => {
  const data = await sample();
  for (let n = 0; n < 3; n++) {
    await page.locator(".card").getByText("Crop PDF", { exact: true }).click();
    await page.locator(".workspace > input").setInputFiles(data);
    const img = page.getByAltText("Crop preview");
    await expect(img).toBeVisible();
    await expect.poll(() => page.workers().length).toBeGreaterThan(0);
    const old = await img.getAttribute("src");
    expect(old).toMatch(/^blob:/);
    await page.getByLabel("Next page").click();
    await expect(img).not.toHaveAttribute("src", old);
    await expect(img).toBeVisible();
    await page.locator(".back").click();
    await expect.poll(() => page.workers().length).toBe(0);
    expect(
      await page.evaluate(
        (url) =>
          new Promise((resolve) => {
            const image = new Image();
            image.onerror = () => resolve(false);
            image.onload = () => resolve(true);
            image.src = url;
          }),
        old,
      ),
    ).toBe(false);
  }
  await page
    .locator(".hero input")
    .setInputFiles([data, { ...data, name: "second.pdf" }]);
  await expect(page.locator(".file")).toHaveCount(2);
  await expect.poll(() => page.workers().length).toBe(1);
  await page.locator(".back").click();
  await expect.poll(() => page.workers().length).toBe(0);
});

test("rank tools across words, open by keyboard and keep the query on return", async ({
  page,
}) => {
  const field = page.getByLabel("Search tools");
  await page.getByRole("button", { name: "Focus search" }).click();
  await expect(field).toBeFocused();
  await field.fill("  pdf  to word ");
  await expect(page.locator(".card h4").first()).toHaveText("PDF to Word");
  await field.fill("हिंदी ocr");
  await expect(page.locator(".card")).toHaveCount(1);
  await field.press("ArrowDown");
  await expect(page.locator(".card")).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(field).toBeFocused();
  await field.press("Enter");
  await expect(page.locator(".toolTitle h1")).toHaveText("OCR PDF");
  await page.locator(".back").click();
  await expect(field).toHaveValue("हिंदी ocr");
  await page.getByRole("button", { name: "Clear search" }).click();
  await expect(field).toBeFocused();
  await expect(page.locator("article")).toHaveCount(37);
});
test("revisiting a recent preview skips a second canvas encoding", async ({
  page,
}) => {
  await page.evaluate(() => {
    const original = HTMLCanvasElement.prototype.toBlob;
    window.countPreviews = 0;
    HTMLCanvasElement.prototype.toBlob = function (...args) {
      window.countPreviews++;
      return original.apply(this, args);
    };
  });
  await page.locator(".card").getByText("Crop PDF", { exact: true }).click();
  await page.locator(".workspace > input").setInputFiles(await sample());
  const preview = page.getByAltText("Crop preview");
  await expect(preview).toBeVisible();
  await page.getByLabel("Next page").click();
  await expect(preview).toBeVisible();
  const count = await page.evaluate(() => window.countPreviews);
  expect(count).toBeGreaterThanOrEqual(2);
  await page.getByLabel("Previous page").click();
  await expect(preview).toBeVisible();
  expect(await page.evaluate(() => window.countPreviews)).toBe(count);
});
