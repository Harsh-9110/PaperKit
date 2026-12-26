# Paperkit delivery plan

All shipped tools stay free. Each phase should work locally with representative documents before its release. The [iLovePDF tool catalog](https://www.ilovepdf.com/) is a feature reference. Paperkit uses its own interface and branding.

| Phase | Scope | Completion check |
| --- | --- | --- |
| 1 · Local toolkit | 16 working workflows across page management, images, text, compression and simple annotations. Standalone HTML, unsigned Windows x64 preview and local Git repository. | Offline exports and range validation pass in Edge. The packaged Windows self-test passed in GitHub Actions. Interactive Save As still needs manual validation. |
| 2 · Editing and forms (implemented) | Multi-object editor, image and shape annotations, freehand drawing, undo and redo, precise page crop, fillable form support, visual comparison and reusable batch workflows. | Offline integration tests and independent PDF rendering cover edited pages, rotation, crop boxes and interactive field values and appearances. |
| 3 · Scans and document protection (implemented) | Scan import, deskew, local multilingual OCR, repair, password protection and opening with a supplied password, redaction and certificate-based signing. | Verify text search on real scans, reject wrong passwords, validate signatures independently and check that redacted text, images and hidden content cannot be recovered. |
| 4 · Conversion (implemented) | Word, Excel and PowerPoint in both directions, HTML to PDF, image-only PDF/A-2b, PDF to Markdown and higher-fidelity image compression. | Compare layouts, fonts, tables and slide geometry against agreed samples. Validate PDF/A output with an independent validator. Review redistribution terms and bundle size for local engines. |
| 5 · Local language tools (implemented) | Optional downloadable language models for summarization and translation with page references and offline use after installation. | Check representative languages, result quality, supported hardware and model redistribution terms. Keep ordinary PDF operations independent of model downloads. |
| 6 · GitHub release (implemented) | Keep the Paperkit name and current source rights. Review dependencies, privacy notes, accessibility, memory use and release assets. Promote the verified preview to a tagged GitHub release. | Rebuild from a clean checkout, test exported files and verify downloads on a clean machine. |
| 7 · Microsoft Store (Store package built) | Confirm publisher and app identity, package the tested Windows build, prepare screenshots, privacy page, support contact, store description and a free listing. | Validate install, update, uninstall, file saving and offline behavior with the signed package. Submit through the publisher account after release approval. |

### 0.9.0 verification

The desktop test suite exercises independent undo histories, unsaved edits in background tabs, tool-to-tool PDF handoff, thumbnail navigation on a 100-page file and compact layouts. Windows activation checks explicitly select the workspace file picker. Test large files on target hardware before making performance claims. Each open tab retains its current document and results in memory.

### 0.8.0 verification

The offline suite covers a mixed Hindi and English scan, Unicode text extraction, corrections reused in PDF and TXT, blurry pages, scan straightening and keyboard saving. The clean Windows check saves a rotated document, triggers Open folder and checks the directory passed to Explorer. Verify the visible Explorer window and Save As dialog interactively before distribution.

### Phase 7 verification

The [Store guide](store/README.md) covers packaging the pinned 0.6.0 release, assigning the publisher identity, testing the signed app and submitting the [free listing](store/LISTING.md). The MSIX was packed, unpacked and checked against the source files. Edge saved and reopened a rotated PDF offline. The [signed development MSIX check](https://github.com/Harsh-9110/PaperKit/actions/runs/50577742633) passed installation, launch, PDF rotation, upgrade and removal on a fresh Windows runner. The PaperKit Store package matches the locally supplied identity. Partner Center validation, interactive Windows file checks, certification and Store distribution are still pending.

### Phase 6 verification

The release name is **Paperkit 0.6.0**. Existing source rights are unchanged. There is no new open-source license. The [release notes](RELEASE.md) cover installation and the [privacy guide](PRIVACY.md) explains optional network access, data retention and pack removal.

The release updates PDF.js and the nested image-size dependency. Accessibility checks cover keyboard return focus, navigation on narrow screens, dialog names and contrast. Tests open multiple documents on one shared PDF worker and verify that leaving a tool releases preview URLs and terminates the final worker. Large exports still hold results in memory.

The workflow builds from a fresh checkout, runs the offline suite, verifies the downloaded archive and exercises the extracted Windows app on a second runner. Tagged releases include a Windows x64 ZIP, standalone HTML and SHA-256 checksums. Interactive Windows file saving and signed Store installation still require manual validation in Phase 7.

### Phase 5 verification

Added a quick extractive summary, an optional English semantic summary and four translation directions between English and Spanish or French. Both tools link results to the original pages and export reading copies as PDF, DOCX or TXT.

Offline tests exercise references, page ranges, scans, output files, cancellation and rejection of incorrect model bytes. The opt-in live suite downloads and installs all five packs in separate Edge contexts, reloads offline, checks expected words or numbers in the results and removes each pack. It ran on x64 Windows with 16 GB RAM using CPU inference. Minimum hardware requirements remain unmeasured. The samples cover short reports and simple sentences. Machine translation can still make mistakes.

The [Potion model card](https://huggingface.co/minishlab/potion-base-8M) lists MIT. The [Bergamot runtime](https://github.com/browsermt/bergamot-translator) uses MPL-2.0. Translation data comes directly from the upstream registry. We ship the runtime and a file manifest, with no model weights. Review each model's redistribution terms before any future bundling. The standalone HTML now occupies about 27 MB.

### Phase 4 verification

Nine conversion tools bring the total to 35. The offline suite uses synthetic Word, Excel and PowerPoint fixtures, a local HTML article and generated PDFs. It checks text, slide geometry, worksheet cells, embedded images, page selection, invalid inputs and preservation of text during photo compression. The fixtures were created with python-docx, openpyxl and python-pptx. The same libraries independently reopened the generated Office exports. Poppler rendered the sample PDFs for visual inspection.

Both sample image-only exports passed veraPDF 1.30.4 under the PDF/A-2b profile. To repeat the check, run the browser tests and pass each `test-results/phase4-*/sample-PDF-A-2b.pdf` file to `verapdf --format text --flavour 2b`. This covers a rotated page and selected-page export at the two supported resolutions. Other documents require separate validation.

The self-contained HTML is about 20 MB, including local conversion libraries, fonts and OCR data. The Help panel includes third-party notices. The bundled sRGB profile was generated with Little CMS via Pillow. The first release still needs the dependency and distribution review in Phase 6.

### Phase 3 verification

The seven new tools cover scan import, deskew, local OCR, PDF recovery, password protection and removal with supplied credentials, pixel redaction and PKCS#12 signing. Supported OCR languages are English, French and Spanish. The HTML bundle includes the models.

The automated checks use generated samples. They inspect the repaired cross-reference pointer, check wrong-password handling and compare the embedded pixels in redacted areas on upright and rotated pages. OpenSSL verifies a signature made with an ephemeral certificate and rejects a modified message. That test covers signature integrity. Certificate trust must be assessed separately. Additional local checks used a [Tesseract test scan](https://github.com/tesseract-ocr/test/blob/main/testing/phototest.tif), pypdf in strict mode and Poppler rendering.

### Phase 2 verification

[GitHub](https://github.com/Harsh-9110/PaperKit) now receives the completed source, tests, documentation and Windows workflow at each phase. CI packages a downloadable preview after verification. Release and Store publication follow in Phases 6 and 7.

Added tests for editor history, text, shape and image placement, independent page margins, AcroForm fields, visual comparisons and workflow persistence. Poppler rendering and pypdf inspection verified the exported examples including text, checkbox, dropdown, radio and list widgets. The editor adds content to pages and does not rewrite existing text. Batch actions currently include rotation, watermarking and page numbers.

### Phase 1 verification

The browser suite covers landing page navigation, search, favorites, mobile width, drag and drop, invalid input, every tool and saved outputs. It checks page order and counts, rotation, crop geometry, compression size, ZIP contents, image headers and extracted text. Visual checks cover added text, a drawn signature, watermark, image conversion and numbering on a rotated page.

The local Windows build compiled. Application Control blocked its launch during testing. A Windows runner in GitHub Actions subsequently verified packaged startup, the embedded interface and PDF rotation. Interactive drag and drop and saving through the native shell still need manual testing. The browser tests exercise the same embedded interface under its production content policy.
