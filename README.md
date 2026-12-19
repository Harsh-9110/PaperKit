# Paperkit

A free, offline PDF toolkit for Windows and modern desktop browsers. Paperkit is a working name. This is the Phase 4 preview (0.4.0), with 35 local tools.

![Paperkit visual editor showing a sample project brief](docs/editor.png)

### Get a preview build

Open a successful [Check Paperkit run](https://github.com/Harsh-9110/PaperKit/actions/workflows/check.yml) and download **Paperkit-preview** from its artifacts. Extract it first. The standalone HTML works without installing the Windows app. The x64 executable is an unsigned development build.

## Try it

Open **Paperkit.html** in a current version of Edge or Chrome. The file includes the app, fonts, conversion engines, PDF worker, OCR engine and three language packs. There is no setup, account or server.

1. Drop a PDF on the home screen and choose a tool. Drop multiple PDFs to merge them or JPG and PNG files to make a PDF. Drop an Office document or an HTML file to preview it as a PDF.
2. Check the file order, pages or settings. For ranges, enter values such as `1, 3-5`.
3. Run the tool and choose **Save file**. Multiple images or split documents save together as a ZIP. Save before changing tools.

Press **Ctrl K** to search. The star on each tool adds it to Favorites.

## What's working

| Group | Tools |
| --- | --- |
| Organize | Merge, split, rotate, organize, extract and remove pages |
| Optimize | Compression with a lossless rewrite, selective photo optimization and two page rasterization settings |
| Convert | JPG or PNG to PDF, PDF to JPG, PDF to PNG, PDF to text, Word, Excel and PowerPoint in both directions, HTML to PDF, PDF to Markdown and PDF/A-2b |
| Edit | Visual PDF editor, drawn signatures, watermark, page numbering, precise crop, fill forms and compare PDFs |
| Batch | Reusable workflows for rotating, watermarking and numbering groups of PDFs |
| Scans and recovery | Scan to PDF, OCR PDF and Repair PDF |
| Security | Protect PDF, Unlock PDF, Redact PDF and Digital signature |

### Phase 4 guide

![Paperkit preview of a PowerPoint slide converted to PDF](docs/convert.png)

- **Word, Excel and PowerPoint to PDF** — Drop a single DOCX, XLSX or PPTX on the home screen. Legacy DOC, XLS and PPT files have more limited support. Check the preview and any conversion notes before saving. The local [Reamkit](https://github.com/alex-krassavin/reamkit) engine uses bundled Arimo fonts. Line breaks, unsupported characters, charts, formulas, slide effects and page layout may differ from Office. Use unencrypted documents.
- **HTML to PDF** — Open a UTF-8 HTML file to make a readable article with headings, paragraphs, lists, simple tables and embedded base64 PNG or JPEG images. External resources, scripts and most CSS are ignored. This tool does not browse URLs.
- **PDF to Word** — Rebuild layout in DOCX or export editable lines with page breaks. Read through complex columns and tables after conversion.
- **PDF to Excel** — Each selected page becomes one worksheet. Estimate columns from spacing or keep one line per row. Check numbers and alignment. Formula-like text stays literal.
- **PDF to PowerPoint** — Save page images for visual fidelity or editable text boxes for revising the words. The second option omits backgrounds and graphics. Slide dimensions follow the first selected page, with other sizes fitted inside.
- **PDF to Markdown** — Save readable text and structure in UTF-8, optionally with supported embedded images. For scans, run OCR before exporting editable text.
- **PDF to PDF/A** — Create an image-only PDF/A-2b copy at 150 or 240 dpi with an embedded sRGB profile. This removes selectable text, links, forms and signatures. Keep the original. Paperkit does not run a validator on each export. Check archival files separately with [veraPDF](https://docs.verapdf.org/cli/validation/).
- **Compress PDF → Optimize photos** — Re-encode eligible large RGB images as high-quality JPEGs where they shrink. Pixel dimensions, selectable text and vector graphics remain intact. Compression is lossy and may affect screenshots and line art. Images with masks, unusual filters or unsupported color spaces are skipped.

Use **Pages to export** to select a range in any of the new PDF export tools. Leave it empty for all pages.

### Phase 3 guide

![Marking areas for removal on a sample invoice](docs/redact.png)

- **Scan to PDF** — Import JPG or PNG photos and scans. Rotate a page, estimate the skew from horizontal text lines, adjust the angle by hand or apply a grayscale or high-contrast filter. The tool imports files and does not control scanner hardware.
- **OCR PDF** — Select English, French or Spanish and choose a searchable PDF or UTF-8 text. Recognition uses [Tesseract](https://github.com/naptha/tesseract.js-core) on this device. Searchable copies use page images and a transparent Western Latin text layer. Review recognition results, especially for tables, handwriting and low-resolution scans. Use text export for characters missing from the PDF font.
- **Repair PDF** — Rebuild the PDF index, reopen the result and check page rendering. If this fails, image recovery can preserve the appearance of renderable pages. Missing source data cannot be reconstructed.
- **Protect PDF** — Create an AES-256 encrypted copy with a new password. Store that password separately. Paperkit cannot recover a lost password.
- **Unlock PDF** — Supply the current password to export an unprotected copy. Restricted files may require the owner password. Handle the exported copy accordingly.
- **Redact PDF** — Drag a box over each sensitive area and check the margins at high zoom. Export rebuilds all pages at 180 dpi, replacing the selected pixels before embedding the images. This removes original searchable text, links, attachments, original metadata, form structure and signatures. Visible content outside the boxes remains. Check every page before sharing, including the filename.
- **Digital signature** — Select your own P12 or PFX signing key, enter its password and optionally add a reason. [LibPDF](https://github.com/LibPDF-js/core) signs locally. This creates a certificate signature without a visible stamp, remote timestamp or online certificate trust check. Trust depends on the certificate and reader. Use Sign PDF for a drawn mark and apply a certificate signature last.

### Phase 2 guide

- **Edit PDF** — Choose Text and click the page, or drag to draw a line, rectangle, ellipse, highlight or freehand mark. Image inserts a PNG or JPEG. Move a selected object by dragging it, resize with the purple handle and change the layer order in the properties panel. Use the page controls to keep editing the same document.
- **Shortcuts** — Ctrl Z undoes and Ctrl Y redoes while the page has focus. Arrow keys move a selection by one point. Hold Shift for ten. Delete removes it. Undo history lasts for the editing session and retains up to 80 changes.
- **Fill forms** — Complete standard AcroForm text fields, checkboxes, radio groups, dropdowns and list boxes. Check the preview before saving. The fields remain interactive. XFA, password fields and creating new form fields are unsupported.
- **Crop PDF** — Drag each edge or enter independent percentages. Set a page range or apply the margins throughout the file.
- **Compare PDFs** — Select two files from the tool. Step through matched page numbers side by side or highlight changed pixels in pink. Visual comparison is approximate and cannot identify changes to hidden data or realign inserted pages.
- **Batch workflows** — Select one or more PDFs. Combine rotation, watermarking and numbering to create one output PDF per input in a ZIP. Save named settings for reuse on the same device. Saved profiles include the watermark text.

### Limits to know before using it

- Work on copies of unsigned, unencrypted files. Changes can invalidate signatures, and page copying can lose links, forms, document outlines and other metadata.
- Edits are added to the page as new content. Existing paragraphs cannot be rewritten. After export, added objects are no longer separate editor layers. Added text is limited to the built-in font's Western Latin character set. Sign applies a drawn image. It does not create a certificate signature. Check placement in the exported file.
- Cropping only changes the visible area. It does not remove sensitive information.
- Whole-page image compression loses selectable text, links, accessibility tags and forms. Some files are already optimized and cannot shrink. The app reports that outcome.
- PDF to text requires selectable text. Use OCR PDF for scanned images. See [the roadmap](ROADMAP.md).
- Large files run in memory. Page image rendering has a 32 megapixel and 16,000 pixels per side limit to avoid excessive allocation. Unusual fonts, complex scans and color profiles may render differently. Check output before distributing it.

## Project layout and local builds

Use Node.js 24 and npm. The signature integration test uses OpenSSL from Git for Windows or the system PATH. It generates a one-day test key in memory and checks signature integrity and rejection of altered content. The Windows build also uses the .NET 10 SDK and Microsoft Edge WebView2 Runtime.

```shell
npm ci
npm run dev
npm run build
npm test
```

The development server is optional. The release build creates one self-contained file at `dist/index.html`. The Playwright suite uses installed Edge by default and runs the production file offline with generated samples. To use Playwright Chromium, install its browser and set `PAPERKIT_BROWSER=chromium`.

```powershell
npm run windows
$testProcess = Start-Process -FilePath .\release\Paperkit.exe -ArgumentList '--self-test' -WindowStyle Hidden -Wait -PassThru
$testProcess.ExitCode
```

Run `node windows/package.mjs` after a Windows build to gather the executable, standalone HTML, documentation and runtime notices in `release/package`.

The Windows x64 build embeds the same HTML in a self-contained .NET WinForms executable. WebView2 serves the embedded resource at a virtual address. The hidden self-test opens a generated document and checks preview and rotation. Exit code 0 means it passed. Unsigned builds can be blocked by Application Control. Use the standalone HTML preview in that case.

- `src/pdf.ts` handles file parsing, page operations, rendering and export.
- `src/convert.ts`, `src/openXml.ts` and `src/preservation.ts` handle document conversion and archival copies.
- `src/catalog.ts` defines the searchable tool list.
- `src/main.tsx` and `src/Workspace.tsx` implement the library and editing workflows.
- `windows/` contains the Windows host and icon.
- `tests/` contains the offline integration tests.

## Privacy and distribution

The app processes document data in memory and has no upload service, analytics, subscription checks or daily limits. It does not save passwords or signing keys. It stores favorites, display preferences and explicitly saved batch settings locally. Saved downloads, browser history, operating system caches and WebView2 profile data can remain on disk. Third-party web component notices are included under Help & shortcuts. The Windows preview archive includes runtime notices.

Source and tests are pushed to [Harsh-9110/PaperKit](https://github.com/Harsh-9110/PaperKit) at each completed phase. The CI workflow runs the offline tests and packaged Windows self-test and bundles a preview. Publisher identity, release name and source licensing are still open. Keep signing keys out of Git.
