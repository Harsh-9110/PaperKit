import { test, expect } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
const app = new URL("../dist/index.html", import.meta.url).href;
async function ready(page) {
  const doc = await PDFDocument.create();
  doc.addPage([320, 480]).drawText("Local export");
  await page.goto(app);
  await page.locator(".card").getByText("Rotate PDF", { exact: true }).click();
  await page.locator(".workspace > input").setInputFiles({
    name: "paper.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await doc.save()),
  });
  await page.locator(".controls button.primary").click();
  await expect(page.locator(".done a")).toBeVisible();
}
test("rename a finished export without losing its extension", async ({
  page,
}) => {
  await ready(page);
  const name = page.getByLabel("File name");
  const save = page.locator(".done a");
  await name.fill("  ");
  await expect(save).toHaveAttribute("aria-disabled", "true");
  await name.fill("CON");
  await expect(save).toHaveAttribute("download", "_CON.pdf");
  await name.fill("नई: रिपोर्ट.pdf");
  const promise = page.waitForEvent("download");
  await save.click();
  expect((await promise).suggestedFilename()).toBe("नई_ रिपोर्ट.pdf");
});
test("Save As supports cancellation and retry without a second download", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.attempts = [];
    window.showSaveFilePicker = async ({ suggestedName }) => {
      window.attempts.push(suggestedName);
      if (window.attempts.length === 1)
        throw new DOMException("Canceled", "AbortError");
      return {
        name: suggestedName,
        createWritable: async () => ({
          write: async (blob) => {
            window.header = await blob.slice(0, 5).text();
          },
          close: async () => {
            window.closedFile = true;
          },
        }),
      };
    };
  });
  let downloads = 0;
  page.on("download", () => downloads++);
  await ready(page);
  await page.getByLabel("File name").fill("My report");
  await page.getByLabel("Choose where to save").check();
  const save = page.locator(".done a");
  await save.click();
  await expect(page.getByText("Save canceled.")).toBeVisible();
  await save.click();
  await expect(page.getByText("Saved My report.pdf")).toBeVisible();
  expect(
    await page.evaluate(() => [
      window.header,
      window.closedFile,
      ...window.attempts,
    ]),
  ).toEqual(["%PDF-", true, "My report.pdf", "My report.pdf"]);
  expect(downloads).toBe(0);
});
test("Ctrl+S uses the current name and remembers the folder prompt without storing the filename", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.showSaveFilePicker = async ({ suggestedName }) => {
      window.requested = suggestedName;
      throw new DOMException("Canceled", "AbortError");
    };
  });
  await ready(page);
  await page.getByLabel("Choose where to save").check();
  await page.getByLabel("File name").fill("Private file 174");
  await page.keyboard.press("Control+s");
  await expect(page.getByText("Save canceled.")).toBeVisible();
  expect(await page.evaluate(() => window.requested)).toBe(
    "Private file 174.pdf",
  );
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(
    "Private file 174",
  );
  await ready(page);
  await expect(page.getByLabel("Choose where to save")).toBeChecked();
});
