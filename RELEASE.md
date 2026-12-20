# Paperkit 0.6.0

Paperkit brings 37 free PDF tools to Windows x64 and desktop browsers. Merge files, sign or redact a document, make a scan searchable, convert Office documents, and produce summaries or editable translations with page references.

## Choose a download

- **Paperkit-0.6.0-Windows-x64.zip** includes the Windows app, browser version, instructions and notices. Extract the entire ZIP before opening Paperkit.exe. The app requires Microsoft Edge WebView2 Runtime. This build is unsigned. If Windows blocks it, use the browser version.
- **Paperkit-0.6.0.html** runs directly in a current version of Microsoft Edge or Chrome. Save it locally, then open it in your browser.
- **SHA256SUMS.txt** lists the checksums of both downloads. In PowerShell, run `Get-FileHash -Algorithm SHA256 .\Paperkit-0.6.0-Windows-x64.zip` and compare the hash with the matching entry.

The source archives are for developers. Use one of the two downloads above to run Paperkit.

## Changes in this release

- Updated the PDF reader and image dependency. Open documents share one PDF worker, and preview memory is released on page changes.
- Improved keyboard navigation, contrast, screen reader labels and focus handling.
- Added download checksums and a clean Windows check of the extracted package.

## Before you start

Documents are processed locally. Translation and English semantic summaries need a one-time model download per pack. Basic summaries and the other tools work without those downloads. Read the [privacy guide](https://github.com/Harsh-9110/PaperKit/blob/v0.6.0/PRIVACY.md).

Use copies of important documents. Review conversions and translations before sharing. PDF/A and redaction create image-only copies. The [guide](https://github.com/Harsh-9110/PaperKit/blob/v0.6.0/README.md) explains tool-specific limits. [Report a problem](https://github.com/Harsh-9110/PaperKit/issues) using synthetic examples without sensitive data.
