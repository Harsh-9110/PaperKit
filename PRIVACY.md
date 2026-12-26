# Paperkit privacy guide

Applies to the Windows x64 app and the standalone HTML file for Paperkit 0.6.0 through 0.9.0.

## Documents and credentials

Paperkit reads the files you choose and processes them on this device. It has no account system, upload service, advertising or usage analytics. It does not intentionally store PDF passwords, signing passwords, signing keys or the text of your documents. The app uses memory for open tabs, documents, previews, OCR corrections and results.

The Home tab keeps documents in memory. Close a document tab to release it. Tabs and file names are not saved in a recent documents list.

Save to a local folder if you want to avoid automatic cloud syncing. Your downloads, browser history, temporary files, operating system caches, backups and the WebView2 profile can remain on disk. Closing Paperkit is not secure erasure.

## Optional language packs

Quick summaries, OCR and the regular PDF tools work without network access. **Download pack** contacts Bergamot on Amazon S3 for translation or Hugging Face and its delivery services for the English semantic model. Requests identify the chosen pack and expose normal network information such as your IP address to the host. Paperkit omits credentials and the referrer from these requests. The file, its name and document text are not included.

The app verifies pack data against a built-in list of checksums. Model files stay in the local browser profile in IndexedDB. They can be used offline. The Windows app and your browser use separate profiles. The installed languages panel for the selected method or language pair has a **Remove pack** button. Removing a pack does not delete exported translations.

## Settings and data removal

Favorites, appearance, the folder prompt preference, sort order and explicitly saved batch profiles use local storage. Saved profiles include any watermark text you enter. Avoid putting sensitive information in a reusable profile. Remove saved profiles in Batch workflows and delete unwanted exports from the folder where you saved them.

Clearing the app's browser storage also removes saved preferences and installed packs. The Windows app keeps its WebView2 profile under `%LOCALAPPDATA%\Paperkit\Browser`. Windows can redirect this folder into private app storage for an MSIX installation. Close Paperkit before managing that profile. Clearing the profile resets the app, including its packs and saved workflows.

## Support

[GitHub issues](https://github.com/Harsh-9110/PaperKit/issues) are public. Avoid posting real documents, personal data, passwords or signing files. A short description with a synthetic example is usually enough.
