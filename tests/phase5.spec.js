import { test, expect } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import { readFile } from "node:fs/promises";
import { unzipSync, strFromU8 } from "fflate";
import { fixture } from "./coastal.js";
const app = new URL("../dist/index.html", import.meta.url).href;

async function open(page, summary = true, language) {
  await page.goto(app);
  await page
    .locator(".card")
    .getByText(summary ? "Summarize PDF" : "Translate PDF", { exact: true })
    .click();
  await page
    .locator(".workspace > input[type=file]")
    .setInputFiles(await fixture(language));
}
test.beforeEach(async ({ page }) => {
  page.on("pageerror", (e) => console.error(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 170));
  });
  await page.addInitScript(() => {
    window.violations = [];
    document.addEventListener("securitypolicyviolation", (e) =>
      window.violations.push(e.violatedDirective),
    );
  });
});
test.afterEach(async ({ page }) =>
  expect(await page.evaluate(() => window.violations)).toEqual([]),
);

async function save(page, info, label) {
  const wait = page.waitForEvent("download");
  await page.getByRole("button", { name: label, exact: true }).click();
  const file = await wait;
  const path = info.outputPath(file.suggestedFilename());
  await file.saveAs(path);
  return readFile(path);
}
test("quick summary has clickable page references and three export formats", async ({
  page,
}, info) => {
  const network = [];
  page.on("request", (r) => {
    if (/^https?:/.test(r.url())) network.push(r.url());
  });
  await open(page);
  await page.getByLabel("Maximum sentences").selectOption("3");
  await page.getByRole("button", { name: "Summarize", exact: true }).click();
  await expect(page.locator(".sourcePage")).toHaveCount(3);
  await expect(page.locator(".advice")).toContainText("pages 3");
  await expect(page.locator(".reading")).not.toContainText("FIELD");
  await page
    .locator(".sourcePage")
    .filter({ hasText: "Page 2" })
    .first()
    .click();
  await expect(page.getByAltText("Preview page 2")).toBeVisible();
  const txt = await save(page, info, "TXT");
  expect(txt.toString()).toContain("Page 2");
  expect(txt.toString()).toContain("No text on pages 3");
  const word = unzipSync(await save(page, info, "DOCX"));
  expect(strFromU8(word["word/document.xml"])).toContain("Page 2");
  expect(
    (await PDFDocument.load(await save(page, info, "Save PDF"))).getPageCount(),
  ).toBeGreaterThan(0);
  await page.getByText("Settings", { exact: true }).click();
  await page.getByLabel("Pages", { exact: true }).fill("2");
  await page.getByRole("button", { name: "Summarize", exact: true }).click();
  await expect(page.locator(".reading")).not.toContainText("240 trees");
  await expect(page.locator(".sourcePage").first()).toHaveText("Page 2");
  expect(network).toEqual([]);
});
test("empty scans and page range errors can be corrected", async ({ page }) => {
  await open(page);
  const run = page.getByRole("button", { name: "Summarize", exact: true });
  await page.getByLabel("Pages", { exact: true }).fill("4");
  await run.click();
  await expect(page.getByRole("alert")).toContainText("ranges");
  await page.getByLabel("Pages", { exact: true }).fill("3");
  await run.click();
  await expect(page.getByRole("alert")).toContainText("OCR PDF");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByLabel("Pages", { exact: true }).fill("1");
  await run.click();
  await expect(page.locator(".reading")).toBeVisible();
  expect(
    await page.locator("body").evaluate((el) => el.scrollWidth),
  ).toBeLessThanOrEqual(390);
});
test("model install is explicit and rejects damaged downloads", async ({
  page,
}) => {
  let requests = 0;
  await page.route("https://bergamot.s3.amazonaws.com/**", async (r) => {
    requests++;
    await r.fulfill({
      headers: { "Access-Control-Allow-Origin": "*" },
      body: Buffer.alloc(17140755),
    });
  });
  await open(page, false);
  expect(requests).toBe(0);
  await page.getByText("Download pack").click();
  await expect(page.getByRole("alert")).toContainText("verification failed");
  expect(requests).toBe(1);
  await expect(page.getByText("Download pack")).toBeVisible();
});
test("cancel a pending download without installing a partial pack", async ({
  page,
}) => {
  await page.route("https://bergamot.s3.amazonaws.com/**", async (r) => {
    await new Promise((resolve) => setTimeout(resolve, 1200));
    await r.abort().catch(() => {});
  });
  await open(page, false);
  await page.getByText("Download pack").click();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByText("Download pack")).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
});

if (process.env.PAPERKIT_MODELS === "live") {
  for (const [pair, term] of [
    ["enes", /árboles/i],
    ["esen", /garden/i],
    ["enfr", /arbres/i],
    ["fren", /garden/i],
    ["potion", /trees|water quality/i],
  ]) {
    test(
      "real model " + pair + " installs and runs on offline restart",
      async ({ page, context }, info) => {
        test.setTimeout(160000);
        const summary = pair === "potion";
        const select = async () => {
          await open(page, summary, summary ? "en" : pair.slice(0, 2));
          await page
            .getByLabel(summary ? "Summary method" : "Language pair")
            .selectOption(pair);
        };
        await select();
        await context.setOffline(false);
        await page.getByText("Download pack").click();
        await expect(
          page.locator(".pack .icon, .language .error").first(),
        ).toBeVisible({ timeout: 120000 });
        expect(
          await page.locator(".language .error").allTextContents(),
        ).toEqual([]);
        await context.setOffline(true);
        const requests = [];
        page.on("request", (r) => {
          if (/^https?:/.test(r.url())) requests.push(r.url());
        });
        await page.goto("about:blank");
        await select();
        await expect(page.getByText(/Ready offline/)).toBeVisible();
        await page
          .getByLabel("Pages", { exact: true })
          .fill(summary ? "1-2" : "1");
        await page
          .getByRole("button", {
            name: summary ? "Summarize" : "Translate",
            exact: true,
          })
          .click();
        await expect(
          page.locator(".reading, .language .error").first(),
        ).toBeVisible({ timeout: 30000 });
        expect(
          await page.locator(".language .error").allTextContents(),
        ).toEqual([]);
        await expect(page.locator(".reading")).toContainText(term);
        if (summary)
          await expect(page.locator(".reading")).not.toContainText("FIELD");
        if (pair === "enes" || pair === "enfr")
          await expect(page.locator(".reading")).toContainText("240");
        await expect(page.getByAltText("Preview page 1")).toBeVisible();
        await page.screenshot({
          path: info.outputPath(pair + ".png"),
          fullPage: true,
        });
        if (!summary) {
          await page.getByLabel("Edit page 1", { exact: true }).click();
          const editor = page.getByLabel("Translation for page 1");
          await editor.fill((await editor.inputValue()) + "\nReviewed copy");
          await page.getByLabel("Finish editing page 1").click();
        }
        const text = await save(page, info, "TXT");
        if (!summary) expect(text.toString()).toContain("Reviewed copy");
        await save(page, info, "Save PDF");
        await page.getByText("Settings", { exact: true }).click();
        await page.getByLabel("Remove pack").click();
        await expect(page.getByText("Download pack")).toBeVisible();
        expect(requests).toEqual([]);
      },
    );
  }
}
