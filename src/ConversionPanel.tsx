import { SaveFile } from "./SaveFile";
import { useState, useEffect } from "react";
import { LoaderCircle, FileWarning, ShieldCheck } from "lucide-react";
import { format, type ImportId, type Tool } from "./catalog";
import { type Input, type Result, open, dispose } from "./pdf";
import { usePage, useExport, Pager, fitSheet } from "./desk";
import { toPdf, convert, type Target, formats } from "./convert";
import "./convert.css";

export function DocumentView({
  input,
  pageNumber,
  onPage,
}: {
  input: Input;
  pageNumber?: number;
  onPage?: (n: number) => void;
}) {
  const [current, setCurrent] = useState(1),
    num = pageNumber ?? current,
    go = onPage ?? setCurrent,
    [zoom, scale] = useState(100);
  const { page, failed } = usePage(input, num, 1400);
  return (
    <section className="panel files canvasPanel">
      <Pager num={num} go={go} total={input.count} zoom={zoom} scale={scale} />
      <div className="board">
        {failed ||
          (!page ? (
            <LoaderCircle className="spin" />
          ) : (
            <div className="sheet art" style={fitSheet(page, zoom)}>
              <div className="preview">
                <img
                  draggable={false}
                  src={page.src}
                  alt={"Preview page " + num}
                />
              </div>
            </div>
          ))}
      </div>
    </section>
  );
}
export function OfficeImport({ input, id }: { input: Input; id: ImportId }) {
  const [data, show] = useState<{
      view: Input;
      result: Result;
      issues: string[];
      url: string;
    }>(),
    [error, warn] = useState("");
  useEffect(() => {
    let active = true,
      view: Input | undefined,
      url = "";
    async function run() {
      try {
        const { result, issues } = await toPdf(input, id);
        if (!active) return;
        view = await open(new File([result.blob], result.name), false);
        if (!active) {
          dispose(view);
          return;
        }
        url = URL.createObjectURL(result.blob);
        show({ result, issues, url, view });
      } catch (e) {
        if (active)
          warn(
            id === "htmlIn"
              ? "Could not convert the article. Check the file has readable HTML content."
              : "Cannot convert this file. Choose an unencrypted Office document in the indicated format.",
          );
      }
    }
    const timer = setTimeout(run, 40);
    return () => {
      active = false;
      clearTimeout(timer);
      if (url) URL.revokeObjectURL(url);
      if (view) dispose(view);
    };
  }, [input, id]);
  if (!data)
    return (
      <section className="panel locked">
        {error ? (
          <>
            <FileWarning />
            <p className="error" role="alert">
              {error}
            </p>
          </>
        ) : (
          <>
            <LoaderCircle className="spin" />
            <h4>Preparing your PDF…</h4>
          </>
        )}
      </section>
    );
  return (
    <div className="workgrid studio">
      <DocumentView input={data.view} />
      <section className="panel controls conversion">
        <div className="row">
          <h4>PDF preview</h4>
          <span className="count right">
            {data.view.count} {data.view.count === 1 ? "page" : "pages"}
          </span>
        </div>
        <div className="formatRow">
          <b>{input.file.name.split(".").at(-1)?.toUpperCase()}</b>
          <span>→</span>
          <b>PDF</b>
        </div>
        <p>
          {id === "htmlIn"
            ? "Article view includes text, lists, tables and embedded JPG or PNG images. Scripts, external files and most CSS are ignored."
            : "Check page breaks and layout. Bundled Arimo fonts replace unavailable fonts. Charts, formulas and complex formatting may differ."}
        </p>
        {data.issues.length > 0 && (
          <details>
            <summary>Conversion notes</summary>
            {data.issues.map((item, i) => (
              <p key={i}>{item}</p>
            ))}
          </details>
        )}
        <SaveFile
          key={data.url}
          result={data.result}
          url={data.url}
          label={"Save PDF · " + format(data.result.blob.size)}
        />
        <small className="row">
          <ShieldCheck size={16} />
          Converted on your device
        </small>
      </section>
    </div>
  );
}
const settings = {
  wordOut: [
    [
      "layout",
      "Reconstruct layout",
      "Rebuild paragraphs, tables and images as a Word document. Complex pages may shift.",
    ],
    [
      "lines",
      "Plain text lines",
      "Keep editable lines and page breaks. Images and styling are omitted.",
    ],
  ],
  excelOut: [
    [
      "columns",
      "Detect columns",
      "Create a sheet per page. Columns are estimated from spacing. Check cell alignment and numbers.",
    ],
    [
      "rows",
      "One line per row",
      "Place every line of selectable text in the first column.",
    ],
  ],
  slidesOut: [
    [
      "visual",
      "Page images",
      "Keep the page appearance as one image on each slide.",
    ],
    [
      "editable",
      "Editable text boxes",
      "Recreate selectable text as separate boxes. Images, backgrounds and original fonts are omitted.",
    ],
  ],
  markdown: [
    [
      "drop",
      "Text and structure",
      "Recover readable text, headings and lists. Images are omitted.",
    ],
    [
      "embed",
      "Include images",
      "Include supported images in the Markdown file. This may increase file size.",
    ],
  ],
  archive: [
    [
      "150",
      "Standard · 150 dpi",
      "Make an image-only PDF/A-2b copy. Text selection, forms, links and signatures are removed.",
    ],
    [
      "240",
      "Fine · 240 dpi",
      "Preserve smaller details in a larger image-only PDF/A-2b copy. Text selection, forms, links and signatures are removed.",
    ],
  ],
} as const;
export function PdfExport({ input, tool }: { input: Input; tool: Tool }) {
  const target = tool[0] as Target,
    options = settings[target],
    formatName = formats[target][0];
  const [mode, change] = useState(0),
    [range, set] = useState("");
  const out = useExport();
  return (
    <div className="workgrid studio">
      <DocumentView input={input} />
      <section className="panel controls conversion">
        <div className="settings" inert={!!out.busy}>
          <div className="formatRow">
            <b>PDF</b>
            <span>→</span>
            <b>{formatName}</b>
          </div>
          <label>
            Conversion mode
            <select
              value={mode}
              onChange={(e) => {
                out.clear();
                change(+e.target.value);
              }}
            >
              {options.map((o, i) => (
                <option key={i} value={i}>
                  {o[1]}
                </option>
              ))}
            </select>
          </label>
          <p>{options[mode][2]}</p>
          <label>
            Pages to export
            <input
              placeholder="All pages"
              value={range}
              onChange={(e) => {
                set(e.target.value);
                out.clear();
              }}
            />
          </label>
          <p>Enter page numbers or ranges, such as 1, 3-5.</p>
          {target === "archive" && (
            <p className="advice">
              Check the exported file with a PDF/A validator before submitting
              it to an archive.
            </p>
          )}
        </div>
        {out.action("Export " + formatName, () =>
          convert(input, target, range, options[mode][0], out.report),
        )}
        <small className="row">
          <ShieldCheck size={16} />
          Converted on your device
        </small>
      </section>
    </div>
  );
}
