import { SaveFile } from "./SaveFile";
import { LanguageDesk } from "./LanguageDesk";
import { importTypes, importer, isImport, isExport } from "./catalog";
import { OfficeImport, PdfExport } from "./ConversionPanel";
import { DocumentSecurity } from "./DocumentSecurity";
import { ScanDesk, OcrDesk } from "./Scans";
import { Redact } from "./Redact";
import "./phase3.css";
import { Editor } from "./Editor";
import { Forms, Crop } from "./Documents";
import { Compare, Batch } from "./Workflows";
import { canLeave } from "./desk";
import "./studio.css";
import { useState, useRef, useEffect } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  X,
  RotateCw,
  Upload,
  Plus,
  CheckCircle2,
  LoaderCircle,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { format, multiple, imageFile, type Tool } from "./catalog";
import {
  dispose,
  initial,
  open,
  processFiles,
  previewBlob,
  render,
  type Input,
  type Settings,
  type Result,
} from "./pdf";
import { Glyph } from "./Artwork";

function move<T>(arr: T[], i: number, d: number) {
  const copy = arr.slice();
  copy.splice(i + d, 0, ...copy.splice(i, 1));
  return copy;
}
function Preview({
  item,
  page = 1,
  angle = 0,
  large = false,
}: {
  item: Input;
  page?: number;
  angle?: number;
  large?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [src, set] = useState<string>();
  const [failed, fail] = useState(false);
  useEffect(() => {
    if (!item.view) return;
    const div = ref.current!;
    const controller = new AbortController();
    let active = true,
      url = "";
    set(undefined);
    fail(false);
    const observer = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      observer.disconnect();
      render(item.view!, page, large ? 1100 : 220, angle, 0, controller.signal)
        .then(async ({ canvas }) => {
          const blob = await previewBlob(canvas, "image/jpeg");
          if (active) {
            url = URL.createObjectURL(blob);
            set(url);
          }
        })
        .catch(() => {
          if (active) fail(true);
        });
    });
    observer.observe(div);
    return () => {
      controller.abort();
      active = false;
      if (url) URL.revokeObjectURL(url);
      observer.disconnect();
    };
  }, [item, page, large, angle]);
  return (
    <div ref={ref} className="preview">
      {item.url || src ? (
        <img src={item.url || src} draggable="false" alt={"Page " + page} />
      ) : failed ? (
        "No preview"
      ) : (
        <LoaderCircle className="spin" />
      )}
    </div>
  );
}

function Signature({ update }: { update: (v: string) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const draw = useRef(false);
  function point(e: React.PointerEvent<HTMLCanvasElement>) {
    const c = e.currentTarget,
      r = c.getBoundingClientRect();
    return [
      ((e.clientX - r.left) * c.width) / r.width,
      ((e.clientY - r.top) * c.height) / r.height,
    ] as const;
  }
  return (
    <div className="pad">
      <div className="row">
        Draw signature
        <button
          className="link right"
          onClick={() => {
            ref.current!.getContext("2d")!.clearRect(0, 0, 800, 280);
            update("");
          }}
        >
          Clear
        </button>
      </div>
      <canvas
        width={800}
        height={280}
        ref={ref}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          draw.current = true;
          const ctx = e.currentTarget.getContext("2d")!;
          ctx.strokeStyle = "#172248";
          ctx.lineCap = "round";
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(...point(e));
        }}
        onPointerMove={(e) => {
          if (draw.current) {
            const ctx = e.currentTarget.getContext("2d")!;
            ctx.lineTo(...point(e));
            ctx.stroke();
          }
        }}
        onLostPointerCapture={(e) => {
          draw.current = false;
          const c = e.currentTarget;
          if (
            c.getContext("2d")!.getImageData(0, 0, 800, 280).data.some(Boolean)
          )
            update(c.toDataURL());
        }}
      />
    </div>
  );
}

export function Workspace({
  tool,
  initialFiles,
  back,
  onName,
  another,
}: {
  tool: Tool;
  initialFiles: File[];
  back: () => void;
  onName: (name: string) => void;
  another: (file: File) => void;
}) {
  const [id, title, desc] = tool;
  const [files, setFiles] = useState<Input[]>([]);
  const [s, settings] = useState<Settings>(initial);
  const [busy, status] = useState("");
  const [error, warn] = useState("");
  const [result, ready] = useState<Result>();
  const [url, link] = useState("");
  const [over, hover] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const data = useRef<Input[]>([]);
  const alive = useRef(true);
  const more = multiple(id),
    images = id === "images" || id === "scan",
    first = files[0],
    n = first?.count || 0;
  const placing = id === "sign";
  const [rev, bump] = useState(0);
  const source = isImport(id) ? importTypes[id] : undefined;
  const typeLabel = source
    ?.replaceAll(".", "")
    .split(",")
    .join(" or ")
    .toUpperCase();
  const advanced =
    source ||
    isExport(id) ||
    [
      "summarize",
      "translate",
      "protect",
      "unlock",
      "repair",
      "certificate",
      "scan",
      "ocr",
      "redact",
      "forms",
      "crop",
      "edit",
      "compare",
      "batch",
    ].includes(id);
  const collection = {
    files,
    add: choose,
    remove: (i: number) => replace(files.filter((_, k) => k !== i)),
  };
  const titlePick = source
    ? "Select file"
    : images
      ? "Select images"
      : more
        ? "Select PDFs"
        : "Select PDF";
  function change(options: Partial<Settings>) {
    settings((old) => ({ ...old, ...options }));
    warn("");
    ready(undefined);
  }
  function replace(next: Input[]) {
    data.current.forEach((f) => {
      if (!next.includes(f)) dispose(f);
    });
    data.current = next;
    onName(
      next.length > 1
        ? next.length + " files · " + title
        : next[0]?.file.name || title,
    );
    setFiles(next);
    ready(undefined);
    warn("");
    if (!next.length) settings(initial);
  }
  async function add(batch: File[]) {
    if (!batch.length || busy) return;
    if (id === "compare" && files.length + batch.length > 2)
      return warn("Select exactly two PDFs to compare.");
    if (!more && first && !canLeave()) return;
    if (!more && batch.length > 1)
      return warn(
        source ? "Select one document at a time." : "Select one PDF at a time.",
      );
    if (
      batch.some((f) =>
        source
          ? importer(f) !== id
          : images
            ? !imageFile(f)
            : !f.name.toLowerCase().endsWith(".pdf"),
      )
    )
      return warn(
        source
          ? "Choose a file in " + typeLabel + " format."
          : images
            ? "Use JPG or PNG images."
            : "Choose a PDF file.",
      );
    const loaded: Input[] = [];
    status("Opening files…");
    warn("");
    try {
      for (const f of batch) {
        if (!alive.current) break;
        loaded.push(
          source || id === "unlock" || id === "repair"
            ? { file: f, count: 0 }
            : await open(f, images),
        );
      }
      if (!alive.current) {
        loaded.forEach(dispose);
        return;
      }
      replace(more ? [...files, ...loaded] : loaded);
      if (!more) bump((x) => x + 1);
      if (!more)
        settings({
          ...initial,
          order:
            id === "arrange"
              ? Array.from({ length: loaded[0].count }, (_, i) => ({
                  page: i + 1,
                  angle: 0,
                }))
              : [],
        });
    } catch (err) {
      loaded.forEach(dispose);
      warn((err as Error).message);
    } finally {
      status("");
    }
  }
  useEffect(() => {
    void add(initialFiles);
    return () => {
      alive.current = false;
      data.current.forEach(dispose);
    };
  }, []);
  useEffect(() => {
    if (!result) {
      link("");
      return;
    }
    const u = URL.createObjectURL(result.blob);
    link(u);
    return () => URL.revokeObjectURL(u);
  }, [result]);
  async function run() {
    warn("");
    status("Preparing…");
    try {
      ready(await processFiles(id, files, s, status));
    } catch (e) {
      warn(
        (e as Error).message ||
          "This file could not be processed. Try another file.",
      );
    } finally {
      status("");
    }
  }
  function choose() {
    picker.current?.click();
  }
  function options(
    key: "compression" | "paper" | "split" | "position" | "angle" | "dpi",
    label: string,
    choices: (string | number)[],
    names?: string[],
  ) {
    return (
      <label>
        {label}
        <select
          value={s[key]}
          onChange={(e) => change({ [key]: choices[e.target.selectedIndex] })}
        >
          {choices.map((v, i) => (
            <option key={v} value={v}>
              {names?.[i] || v}
            </option>
          ))}
        </select>
      </label>
    );
  }
  function slider(
    key: "opacity" | "width",
    label: string,
    min: number,
    max: number,
  ) {
    return (
      <label>
        {label} · {s[key]}
        %
        <input
          type="range"
          min={min}
          max={max}
          value={s[key]}
          onChange={(e) => change({ [key]: Number(e.target.value) })}
        />
      </label>
    );
  }
  const range =
    [
      "remove",
      "extract",
      "rotate",
      "jpg",
      "png",
      "crop",
      "watermark",
      "number",
    ].includes(id) ||
    (id === "split" && s.split === "custom");
  return (
    <div
      className={"workspace" + (over ? " over" : "")}
      onDragOver={(e) => {
        if (!busy && e.dataTransfer.types.includes("Files")) hover(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) hover(false);
      }}
      onDrop={(e) => {
        hover(false);
        void add([...e.dataTransfer.files]);
      }}
    >
      <button className="back" onClick={back}>
        <ArrowLeft size={17} /> Close &amp; return to tools
      </button>
      <div
        className={
          first && advanced ? "toolTitle row compact" : "toolTitle row"
        }
      >
        <Glyph tool={tool} />
        <div>
          <h1 tabIndex={-1}>{title}</h1>
          <p>{first && advanced && !more ? first.file.name : desc}</p>
        </div>
        {first?.view && !more && (
          <button
            className="secondary right related"
            title="Open the original PDF in another tool"
            onClick={() => another(first.file)}
          >
            More tools
          </button>
        )}
        {first && advanced && !more && (
          <button className="secondary replace" onClick={choose}>
            {source ? "Replace file" : "Replace PDF"}
          </button>
        )}
      </div>
      <input
        hidden
        type="file"
        ref={picker}
        accept={source || (images ? ".jpg,.png,.jpeg" : ".pdf")}
        multiple={more}
        onChange={(e) => {
          void add([...e.target.files!]);
          e.target.value = "";
        }}
      />
      {!first ? (
        <section className="drop">
          <Upload size={36} />
          <h2>
            {source
              ? "Drop a file here"
              : images
                ? "Drop images here"
                : more
                  ? "Drop PDF files here"
                  : "Drop a PDF here"}
          </h2>
          <p>
            {source
              ? typeLabel
              : id === "scan"
                ? "Scan files or photos · JPG or PNG"
                : images
                  ? "JPG or PNG"
                  : "PDF files"}{" "}
            · Processed on your device
          </p>
          <button className="primary" disabled={!!busy} onClick={choose}>
            <Plus size={18} />
            {busy || titlePick}
          </button>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </section>
      ) : advanced ? (
        <div key={rev} inert={!!busy}>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          {busy && <p role="status">{busy}</p>}
          {isImport(id) ? (
            <OfficeImport input={first} id={id} />
          ) : isExport(id) ? (
            <PdfExport input={first} tool={tool} />
          ) : id === "summarize" || id === "translate" ? (
            <LanguageDesk input={first} id={id} />
          ) : id === "scan" ? (
            <ScanDesk {...collection} />
          ) : id === "ocr" ? (
            <OcrDesk input={first} />
          ) : id === "redact" ? (
            <Redact input={first} />
          ) : id === "protect" ||
            id === "unlock" ||
            id === "repair" ||
            id === "certificate" ? (
            <DocumentSecurity id={id} input={first} />
          ) : id === "edit" ? (
            <Editor input={first} />
          ) : id === "crop" ? (
            <Crop input={first} />
          ) : id === "forms" ? (
            <Forms input={first} />
          ) : id === "compare" ? (
            <Compare {...collection} />
          ) : (
            <Batch {...collection} />
          )}
        </div>
      ) : (
        <div className="workgrid">
          <section className="panel files" inert={!!busy}>
            <div className="row">
              <h4>
                {more
                  ? files.length + " files"
                  : n + (n === 1 ? " page" : " pages")}
              </h4>
              <button className="link right" onClick={choose}>
                <Plus size={16} />
                {more ? "Add files" : "Replace PDF"}
              </button>
            </div>
            {files.map((f, i) => (
              <div key={i} className="file">
                {more && <Preview item={f} />}
                <div className="info">
                  <b title={f.file.name}>{f.file.name}</b>
                  <p>
                    {format(f.file.size)}
                    {f.view
                      ? " · " + f.count + (f.count === 1 ? " page" : " pages")
                      : ""}
                  </p>
                </div>
                {more && (
                  <>
                    <button
                      className="icon"
                      aria-label="Move up"
                      disabled={!i}
                      onClick={() => replace(move(files, i, -1))}
                    >
                      <ArrowUp />
                    </button>
                    <button
                      className="icon"
                      aria-label="Move down"
                      disabled={i === files.length - 1}
                      onClick={() => replace(move(files, i, 1))}
                    >
                      <ArrowDown />
                    </button>
                  </>
                )}
                <button
                  className="icon"
                  aria-label="Remove file"
                  onClick={() => replace(files.filter((item) => item !== f))}
                >
                  <X />
                </button>
              </div>
            ))}
            {id === "arrange" ? (
              <div className="pages">
                {s.order.map(({ page, angle }, i) => (
                  <div key={page} className="tile">
                    <Preview item={first} page={page} angle={angle} />
                    <small>Page {page}</small>
                    <div className="row">
                      <button
                        className="icon"
                        aria-label="Move left"
                        disabled={!i}
                        onClick={() => change({ order: move(s.order, i, -1) })}
                      >
                        <ArrowLeft />
                      </button>
                      <button
                        className="icon"
                        aria-label="Move right"
                        disabled={i === s.order.length - 1}
                        onClick={() => change({ order: move(s.order, i, 1) })}
                      >
                        <ArrowRight />
                      </button>
                      <button
                        className="icon"
                        aria-label="Rotate clockwise"
                        onClick={() =>
                          change({
                            order: s.order.map((o) =>
                              o.page === page
                                ? { page, angle: (angle + 90) % 360 }
                                : o,
                            ),
                          })
                        }
                      >
                        <RotateCw />
                      </button>
                      <button
                        className="icon"
                        aria-label="Remove page"
                        disabled={s.order.length < 2}
                        onClick={() =>
                          change({
                            order: s.order.filter((o) => o.page !== page),
                          })
                        }
                      >
                        <X />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              !more && (
                <>
                  <div className="row pager">
                    <button
                      className="icon"
                      aria-label="Previous page"
                      disabled={s.at.page === 1}
                      onClick={() =>
                        change({ at: { ...s.at, page: s.at.page - 1 } })
                      }
                    >
                      <ChevronLeft />
                    </button>
                    Page {s.at.page} of {n}
                    <button
                      className="icon"
                      aria-label="Next page"
                      disabled={s.at.page === n}
                      onClick={() =>
                        change({ at: { ...s.at, page: s.at.page + 1 } })
                      }
                    >
                      <ChevronRight />
                    </button>
                  </div>
                  <div className="stage">
                    <div
                      className={placing ? "sheet place" : "sheet"}
                      onClick={(e) => {
                        if (!placing) return;
                        const r = e.currentTarget.getBoundingClientRect();
                        change({
                          at: {
                            page: s.at.page,
                            x: (e.clientX - r.left) / r.width,
                            y: (e.clientY - r.top) / r.height,
                          },
                        });
                      }}
                    >
                      <Preview item={first} page={s.at.page} large />
                      {placing && (
                        <div
                          className="target"
                          style={{
                            left: s.at.x * 100 + "%",
                            top: s.at.y * 100 + "%",
                            color: s.ink,
                            width: s.width + "%",
                          }}
                        >
                          {s.signature ? (
                            <img src={s.signature} alt="Signature" />
                          ) : (
                            <Plus size={22} />
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )
            )}
          </section>
          <section className="panel controls">
            {result ? (
              <div className="done" role="status">
                <CheckCircle2 size={40} />
                <h2>Ready to save</h2>
                <p>
                  {format(result.blob.size)}{" "}
                  {result.notice && " · " + result.notice}
                </p>
                <SaveFile result={result} url={url} />
                <button className="secondary" onClick={() => ready(undefined)}>
                  Adjust settings
                </button>
                <button className="link" onClick={() => replace([])}>
                  Start over
                </button>
              </div>
            ) : (
              <>
                <div className="settings" inert={!!busy}>
                  <h4>
                    {more || id === "arrange" ? "File order" : "Settings"}
                  </h4>
                  {more && (
                    <p>
                      Use the arrows to arrange files in the order they should
                      appear.
                    </p>
                  )}
                  {id === "arrange" && (
                    <>
                      <p>
                        Use the controls under each page to change the order,
                        rotate or remove it.
                      </p>
                      <button
                        className="link"
                        onClick={() =>
                          change({
                            order: Array.from({ length: n }, (_, i) => ({
                              page: i + 1,
                              angle: 0,
                            })),
                          })
                        }
                      >
                        Reset pages
                      </button>
                    </>
                  )}
                  {images &&
                    options("paper", "Page size", ["Original", "A4", "Letter"])}
                  {id === "split" &&
                    options(
                      "split",
                      "Split by",
                      ["each", "custom"],
                      ["Every page", "Custom ranges"],
                    )}
                  {id === "compress" && (
                    <>
                      {options(
                        "compression",
                        "Compression",
                        ["safe", "images", "balanced", "small"],
                        [
                          "Lossless rewrite",
                          "Optimize photos · keep text",
                          "Balanced · 135 dpi",
                          "Smallest · 85 dpi",
                        ],
                      )}
                      <p>
                        {s.compression === "images"
                          ? "Recompresses large RGB photos at high quality while preserving text, links and vector graphics."
                          : s.compression === "safe"
                            ? "Keeps text selectable. Already optimized files may not shrink."
                            : "Converts pages to images. Selectable text, links and form fields will be lost."}
                      </p>
                    </>
                  )}
                  {id === "rotate" &&
                    options(
                      "angle",
                      "Rotation",
                      [90, 180, 270],
                      ["90° clockwise", "180°", "90° counterclockwise"],
                    )}

                  {(id === "jpg" || id === "png") &&
                    options(
                      "dpi",
                      "Resolution",
                      [72, 144, 216, 300],
                      ["72 dpi", "144 dpi", "216 dpi", "300 dpi"],
                    )}
                  {id === "text" && (
                    <p>
                      Export selectable text from all pages. Scanned images
                      require OCR.
                    </p>
                  )}
                  {id === "number" &&
                    options("position", "Position", [
                      "Bottom center",
                      "Bottom right",
                      "Top center",
                      "Top right",
                    ])}
                  {id === "watermark" && (
                    <label>
                      Text
                      <input
                        value={s.message}
                        onChange={(e) => change({ message: e.target.value })}
                        placeholder="Enter your text"
                      />
                    </label>
                  )}
                  {id === "watermark" && slider("opacity", "Opacity", 5, 100)}

                  {["watermark", "number"].includes(id) && (
                    <label>
                      Color
                      <input
                        type="color"
                        value={s.ink}
                        onChange={(e) => change({ ink: e.target.value })}
                      />
                    </label>
                  )}
                  {id === "sign" && (
                    <>
                      <Signature
                        update={(signature) => change({ signature })}
                      />
                      {slider("width", "Signature width", 10, 80)}
                      <p>
                        This places a drawn mark. It does not certify the
                        document.
                      </p>
                    </>
                  )}
                  {placing && (
                    <p>
                      Click on the preview to position your signature on page{" "}
                      {s.at.page}. Placement is approximate.
                    </p>
                  )}
                  {range && (
                    <>
                      <label>
                        {id === "split" ? "Page ranges" : "Pages"}
                        <input
                          value={s.range}
                          onChange={(e) => change({ range: e.target.value })}
                          placeholder={
                            ["split", "remove", "extract"].includes(id)
                              ? "e.g. 1, 3-5"
                              : "All pages"
                          }
                        />
                      </label>
                      <p>
                        {id === "split"
                          ? "Use a comma between output files, e.g. 1-3, 4-6."
                          : "Use commas and ranges, e.g. 1, 3-5."}
                      </p>
                    </>
                  )}
                  {["split", "jpg", "png"].includes(id) && (
                    <p>Multiple files will be saved as a ZIP.</p>
                  )}
                </div>
                <button className="primary" disabled={!!busy} onClick={run}>
                  {busy ? (
                    <>
                      <LoaderCircle className="spin" />
                      {busy}
                    </>
                  ) : (
                    <>
                      {title}
                      <ArrowRight size={18} />
                    </>
                  )}
                </button>
              </>
            )}
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
            <small className="row">
              <ShieldCheck size={16} />
              Files stay on your device
            </small>
          </section>
        </div>
      )}
    </div>
  );
}
