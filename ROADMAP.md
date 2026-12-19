# Paperkit delivery plan

All shipped tools stay free. Each phase should work locally with representative documents before its release. The [iLovePDF tool catalog](https://www.ilovepdf.com/) is a feature reference. Paperkit uses its own interface and branding.

| Phase | Scope | Completion check |
| --- | --- | --- |
| 1 · Local toolkit | 16 working workflows across page management, images, text, compression and simple annotations. Standalone HTML, unsigned Windows x64 preview and local Git repository. | Offline exports and range validation pass in Edge. Native launch and Save As still need validation on a permitted Windows test system. |
| 2 · Editing and forms | Multi-object editor, image and shape annotations, freehand drawing, undo and redo, precise page crop, fillable form support, visual comparison and reusable batch workflows. | Review edited files in independent readers. Round-trip field values, page rotation and appearance. |
| 3 · Scans and document protection | Scan import, deskew, local multilingual OCR, repair, password protection and opening with a supplied password, redaction and certificate-based signing. | Verify text search on real scans, reject wrong passwords, validate signatures independently and check that redacted text, images and hidden content cannot be recovered. |
| 4 · Conversion | Word, Excel and PowerPoint in both directions, HTML to PDF, validated PDF/A, PDF to Markdown and higher-fidelity image compression. | Compare layouts, fonts, tables and slide geometry against agreed samples. Validate PDF/A output with an independent validator. Review redistribution terms and bundle size for local engines. |
| 5 · Local language tools | Optional downloadable language models for summarization and translation with page references and offline use after installation. | Check representative languages, result quality, supported hardware and model redistribution terms. Keep ordinary PDF operations independent of model downloads. |
| 6 · GitHub release | Confirm name, repository owner, visibility and source license. Review dependencies, privacy notes, accessibility, memory use and release assets. Push to GitHub, run CI and tag a verified build. | Rebuild from a clean checkout, test exported files and verify downloads on a clean machine. |
| 7 · Microsoft Store | Confirm publisher and app identity, package the tested Windows build, prepare screenshots, privacy page, support contact, store description and a free listing. | Validate install, update, uninstall, file saving and offline behavior with the signed package. Submit through the publisher account after release approval. |

### Phase 1 verification

The browser suite covers landing page navigation, search, favorites, mobile width, drag and drop, invalid input, every tool and saved outputs. It checks page order and counts, rotation, crop geometry, compression size, ZIP contents, image headers and extracted text. Visual checks cover added text, a drawn signature, watermark, image conversion and numbering on a rotated page.

The local Windows build compiled. Application Control blocked its launch during testing. Native startup, drag and drop and download handling remain unverified. The browser tests exercise the same embedded interface under its production content policy.
