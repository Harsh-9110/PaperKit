# PaperKit · English (United States)

Store copy for PaperKit 0.9.0. The Windows x64 package version is 0.9.0.0.

## Store fields

| Field | Value |
| --- | --- |
| Name | PaperKit |
| Categories | Productivity, Utilities + tools |
| Device | PC, x64 |
| Price | Free, no trial, ads, subscriptions or in-app purchases |
| Requirements | Windows 10 build 19041 or later, Microsoft Edge WebView2 Runtime |
| Privacy policy | https://github.com/Harsh-9110/PaperKit/blob/main/PRIVACY.md |
| Support | https://github.com/Harsh-9110/PaperKit/issues |
| Website | https://github.com/Harsh-9110/PaperKit |
| Search terms | PDF editor, merge, compress, scan, converter, forms, Hindi OCR |

## Short description

Edit, merge, sign and convert PDFs in separate tabs. Make Hindi and English scans searchable offline with 37 free tools for Windows.

## Description

Merge PDFs, fill out a form or make a scan searchable without uploading your files. PaperKit gives you 37 free tools on your PC, with no account, ads, subscriptions or daily limits.

Open several documents in tabs. Switch back to Home to find another tool with Ctrl+K, then return to your edits. When you finish a PDF, send it straight to another tool. For example, you can annotate a report, compress the result and save the final copy once.

Find a page using thumbnails, highlight a sentence, add a note or draw a signature. The editor adds content over the page and leaves existing text in place. You can also split, reorder and rotate pages, compare two versions or save a workflow for repeated tasks.

Read Hindi and English together on the same scan, or recognize French or Spanish. Try scan enhancement for faded pages or 300 dpi for small print. Check recognized words against the scan, correct mistakes and export a searchable PDF or a text file. Corrections leave the visible scan unchanged.

Convert Word documents, Excel spreadsheets, PowerPoint presentations and images to PDF, or export PDF content for editing. Complex layouts can change during conversion. Choose the file name and save location, then open the destination folder or copy the path.

OCR, quick summaries and everyday PDF tools work offline. Translation and English semantic summaries require a one-time download for each optional model. Your documents stay on your device. PaperKit requires Microsoft Edge WebView2 Runtime.

## What's new in this version

PaperKit 0.9.0

- Keep several PDFs open in tabs and switch between them without losing your edits.
- Find a tool on the redesigned Home screen or press Ctrl+K to search.
- Jump between pages with thumbnails in Edit PDF and OCR PDF on larger screens. Only nearby thumbnails load as you scroll.
- Use a finished PDF in another tool without saving and reopening it first.
- Work in light or dark mode with glass effects that respect your system’s motion and transparency preferences.

## Features

- Work on multiple PDFs in tabs and pass a finished PDF directly to another tool.
- Merge, split, compress, rotate and rearrange pages. Use thumbnails to navigate in Edit PDF and OCR PDF.
- Make scans searchable offline in Hindi, English, French or Spanish. Read Hindi and English together on the same page.
- Check recognized words against the scan and correct them before exporting a searchable PDF or text file.
- Add highlights, notes, images and signatures, fill out forms and compare two documents.
- Convert documents, spreadsheets, slides and images to PDF, or export PDF content for editing.
- Summarize or translate selected pages and jump back to the original text.
- Search with Ctrl+K, choose light or dark mode and save the result with your own file name and location.

## Screenshots and captions

1. [01-library.png](screenshots/01-library.png) — Search 37 free tools or drop a file onto Home to get started.
2. [02-editor.png](screenshots/02-editor.png) — Keep PDFs in separate tabs, jump between pages and add highlights or notes.
3. [05-ocr.png](screenshots/05-ocr.png) — Review Hindi and English words against the scan before saving searchable text.
4. [04-conversion.png](screenshots/04-conversion.png) — Preview a presentation, name your PDF and save it or open it in another tool.
5. [03-summary.png](screenshots/03-summary.png) — Select a sentence in the summary to check the original page.
6. [06-dark.png](screenshots/06-dark.png) — Switch the tool library to dark mode.

Use [Listing.png](assets/Listing.png) as the square listing logo.

## Certification notes for Microsoft

PaperKit 0.9.0 is a Windows x64 desktop app that requires Microsoft Edge WebView2 Runtime. All 37 tools are free. No sign-in, test account, subscription, purchase or administrator access is required.

0.9.0 tab and editor test (offline). Open Edit PDF with a two-page document. Highlight text on page 1 and select page 2 in the thumbnail panel on a wide window. Use Home to open another document in a separate tab. Return to the first tab and check the highlight on page 1. Select Export PDF, then Use PDF in another tool and choose Rotate PDF. Verify the exported copy includes the highlight.

1. Open Rotate PDF, choose a local two-page PDF and rotate the pages clockwise. Enter a file name, press Ctrl+S and choose a folder in Save As. Reopen the saved copy. Open folder launches File Explorer at that location. Copy path puts the saved file path on the clipboard.
2. For an offline OCR test, open OCR PDF with a scanned PDF containing printed Hindi and English. Choose Hindi + English, then Recognize text. Under the preview, select Review words. Choose a word, edit it in Correction and select Prepare export. Save a searchable PDF. The visible scan stays unchanged. Verify the correction with PDF to text. Plain text output can use the same corrections.
3. Open Summarize PDF with selectable text. Choose Quick summary and follow a page reference back to the source. These first three tests work offline.
4. Optional translation test. Choose a supported pair and download its pack in Settings while online. Open a text PDF in the source language and translate one page. The installed pack works offline.

The packaged Win32 host uses runFullTrust for Windows Forms, WebView2, user-selected file access, Save As and the optional Explorer action. Documents are processed locally. Optional translation and English semantic summary packs come from Bergamot on Amazon S3 or Hugging Face and its delivery providers. Downloads do not include user files or document text.

## Restricted capability

PaperKit 0.9.0 requires runFullTrust to launch Paperkit.exe, the packaged x64 .NET Windows Forms desktop host. It hosts WebView2, opens user-selected files and uses Windows Save As to write copies. Users can open the saved folder in File Explorer or copy the file path. PDF tabs, editing, OCR and file conversion run locally. Optional model downloads do not send document contents. The app runs as the current user without elevation, services, drivers or background tasks.
