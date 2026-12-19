# Paperkit

A free, offline PDF toolkit for Windows and modern desktop browsers. Paperkit is a working name. This repository contains the Phase 1 preview.

## Try it

Open **Paperkit.html** in a current version of Edge or Chrome. The file includes the app, fonts and PDF worker. There is no setup, account or server.

1. Drop a PDF on the home screen and choose a tool. Drop multiple PDFs to merge them or JPG and PNG files to make a PDF.
2. Check the file order, pages or settings. For ranges, enter values such as `1, 3-5`.
3. Run the tool and choose **Save file**. Multiple images or split documents save together as a ZIP. Save before changing tools.

Press **Ctrl K** to search. The star on each tool adds it to Favorites.

## What's working

| Group | Tools |
| --- | --- |
| Organize | Merge, split, rotate, organize, extract and remove pages |
| Optimize | Compression with a lossless rewrite and two image-based settings |
| Convert | JPG or PNG to PDF, PDF to JPG, PDF to PNG, PDF to text |
| Edit | Add text, draw a signature, add a watermark, number pages and crop margins |

### Limits to know before using it

- Work on copies of unsigned, unencrypted files. Changes can invalidate signatures, and page copying can lose links, forms, document outlines and other metadata.
- Edit adds a single text overlay. It does not change existing paragraphs. Added text is limited to the built-in font's Western Latin character set. Sign applies a drawn image. It does not create a certificate signature. Check placement in the exported file.
- Cropping only changes the visible area. It does not remove sensitive information.
- Image-based compression loses selectable text, links, accessibility tags and forms. Some files are already optimized and cannot shrink. The app reports that outcome.
- PDF to text requires selectable text. OCR, password support and Office conversion are planned. See [the roadmap](ROADMAP.md).
- Large files run in memory. Page image rendering has a 32 megapixel and 16,000 pixels per side limit to avoid excessive allocation. Unusual fonts, complex scans and color profiles may render differently. Check output before distributing it.

## Project layout and local builds

Use Node.js 24 and npm. The Windows build also uses the .NET 10 SDK and Microsoft Edge WebView2 Runtime.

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

The Windows x64 build embeds the same HTML in a self-contained .NET WinForms executable. WebView2 serves the embedded resource at a virtual address. The hidden self-test opens a generated document and checks preview and rotation. Exit code 0 means it passed. Unsigned builds can be blocked by Application Control. Use the standalone HTML preview in that case.

- `src/pdf.ts` handles file parsing, page operations, rendering and export.
- `src/catalog.ts` defines the searchable tool list.
- `src/main.tsx` and `src/Workspace.tsx` implement the library and editing workflows.
- `windows/` contains the Windows host and icon.
- `tests/` contains the offline integration tests.

## Privacy and distribution

The app processes document data in memory and has no upload service, analytics, subscription checks or daily limits. It stores favorites and display preferences locally. Saved downloads, browser history, operating system caches and WebView2 profile data can remain on disk. Third-party web component notices are included under Help & shortcuts. The Windows preview archive includes runtime notices.

The project is prepared for a later GitHub push. No publishing credentials or signing keys belong in the repository. Decide on a source license, publisher identity and release name before a public release.
