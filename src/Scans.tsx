import { useEffect, useState, useRef } from "react";
import {
  LoaderCircle,
  RotateCw,
  Plus,
  Trash2,
  WandSparkles,
} from "lucide-react";
import { PDFDocument } from "pdf-lib";
import { fitSheet, Pager, useExport, usePage } from "./desk";
import { type Input, encode } from "./pdf";
import { type Collection } from "./Workflows";
import {
  languages,
  recognize,
  type Language,
  type ScanMode,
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
  const out = useExport(),
    abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);
  return (
    <div className="workgrid studio">
      <section className="panel files canvasPanel">
        <Pager
          num={num}
          go={go}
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
              </div>
            ))}
        </div>
      </section>
      <section className="panel controls">
        <div className="settings" inert={!!out.busy}>
          <h4>Recognize text</h4>
          <label>
            Document language
            <select
              value={lang}
              onChange={(e) => {
                set(e.target.value as Language);
                out.clear();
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
                setQuality(e.target.value as ScanMode);
                out.clear();
              }}
            >
              <option value="auto">Auto · retry unclear pages</option>
              <option value="enhance">Blurry or faded · enhance</option>
              <option value="original">Clear · original scan</option>
            </select>
          </label>
          <label>
            Pages to export
            <input
              value={range}
              placeholder="All pages"
              onChange={(e) => {
                pages(e.target.value);
                out.clear();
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
        {out.action("Recognize text", () => {
          abort.current = new AbortController();
          return recognize(
            input,
            lang,
            range,
            txt,
            quality,
            abort.current.signal,
            out.report,
          );
        })}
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
async function deskew(input: Input, turn: number) {
  const c = await drawScan(input, { ...defaults, turn }, 950);
  const { width: w, height: h } = c;
  const pixels = c.getContext("2d")!.getImageData(0, 0, w, h).data;
  const samples: number[] = [];
  for (let y = Math.floor(h * 0.05); y < h * 0.95; y++)
    for (let x = Math.floor(w * 0.05); x < w * 0.95; x++) {
      const i = (y * w + x) * 4;
      if (pixels[i] + pixels[i + 1] + pixels[i + 2] < 435) samples.push(x, y);
    }
  if (samples.length < 250 || samples.length > w * h * 0.8)
    throw Error("No clear text lines found. Adjust the angle manually.");
  let best = 0,
    max = -1;
  const hist = new Uint32Array(h + 2 * w + 3);
  for (let a = -80; a <= 80; a++) {
    const slope = Math.tan((a * Math.PI) / 1800);
    hist.fill(0);
    for (let i = 0; i < samples.length; i += 2)
      hist[w + Math.round(samples[i + 1] + samples[i] * slope)]++;
    let score = 0;
    for (const count of hist) score += count * count;
    if (score > max) {
      max = score;
      best = a / 10;
    }
  }
  return best;
}
export function ScanDesk({ files, add, remove }: Collection) {
  const [num, go] = useState(1),
    [zoom, scale] = useState(100);
  const [settings, save] = useState(new Map<Input, Adjust>()),
    [preview, show] = useState<{ src: string; w: number; h: number }>();
  const current = Math.min(files.length, num),
    item = files[current - 1],
    s = settings.get(item) || defaults;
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
    show(undefined);
    drawScan(item, s, 1150)
      .then((c) => {
        if (live) show({ src: c.toDataURL(), w: c.width, h: c.height });
      })
      .catch(() => {
        if (live) out.warn("Unable to preview this image.");
      });
    return () => {
      live = false;
    };
  }, [item, s]);
  async function auto() {
    out.report("Finding text lines…");
    try {
      change({ angle: await deskew(item, s.turn) });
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
