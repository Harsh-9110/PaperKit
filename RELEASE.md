# Paperkit 0.9.0

Paperkit brings 37 free PDF tools to Windows x64 and desktop browsers. Merge files, sign or redact a document, make a scan searchable, convert Office documents, and produce summaries or editable translations with page references.

## Choose a download

- **Paperkit-0.9.0-Windows-x64.zip** includes the Windows app, browser version, instructions and notices. Extract the entire ZIP before opening Paperkit.exe. The app requires Microsoft Edge WebView2 Runtime. This build is unsigned. If Windows blocks it, use the browser version.
- **Paperkit-0.9.0.html** runs directly in a current version of Microsoft Edge or Chrome. Save it locally, then open it in your browser.
- **SHA256SUMS.txt** lists the checksums of both downloads. In PowerShell, run `Get-FileHash -Algorithm SHA256 .\Paperkit-0.9.0-Windows-x64.zip` and compare the hash with the matching entry.

The source archives are for developers. Use one of the two downloads above to run Paperkit.

## Changes in this release

- Use Home and the + button to work on several documents in separate tabs. Close a tab to release its document.
- The Daylight library uses compact cards. Edit PDF and OCR PDF add a Studio page navigator on larger screens.
- Choose Use PDF in another tool after processing to pass the result to a new tab without a disk round trip.
- Static glass reflections and a small toolbar blur follow the system's motion and transparency settings.

## Also included since 0.6.0

- Read Hindi and English together. Select 300 dpi for small print, review uncertain words beside the scan and correct the search layer before saving. Export PDF and text from the same reading.
- Scan straightening runs in a worker. Moving the fine rotation slider quickly skips intermediate previews.
- Ctrl+S saves a finished file. Windows adds Copy path beside Open folder. Supported browsers remember the folder prompt preference.
- Find tools using several keywords, Hindi OCR terms and keyboard navigation. Returning to the library keeps your query.
- Switch between recent document previews without rendering each page again. Rapid page changes cancel outdated renders.
- The search header uses a glass effect on supported systems. Motion and transparency follow your accessibility preferences.
- Rename finished exports, pick a destination and open the saved folder on Windows. Supported desktop browsers offer an optional location picker.
- Added offline Hindi OCR with a searchable Unicode text layer and UTF-8 text export.
- Added automatic retries for uncertain scans and manual controls for blurry or clean pages. Check decimal points and small text against the scan.
- Moved model decompression and image sharpening into a background worker.

## Before you start

Documents are processed locally. Translation and English semantic summaries need a one-time model download per pack. Basic summaries and the other tools work without those downloads. Read the [privacy guide](https://github.com/Harsh-9110/PaperKit/blob/main/PRIVACY.md).

Use copies of important documents. Review conversions and translations before sharing. PDF/A and redaction create image-only copies. The [guide](https://github.com/Harsh-9110/PaperKit/blob/main/README.md) explains tool-specific limits. [Report a problem](https://github.com/Harsh-9110/PaperKit/issues) using synthetic examples without sensitive data.
