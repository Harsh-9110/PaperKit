import { PageRail } from "./PageRail";
import { useCallback, useEffect, useState, useRef } from "react";
import {
  LoaderCircle,
  RotateCw,
  Plus,
  Trash2,
  WandSparkles,
} from "lucide-react";
import { PDFDocument } from "pdf-lib";
import {
  fitSheet,
  Pager,
  useExport,
  usePage,
  useDirty,
  canLeave,
} from "./desk";
import deskewWorker from "./deskew.worker.js?raw";
import { type Input, encode, previewBlob } from "./pdf";
import { type Collection } from "./Workflows";
import {
  languages,
  recognize,
  type Language,
  type ScanMode,
  type Reading,
} from "./recognize";
import { pdfResult } from "./raster";

export function OcrDesk({ input }: { input: Input }) {
  const [num, go] = useState(1),
    [zoom, scale] = useState(100);
  const { page, failed } = usePage(input, num);
  const [lang, set] = useState<Language>("eng"),
    [quality, setQuality] = useState<ScanMode>("auto"),
    [txt, mode] = useState(false),
    [range, pages] = useState("");
  const [dpi, resolution] = useState(200);
  const [readings, remember] = useState<Reading[]>();
  const [dirty, changed] = useState(false);
  const [index, choose] = useState(0);
  const [reviewing, review] = useState(false);
  const current = readings?.find((p) => p.num === num);
  const selected = current?.words[index];
  useDirty(dirty);
  function reset() {
    if (dirty && !canLeave()) return false;
    changed(false);
    remember(undefined);
    review(false);
    out.clear();
    return true;
  }
  const browse = useCallback((n: number) => {
    go(n);
    choose(0);
  }, []);
  function correct(value: string) {
    if (!current || !selected || !readings) return;
    const edits = { ...current.edits };
    if (value === selected.text) delete edits[selected.row];
    else edits[selected.row] = value.replace(/[\t\r\n]/g, " ");
    remember(readings.map((p) => (p === current ? { ...p, edits } : p)));
    changed(true);
    out.clear();
  }
  const out = useExport(),
    abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);
  return (
    <div className="workgrid studio hasRail">
      <PageRail
        input={input}
        num={num}
        go={browse}
        busy={!!out.busy}
        ready={!!page}
      />
      <section className="panel files canvasPanel">
        <Pager
          num={num}
          go={browse}
          total={input.count}
          zoom={zoom}
          scale={scale}
        />
        <div className="board">
          {failed ||
            (!page ? (
              <LoaderCircle className="spin" />
            ) : (
              <div className="sheet art" style={fitSheet(page, zoom)}>
                <div className="preview">
                  <img src={page.src} alt="Scan preview" />
                </div>
                {reviewing && selected && (
                  <span
                    className="readBox"
                    aria-hidden="true"
                    style={{
                      left: selected.x * 100 + "%",
                      top: selected.y * 100 + "%",
                      width: selected.w * 100 + "%",
                      height: selected.h * 100 + "%",
                    }}
                  />
                )}
              </div>
            ))}
        </div>
        {readings && (
          <div className="ocrReview" inert={!!out.busy}>
            <div className="row">
              <strong>Text review</strong>
              <button
                className="link right"
                aria-expanded={reviewing}
                onClick={() => review(!reviewing)}
              >
                {reviewing ? "Hide review" : "Review words"}
              </button>
            </div>
            {!current ? (
              <button className="link" onClick={() => browse(readings[0].num)}>
                Go to first recognized page
              </button>
            ) : (
              <>
                <small>
                  Page {num} · {current.words.length} words ·{" "}
                  {
                    current.words.filter(
                      (w) =>
                        w.confidence < 80 && current.edits[w.row] === undefined,
                    ).length
                  }{" "}
                  uncertain · {Object.keys(current.edits).length} edited
                </small>
                {reviewing && selected && (
                  <>
                    <div className="reviewFields">
                      <label>
                        Recognized word
                        <select
                          value={index}
                          onChange={(e) => choose(Number(e.target.value))}
                        >
                          {current.words.map((w, i) => (
                            <option key={w.row} value={i}>
                              {i + 1}. {w.text}{" "}
                              {w.confidence < 80 ? " · check" : ""}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Correction
                        <input
                          maxLength={120}
                          value={current.edits[selected.row] ?? selected.text}
                          onChange={(e) => correct(e.target.value)}
                        />
                      </label>
                    </div>
                    <div className="row">
                      <button
                        className="link"
                        disabled={!index}
                        onClick={() => choose(index - 1)}
                      >
                        Previous
                      </button>
                      <button
                        className="link"
                        disabled={index + 1 >= current.words.length}
                        onClick={() => choose(index + 1)}
                      >
                        Next word
                      </button>
                      <button
                        className="link"
                        disabled={
                          !current.words.some(
                            (w) =>
                              w.confidence < 80 &&
                              current.edits[w.row] === undefined,
                          )
                        }
                        onClick={() => {
                          for (
                            let step = 1;
                            step <= current.words.length;
                            step++
                          ) {
                            const i = (index + step) % current.words.length;
                            const w = current.words[i];
                            if (
                              w.confidence < 80 &&
                              current.edits[w.row] === undefined
                            ) {
                              choose(i);
                              break;
                            }
                          }
                        }}
                      >
                        Next uncertain
                      </button>
                      <button
                        className="link right"
                        disabled={current.edits[selected.row] === undefined}
                        onClick={() => correct(selected.text)}
                      >
                        Restore word
                      </button>
                    </div>
                    <small>
                      Edits update the exported text and search layer. The scan
                      stays unchanged. Choose Prepare export after editing.
                    </small>
                  </>
                )}
              </>
            )}
          </div>
        )}
      </section>
      <section className="panel controls">
        <div className="settings" inert={!!out.busy}>
          <h4>Recognize text</h4>
          <label>
            Document language
            <select
              value={lang}
              onChange={(e) => {
                if (reset()) set(e.target.value as Language);
              }}
            >
              {Object.entries(languages).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Output
            <select
              value={txt ? "text" : "pdf"}
              onChange={(e) => {
                mode(e.target.value === "text");
                out.clear();
              }}
            >
              <option value="pdf">Searchable PDF</option>
              <option value="text">Plain text (.txt)</option>
            </select>
          </label>
          <label>
            Scan quality
            <select
              value={quality}
              onChange={(e) => {
                if (reset()) setQuality(e.target.value as ScanMode);
              }}
            >
              <option value="auto">Auto · retry unclear pages</option>
              <option value="enhance">Blurry or faded · enhance</option>
              <option value="original">Clear · original scan</option>
            </select>
          </label>
          <label>
            Resolution
            <select
              value={dpi}
              onChange={(e) => {
                if (reset()) resolution(Number(e.target.value));
              }}
            >
              <option value={200}>Standard · 200 dpi</option>
              <option value={300}>Small print · 300 dpi (slower)</option>
            </select>
          </label>
          <label>
            Pages to export
            <input
              value={range}
              placeholder="All pages"
              onChange={(e) => {
                if (reset()) pages(e.target.value);
              }}
            />
          </label>
          <p>
            All four languages work offline. Enter pages like 1, 3-5.
            {quality === "enhance" &&
              " Compares two passes per page. The visible scan stays unchanged."}{" "}
            Check names and numbers after recognition.
          </p>
          {!txt && (
            <p className="advice">
              Creates a copy with page images and a searchable text layer. Forms
              and links are removed.
            </p>
          )}
        </div>
        {out.action(
          readings ? "Prepare export" : "Recognize text",
          async () => {
            abort.current = new AbortController();
            try {
              return await recognize(
                input,
                lang,
                range,
                txt,
                quality,
                dpi,
                abort.current.signal,
                out.report,
                readings,
                (pages) => {
                  remember(pages);
                  browse(pages[0].num);
                },
              );
            } catch (error) {
              if (abort.current.signal.aborted)
                throw Error("Recognition canceled.");
              throw error;
            }
          },
          false,
          () => changed(false),
        )}
        {out.busy && (
          <button className="link" onClick={() => abort.current?.abort()}>
            Cancel recognition
          </button>
        )}
      </section>
    </div>
  );
}
type Adjust = { turn: number; angle: number; filter: string };
const defaults = { turn: 0, angle: 0, filter: "color" };
async function drawScan(input: Input, s: Adjust, limit: number) {
  const image = await createImageBitmap(input.file);
  const c = document.createElement("canvas");
  const rad = ((s.turn + s.angle) * Math.PI) / 180,
    cos = Math.abs(Math.cos(rad)),
    sin = Math.abs(Math.sin(rad));
  const k = Math.min(1, limit / Math.max(image.width, image.height));
  const w = image.width * k,
    h = image.height * k;
  c.width = Math.round(w * cos + h * sin);
  c.height = Math.round(h * cos + w * sin);
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.translate(c.width / 2, c.height / 2);
  ctx.rotate(rad);
  ctx.imageSmoothingQuality = "high";
  if (s.filter === "gray") ctx.filter = "grayscale(100%) contrast(115%)";
  if (s.filter === "mono")
    ctx.filter = "grayscale(100%) brightness(88%) contrast(1000%)";
  ctx.drawImage(image, -w / 2, -h / 2, w, h);
  image.close();
  return c;
}
// Maximize the contrast between horizontal rows of ink and whitespace.
async function deskew(input: Input, turn: number, signal: AbortSignal) {
  const c = await drawScan(input, { ...defaults, turn }, 950);
  const { width: w, height: h } = c;
  const pixels = c.getContext("2d")!.getImageData(0, 0, w, h).data;
  c.width = 0;
  signal.throwIfAborted();
  const url = URL.createObjectURL(
    new Blob([deskewWorker], { type: "text/javascript" }),
  );
  let worker: Worker | undefined;
  try {
    const job = (worker = new Worker(url));
    return await new Promise<number>((resolve, reject) => {
      signal.addEventListener("abort", () => reject(signal.reason), {
        once: true,
      });
      job.onmessage = ({ data }) =>
        data.error ? reject(Error(data.error)) : resolve(data.angle);
      job.onerror = () =>
        reject(Error("Unable to straighten. Adjust the angle manually."));
      job.postMessage({ pixels, w, h }, [pixels.buffer]);
    });
  } finally {
    worker?.terminate();
    URL.revokeObjectURL(url);
  }
}
export function ScanDesk({ files, add, remove }: Collection) {
  const [num, go] = useState(1),
    [zoom, scale] = useState(100);
  const [settings, save] = useState(new Map<Input, Adjust>()),
    [image, show] = useState<{
      item: Input;
      src: string;
      w: number;
      h: number;
    }>();
  const job = useRef<AbortController | null>(null);
  useEffect(() => () => job.current?.abort(), []);
  useEffect(
    () => () => {
      if (image) URL.revokeObjectURL(image.src);
    },
    [image],
  );
  const current = Math.min(files.length, num),
    item = files[current - 1],
    s = settings.get(item) || defaults,
    preview = image?.item === item ? image : undefined;
  const out = useExport();
  function change(p: Partial<Adjust>) {
    save(new Map(settings).set(item, { ...s, ...p }));
    out.clear();
  }
  useEffect(() => {
    out.clear();
  }, [files]);
  useEffect(() => {
    let live = true;
    // Coalesce fast slider movements. Keep the previous image until its replacement is ready.
    const timer = setTimeout(async () => {
      try {
        const canvas = await drawScan(item, s, 1150);
        const w = canvas.width,
          h = canvas.height;
        const blob = await previewBlob(canvas);
        if (live) show({ item, src: URL.createObjectURL(blob), w, h });
      } catch {
        if (live) {
          show(undefined);
          out.warn("Unable to preview this image.");
        }
      }
    }, 65);
    return () => {
      clearTimeout(timer);
      live = false;
    };
  }, [item, s]);
  async function auto() {
    out.report("Finding text lines…");
    try {
      job.current = new AbortController();
      change({ angle: await deskew(item, s.turn, job.current.signal) });
    } catch (e) {
      out.warn((e as Error).message);
    } finally {
      out.report("");
    }
  }
  async function create() {
    const doc = await PDFDocument.create();
    for (const [i, file] of files.entries()) {
      out.report("Converting " + (i + 1) + " of " + files.length);
      const canvas = await drawScan(file, settings.get(file) || defaults, 3300);
      const image = await doc.embedJpg(
        await encode(canvas, "image/jpeg", 0.94),
      );
      const width = (canvas.width * 72) / 200,
        height = (canvas.height * 72) / 200;
      doc.addPage([width, height]).drawImage(image, { width, height });
      canvas.width = 0;
    }
    return pdfResult(files[0], "scan", await doc.save());
  }
  return (
    <div className="workgrid studio">
      <section className="panel files canvasPanel" inert={!!out.busy}>
        <Pager
          num={current}
          go={go}
          total={files.length}
          zoom={zoom}
          scale={scale}
        />
        <div className="board">
          {!preview ? (
            <LoaderCircle className="spin" />
          ) : (
            <div className="sheet art" style={fitSheet(preview, zoom)}>
              <div className="preview">
                <img src={preview.src} alt="Adjusted scan" />
              </div>
            </div>
          )}
        </div>
      </section>
      <section className="panel controls">
        <div className="settings" inert={!!out.busy}>
          <div className="row">
            <h4>Scan settings</h4>
            <button
              className="icon right"
              aria-label="Remove scan"
              onClick={() => remove(current - 1)}
            >
              <Trash2 />
            </button>
          </div>
          <p>{item.file.name}</p>
          <label>
            Page appearance
            <select
              value={s.filter}
              onChange={(e) => change({ filter: e.target.value })}
            >
              <option value="color">Original color</option>
              <option value="gray">Grayscale</option>
              <option value="mono">High contrast</option>
            </select>
          </label>
          <div className="row">
            <button className="link" onClick={auto}>
              <WandSparkles size={16} />
              Auto straighten
            </button>
            <button
              className="link right"
              onClick={() => change({ turn: (s.turn + 90) % 360 })}
            >
              <RotateCw size={17} />
              Rotate
            </button>
          </div>
          <label>
            Fine rotation · {s.angle.toFixed(1)}°
            <input
              aria-label="Fine rotation"
              type="range"
              min="-12"
              max="12"
              step="0.1"
              value={s.angle}
              onChange={(e) => change({ angle: +e.target.value })}
            />
          </label>
          <button className="link" onClick={() => change(defaults)}>
            Reset page
          </button>
          <p>
            Adjust each scan separately. Use OCR PDF after export to make the
            pages searchable.
          </p>
          <button className="secondary" onClick={add}>
            <Plus size={17} />
            Add scans
          </button>
        </div>
        {out.action("Create PDF", create)}
      </section>
    </div>
  );
}
