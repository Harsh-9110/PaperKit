# Paperkit

A free, local PDF toolkit for Windows x64 and current desktop versions of Edge and Chrome. Paperkit 0.9.0 includes 37 tools. There are no accounts, paid features or usage quotas.

[Download for Windows](https://github.com/Harsh-9110/PaperKit/releases/download/v0.6.0/Paperkit-0.6.0-Windows-x64.zip) · [Standalone HTML](https://github.com/Harsh-9110/PaperKit/releases/download/v0.6.0/Paperkit-0.6.0.html) · [Checksums](https://github.com/Harsh-9110/PaperKit/releases/download/v0.6.0/SHA256SUMS.txt) · [Release notes](RELEASE.md) · [Privacy](PRIVACY.md)

![Paperkit library with tools and a local file picker](docs/home.png)

### Get Paperkit

The 0.9.0 source adds a Daylight library and Studio workspace with document tabs. Press Ctrl+K to search by tool name or keywords such as `hindi ocr` or `reduce size`. Press Enter to open the top result, or use the arrow keys to browse matches. To try it, use the latest successful [Windows build](https://github.com/Harsh-9110/PaperKit/actions/workflows/check.yml) and download Paperkit-downloads, or build from source. The links above still point to the published 0.6.0 release.

Choose a download from the [0.6.0 release](https://github.com/Harsh-9110/PaperKit/releases/tag/v0.6.0). Extract the Windows ZIP before opening **Paperkit.exe**. The Windows build requires the WebView2 Runtime and is unsigned. If Windows blocks it, use the standalone HTML. Partner Center validated the [0.9.0 Microsoft Store package](store/README.md). The [updated listing and screenshots](store/LISTING.md) are saved as a draft pending submission.

## Working with documents in 0.9.0

Use **Home** or **Ctrl+K** to find another tool while keeping your current tabs open. The **+** button opens files in a new tab. Switching tabs preserves edits and page position during this session. Close individual tabs with **×** to release their documents. Save your work before quitting. Open tabs do not survive a restart.

**Edit PDF** and **OCR PDF** show page thumbnails on wider screens. Only a small group near the visible pages is rendered. The thumbnails show the source PDF. The main canvas shows your edits.

**More tools** opens the original PDF in another tab. To keep your changes, export first, then select **Use PDF in another tool** to pass the processed copy directly to the next tool. This does not save the file to disk.

## Saving in 0.9.0

Edit **File name** after processing. Windows opens **Save As** for every export and shows **Open folder** and **Copy path** after a successful save. Ctrl+S saves a finished export when the Save file button is available. In supported browsers, check **Choose where to save** to open a file picker. This preference stays on your device. Leave it unchecked to use your browser’s download settings.

## Try it

Open **Paperkit-0.9.0.html** from the development build (or **Paperkit.html** inside the ZIP) in a current version of Edge or Chrome. The file includes the app, fonts, conversion engines, PDF worker, OCR engine and three OCR language packs in 0.6.0. The 0.8.0 build adds a fourth pack for Hindi. Translation and semantic summaries use optional one-time downloads. All document processing works offline.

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
| Language | Summarize PDF and Translate PDF |

### Phase 5 guide

![Summary with page references beside a field report](docs/language.png)

1. Open **Language** and select **Summarize PDF** or **Translate PDF**. Choose a document with selectable text. For scanned documents, first create a searchable copy using OCR PDF.
2. Pick a method or language pair. Quick summary works immediately. For a model, choose **Download pack** once with an internet connection. Wait for **Ready offline** before disconnecting.
3. Select pages, or leave the range empty for the entire document. Run the tool and click a page reference beside the result to inspect the original. For translations, choose **Edit** next to the page number to correct wording. Save as PDF, DOCX or UTF-8 text before leaving.
4. To remove a pack, go back to **Settings**, select that pack and use the trash button. The Windows app and the browser store packs separately. Clearing site data or using a different browser profile can require another download.

| Mode | One-time download | What it does |
| --- | ---: | --- |
| Quick summary | None | Scores sentences by recurring terms and reduces repetition |
| Semantic summary | 29.0 MiB | Uses English sentence embeddings to choose central ideas from the selected pages |
| English → Spanish / Spanish → English | 20.3 / 20.8 MiB | Translates selectable text by page |
| English → French / French → English | 24.7 / 25.5 MiB | Translates selectable text by page |

Summaries select original passages, up to the requested sentence count. They can miss important details. Translations are machine-generated reading copies. The result retains source page references and omits images, table layout and typesetting. Review names, numbers, technical terms and multi-column reading order. Pages with no text are flagged. Try a smaller page range for large files. The CPU handles both tools locally.

#### Optional model downloads

Paperkit requests only the files listed in `src/models.json` when you choose to download a pack. The provider receives a request for the selected pack, including your IP address. No file content, page numbers or document names are sent. Each pack is verified against pinned sizes and SHA-256 checksums before installation and again on use. Only the model data is stored in IndexedDB. Existing tools need no model downloads.

[MinishLab Potion 8M](https://huggingface.co/minishlab/potion-base-8M) supplies the optional English embedding table and vocabulary via Hugging Face. [Bergamot](https://github.com/browsermt/bergamot-translator) supplies translation resources via its [model registry](https://bergamot.s3.amazonaws.com/models/index.json). The repository and preview packages exclude all five sets of weights. The [MPL-2.0 license](docs/Bergamot-LICENSE.txt) covers the bundled Bergamot runtime. The [upstream npm package](https://www.npmjs.com/package/@browsermt/bergamot-translator/v/0.4.9) supplies the worker and WebAssembly binary. See `vite.config.js` for the two changes to load the worker assets from the embedded app.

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
- **OCR PDF** — Choose Hindi (हिन्दी), English, French, Spanish or Hindi + English in 0.9.0. All four [Tesseract](https://github.com/naptha/tesseract.js-core) models are bundled. Export UTF-8 text or a searchable copy with a Unicode text layer over each page image. Auto retries low-confidence pages with local sharpening. Use Blurry or faded to always compare two passes, or Clear for a single pass. Standard resolution uses 200 dpi. Try 300 dpi for fine print on a high-resolution scan. Pages over 12 megapixels use the original pass to limit memory. Check numbers, decimal points and names, especially on faint or handwritten pages.
- **Review words** — Select a word below the preview or use Next uncertain. Correct the highlighted word and choose Prepare export. Corrections change the searchable layer and plain text only. They cannot redact or alter the original page image. Switch between PDF and TXT without repeating recognition. Changing language, resolution, page range or scan quality starts a fresh reading.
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
- Large files run in memory. Image import and page rendering have a 32 megapixel and 16,000 pixels per side limit to avoid excessive allocation. Unusual fonts, complex scans and color profiles may render differently. Check output before distributing it.

## Project layout and local builds

Use Node.js 24 and npm. The signature integration test uses OpenSSL from Git for Windows or the system PATH. It generates a one-day test key in memory and checks signature integrity and rejection of altered content. The Windows build also uses the .NET 10 SDK and Microsoft Edge WebView2 Runtime.

```shell
npm ci
npm run dev
npm run build
npm test
```

For the optional live model tests, run the following in PowerShell after building. This downloads about 120 MiB in temporary browser contexts.

```powershell
$env:PAPERKIT_MODELS='live'
npm test -- tests/phase5.spec.js
Remove-Item Env:PAPERKIT_MODELS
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
- `src/language.ts`, `src/translate.ts` and `src/packs.ts` handle sentence selection, translation and model installation.
- `src/catalog.ts` defines the searchable tool list.
- `src/main.tsx` and `src/Workspace.tsx` implement the library and editing workflows.
- `windows/` contains the Windows host and icon.
- `tests/` contains the offline integration tests.

## Privacy and distribution

The app processes document data in memory and has no upload service, analytics, subscription checks or daily limits. It does not save passwords or signing keys. It stores favorites, display preferences and explicitly saved batch settings locally. Saved downloads, browser history, operating system caches and WebView2 profile data can remain on disk. Third-party web component notices are included under Help & shortcuts. The Windows archive includes runtime notices.

The original source is published for viewing. No open-source license has been granted for the original code. Bundled third-party components retain their own licenses. See Help & shortcuts for their notices. Do not include credentials, signing keys or real personal documents in contributions or issue reports.

### Release checks

- Run `npm audit` and `dotnet list windows/Paperkit.csproj package --vulnerable --include-transitive` to check the installed dependency set. The locked PDF.js worker is bundled locally as a classic worker so offline file URLs do not need a module fetch. The image-size override pins a patched version for PptxGenJS, which excludes this Node-only helper in the browser.
- The offline suite includes automated WCAG A and AA checks on the library in both themes, dialogs and a PDF workspace. It exercises keyboard focus and repeated document cleanup. These checks cover selected screens. The drawing, signing and redaction surfaces still rely on pointer interaction.
- Run `node windows/release.mjs` after packaging. The versioned ZIP, standalone HTML, SHA-256 file and release notes go into `release/assets/v0.6.0/`. A clean Windows runner downloads the artifact, checks both files, compares the bundled HTML, checks the embedded commit and runs the extracted executable's self-test without a checkout.
- A matching version tag pushed to this repository publishes the verified assets to GitHub Releases. Only the publishing job has permission to write repository contents. It fetches the public assets again to check the downloaded bytes. Branch builds do not publish releases.
