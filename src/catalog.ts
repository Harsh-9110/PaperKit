export const catalog = [
  [
    "merge",
    "Merge PDF",
    "Combine multiple PDFs into one file.",
    "Organize",
    "purple",
  ],
  [
    "split",
    "Split PDF",
    "Separate a PDF into smaller files.",
    "Organize",
    "orange",
  ],
  [
    "compress",
    "Compress PDF",
    "Reduce the file size of a PDF.",
    "Optimize",
    "green",
  ],
  ["jpg", "PDF to JPG", "Convert PDF pages to JPG images.", "Convert", "blue"],
  [
    "images",
    "Images to PDF",
    "Turn JPG and PNG images into a PDF.",
    "Convert",
    "pink",
  ],
  [
    "edit",
    "Edit PDF",
    "Add text, images, drawings and shapes.",
    "Edit",
    "indigo",
  ],
  ["sign", "Sign PDF", "Draw and place your signature.", "Edit", "green"],
  [
    "rotate",
    "Rotate PDF",
    "Turn pages to the right orientation.",
    "Organize",
    "orange",
  ],
  [
    "arrange",
    "Organize PDF",
    "Reorder, rotate or delete pages.",
    "Organize",
    "blue",
  ],
  [
    "watermark",
    "Watermark",
    "Stamp a message across your pages.",
    "Edit",
    "purple",
  ],
  ["number", "Page numbers", "Number the pages in your PDF.", "Edit", "pink"],
  ["crop", "Crop PDF", "Adjust each edge of your PDF pages.", "Edit", "green"],
  [
    "extract",
    "Extract pages",
    "Save selected pages as a new PDF.",
    "Organize",
    "indigo",
  ],
  [
    "remove",
    "Remove pages",
    "Delete unwanted pages from a PDF.",
    "Organize",
    "orange",
  ],
  ["png", "PDF to PNG", "Save PDF pages as PNG images.", "Convert", "purple"],
  [
    "text",
    "PDF to text",
    "Export selectable text to a TXT file.",
    "Convert",
    "blue",
  ],
  ["forms", "Fill forms", "Complete interactive PDF fields.", "Edit", "green"],
  [
    "compare",
    "Compare PDFs",
    "See two versions and spot changes.",
    "Edit",
    "pink",
  ],
  [
    "batch",
    "Batch workflows",
    "Run saved actions on multiple PDFs.",
    "Organize",
    "purple",
  ],

  [
    "scan",
    "Scan to PDF",
    "Straighten and enhance scanned images.",
    "Organize",
    "indigo",
  ],
  ["ocr", "OCR PDF", "Make scanned pages searchable.", "Optimize", "green"],
  ["repair", "Repair PDF", "Rebuild a damaged PDF file.", "Optimize", "orange"],
  [
    "protect",
    "Protect PDF",
    "Require a password to open a PDF.",
    "Security",
    "purple",
  ],
  [
    "unlock",
    "Unlock PDF",
    "Use your password to save an open copy.",
    "Security",
    "green",
  ],
  [
    "redact",
    "Redact PDF",
    "Remove sensitive areas from a copy.",
    "Security",
    "pink",
  ],
  [
    "certificate",
    "Digital signature",
    "Sign with a P12 or PFX certificate.",
    "Security",
    "blue",
  ],

  [
    "wordIn",
    "Word to PDF",
    "Convert DOCX and DOC documents.",
    "Convert",
    "blue",
  ],
  [
    "excelIn",
    "Excel to PDF",
    "Turn XLSX and XLS sheets into PDF pages.",
    "Convert",
    "green",
  ],
  [
    "slidesIn",
    "PowerPoint to PDF",
    "Convert PPTX and PPT presentations.",
    "Convert",
    "orange",
  ],
  [
    "wordOut",
    "PDF to Word",
    "Recover editable text and layout in DOCX.",
    "Convert",
    "blue",
  ],
  [
    "excelOut",
    "PDF to Excel",
    "Extract rows and columns into XLSX.",
    "Convert",
    "green",
  ],
  [
    "slidesOut",
    "PDF to PowerPoint",
    "Turn pages into PowerPoint slides.",
    "Convert",
    "orange",
  ],
  [
    "htmlIn",
    "HTML to PDF",
    "Convert a local HTML article or table.",
    "Convert",
    "indigo",
  ],
  [
    "markdown",
    "PDF to Markdown",
    "Save headings, lists and text as Markdown.",
    "Convert",
    "purple",
  ],
  [
    "archive",
    "PDF to PDF/A",
    "Make an archival PDF/A-2b image copy.",
    "Convert",
    "pink",
  ],
  [
    "summarize",
    "Summarize PDF",
    "Find key sentences with page references.",
    "Language",
    "purple",
  ],
  [
    "translate",
    "Translate PDF",
    "Read translated text alongside each page.",
    "Language",
    "green",
  ],
] as const;
export type Tool = (typeof catalog)[number];
export type Id = Tool[0];
export const multiple = (id: Id) =>
  ["images", "scan", "merge", "batch", "compare"].includes(id);
export const imageFile = (file: File) => /\.(jpg|jpeg|png)$/i.test(file.name);
export const format = (n: number) =>
  n < 1024
    ? n + " B"
    : n < 1048576
      ? (n / 1024).toFixed(1) + " KB"
      : (n / 1048576).toFixed(2) + " MB";

export const importTypes = {
  wordIn: ".docx,.doc",
  excelIn: ".xlsx,.xls",
  slidesIn: ".pptx,.ppt",
  htmlIn: ".html,.htm",
};
export type ImportId = keyof typeof importTypes;
export const isImport = (id: Id): id is ImportId =>
  Object.hasOwn(importTypes, id);
export function importer(file: File) {
  const ext = file.name.toLowerCase().match(/\.[^.]+$/)?.[0] || "";
  return (Object.keys(importTypes) as ImportId[]).find((k) =>
    importTypes[k].split(",").includes(ext),
  );
}
export const isExport = (id: Id) =>
  ["wordOut", "excelOut", "slidesOut", "archive", "markdown"].includes(id);
