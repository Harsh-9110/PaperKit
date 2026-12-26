import { OpenWith } from "./SaveFile";
import { PageRail } from "./PageRail";
import { useCallback, useContext, useEffect, useRef, useState } from "react";
import {
  Signature,
  Minimize2,
  ScanText,
  RotateCw,
  ArrowUpRight,
  MousePointer2,
  Type,
  PenTool,
  Highlighter,
  Square,
  Circle,
  ImagePlus,
  Slash,
  Undo2,
  Redo2,
  Copy,
  Trash2,
  ArrowUp,
  ArrowDown,
  LoaderCircle,
} from "lucide-react";
import type { Input } from "./pdf";
import { exportPdf, type Mark, type Kind, type Point } from "./studioPdf";
import {
  TabScope,
  fitSheet,
  Pager,
  useDirty,
  usePage,
  useExport,
} from "./desk";

const modes = [
  ["select", "Select", MousePointer2],
  ["text", "Text", Type],
  ["pen", "Draw", PenTool],
  ["highlight", "Highlight", Highlighter],
  ["box", "Rectangle", Square],
  ["oval", "Ellipse", Circle],
  ["line", "Line", Slash],
  ["image", "Image", ImagePlus],
] as const;
type Mode = Kind | "select";
const clamp = (x: number, max: number) => Math.max(0, Math.min(max, x));
const label = (m: Mark) =>
  m.kind === "text"
    ? m.content || "Empty text"
    : modes.find((t) => t[0] === m.kind)![1];
const palette = [
  "#22223a",
  "#6945ee",
  "#2263dd",
  "#0a9f79",
  "#ed4666",
  "#ffbf18",
];
function measure(m: Mark) {
  const ctx = document.createElement("canvas").getContext("2d")!;
  ctx.font = m.size + "px Arial";
  const lines = m.content.split("\n");
  return {
    ...m,
    w: Math.max(12, ...lines.map((line) => ctx.measureText(line).width)),
    h: m.size * 1.2 * lines.length,
  };
}
function picture(m: Mark) {
  const { kind, x, y, w, h, size, ink, content } = m;
  const style = { stroke: ink, strokeWidth: size, fill: "none" };
  if (kind === "image")
    return (
      <image
        x={x}
        y={y}
        width={w}
        height={h}
        href={content}
        preserveAspectRatio="none"
      />
    );
  if (kind === "text")
    return (
      <text fill={ink} fontSize={size} fontFamily="Arial" xmlSpace="preserve">
        {content.split("\n").map((line, i) => (
          <tspan key={i} x={x} y={y + size * (1 + i * 1.2)}>
            {line}
          </tspan>
        ))}
      </text>
    );
  if (kind === "box")
    return <rect x={x} y={y} width={w} height={h} {...style} />;
  if (kind === "highlight")
    return <rect x={x} y={y} width={w} height={h} fill={ink} opacity={0.35} />;
  if (kind === "oval")
    return (
      <ellipse cx={x + w / 2} cy={y + h / 2} rx={w / 2} ry={h / 2} {...style} />
    );
  return (
    <polyline
      points={m.points
        .map((p) => [x + p.x * w, y + p.y * h].join(","))
        .join(" ")}
      strokeLinejoin="round"
      strokeLinecap="round"
      {...style}
    />
  );
}
function stroke(mark: Mark, pts: Point[]) {
  let x = Infinity,
    y = Infinity,
    right = 0,
    bottom = 0;
  for (const p of pts) {
    x = Math.min(x, p.x);
    y = Math.min(y, p.y);
    right = Math.max(right, p.x);
    bottom = Math.max(bottom, p.y);
  }
  const w = Math.max(1, right - x),
    h = Math.max(1, bottom - y);
  return {
    ...mark,
    x,
    y,
    w,
    h,
    points: pts.map((p) => ({ x: (p.x - x) / w, y: (p.y - y) / h })),
  };
}
type Drag = {
  start: Point;
  mark: Mark;
  action: "draw" | "move" | "resize";
  path: Point[];
};
export function Editor({ input }: { input: Input }) {
  const [num, go] = useState(1),
    [zoom, scale] = useState(100);
  const { page, failed } = usePage(input, num, 1500);
  const W = page?.w || 612,
    H = page?.h || 792;
  const [mode, tool] = useState<Mode>("text"),
    [ink, color] = useState(palette[0]),
    [size, font] = useState(20),
    [weight, width] = useState(3),
    [content, text] = useState("");
  const [marks, set] = useState<Mark[]>([]),
    [past, before] = useState<Mark[][]>([]),
    [future, after] = useState<Mark[][]>([]);
  const [selection, select] = useState<number>(),
    [draft, draw] = useState<Mark>(),
    [saved, remember] = useState<Mark[]>(marks);
  const [pending, drag] = useState<Drag>();
  const seq = useRef(0),
    file = useRef<HTMLInputElement>(null),
    entry = useRef<HTMLTextAreaElement>(null);
  const out = useExport();
  useDirty(marks !== saved);
  const { active } = useContext(TabScope);
  const openWith = useContext(OpenWith);
  const turnTo = useCallback((i: number) => {
    select(undefined);
    go(i);
  }, []);
  const selected = marks.find((m) => m.id === selection && m.page === num);
  const onPage = marks.filter((m) => m.page === num);
  const current = selected?.kind || mode;
  function fit(m: Mark) {
    if (m.kind === "text") m = measure(m);
    return { ...m, x: clamp(m.x, W - m.w), y: clamp(m.y, H - m.h) };
  }
  function commit(next: Mark[]) {
    before([...past.slice(-79), marks]);
    after([]);
    set(next);
    out.clear();
  }
  function put(m: Mark) {
    const value = fit(m);
    commit(
      marks.some((t) => t.id === m.id)
        ? marks.map((t) => (t.id === m.id ? value : t))
        : [...marks, value],
    );
    select(m.id);
    tool("select");
  }
  function change(patch: Partial<Mark>) {
    if (selected) put({ ...selected, ...patch });
  }
  function undo(redo = false) {
    const list = redo ? future : past;
    if (!list.length) return;
    const next = list.at(-1)!;
    if (redo) {
      before([...past, marks]);
      after(future.slice(0, -1));
    } else {
      after([...future, marks]);
      before(past.slice(0, -1));
    }
    const altered =
      next.length < marks.length
        ? marks.find((m) => !next.includes(m))
        : next.find((m, i) => m !== marks[i]);
    if (altered) go(altered.page);
    set(next);
    select(undefined);
    tool("select");
    out.clear();
  }
  function remove() {
    commit(marks.filter((m) => m !== selected));
    select(undefined);
  }
  function order(d: number) {
    if (!selected) return;
    const other = onPage[onPage.indexOf(selected) + d];
    if (other)
      commit(
        marks.map((m) => (m === other ? selected : m === selected ? other : m)),
      );
  }
  useEffect(() => {
    if (!active) return;
    function shortcut(e: KeyboardEvent) {
      if (
        document.querySelector("dialog[open]") ||
        document.querySelector("main[inert]")
      )
        return;
      if (
        (e.target as Element).closest("input,textarea,select") ||
        pending ||
        out.busy
      )
        return;
      const key = e.key.toLowerCase();
      if (e.ctrlKey || e.metaKey) {
        if (["z", "y"].includes(key)) {
          e.preventDefault();
          undo(key === "y" || e.shiftKey);
        }
      } else if (key === "escape") {
        select(undefined);
        tool("select");
      } else if (selected) {
        if (key === "backspace" || key === "delete") {
          e.preventDefault();
          remove();
        }
        if (key.startsWith("arrow")) {
          e.preventDefault();
          const n = e.shiftKey ? 10 : 1;
          change({
            x:
              selected.x +
              (key === "arrowright" ? n : key === "arrowleft" ? -n : 0),
            y:
              selected.y +
              (key === "arrowdown" ? n : key === "arrowup" ? -n : 0),
          });
        }
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  });
  function newMark(kind: Kind, pos: Point): Mark {
    return {
      id: ++seq.current,
      page: num,
      ...pos,
      kind,
      w: 1,
      h: 1,
      ink,
      size: kind === "text" ? size : weight,
      points: [],
      content: "",
    };
  }
  function pos(e: React.PointerEvent<SVGSVGElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    return {
      x: clamp(((e.clientX - r.left) / r.width) * W, W),
      y: clamp(((e.clientY - r.top) / r.height) * H, H),
    };
  }
  function begin(e: React.PointerEvent<SVGSVGElement>) {
    if (!e.isPrimary || e.button !== 0 || pending) return;
    const start = pos(e);
    const target = (e.target as Element).closest("[data-object]");
    const hit = onPage.find(
      (m) => String(m.id) === target?.getAttribute("data-object"),
    );
    e.currentTarget.setPointerCapture(e.pointerId);
    if (mode === "select") {
      select(hit?.id);
      if (hit)
        drag({
          start,
          mark: hit,
          action: (e.target as Element).hasAttribute("data-handle")
            ? "resize"
            : "move",
          path: [],
        });
    } else if (mode === "text") {
      put({ ...newMark("text", start), content: content || "Your text" });
      text("");
      requestAnimationFrame(() => entry.current?.select());
    } else if (mode !== "image") {
      const mark = newMark(mode, start);
      drag({ start, mark, action: "draw", path: [start] });
    }
  }
  function motion(e: React.PointerEvent<SVGSVGElement>, end = false) {
    if (!pending || !e.isPrimary) return;
    const { mark: m, start, action, path } = pending,
      p = pos(e),
      dx = p.x - start.x,
      dy = p.y - start.y;
    let result: Mark;
    if (action === "move") result = fit({ ...m, x: m.x + dx, y: m.y + dy });
    else if (action === "resize") {
      const w = Math.max(6, Math.min(m.w + dx, W - m.x)),
        h = Math.max(6, Math.min(m.h + dy, H - m.y));
      const ratio = Math.min(w / m.w, (H - m.y) / m.h);
      if (m.kind === "text")
        result = fit({
          ...m,
          size: Math.max(5, Math.min(160, Math.round(m.size * ratio))),
        });
      else if (m.kind === "image")
        result = { ...m, w: m.w * ratio, h: m.h * ratio };
      else result = { ...m, w, h };
    } else {
      if (m.kind === "pen") path.push(p);
      result = stroke(m, m.kind === "pen" ? path : [start, p]);
    }
    if (!end) {
      draw(result);
      return;
    }
    drag(undefined);
    draw(undefined);
    if (action === "draw" && Math.max(result.w, result.h) < 3) return;
    if (action !== "draw" && !dx && !dy) return;
    put(result);
  }
  async function addImage(f: File) {
    try {
      if (!/\.(png|jpe?g)$/i.test(f.name)) throw Error();
      const image = await createImageBitmap(f),
        c = document.createElement("canvas");
      const factor = Math.min(1, 3000 / Math.max(image.width, image.height));
      c.width = Math.max(1, image.width * factor);
      c.height = Math.max(1, image.height * factor);
      c.getContext("2d")!.drawImage(image, 0, 0, c.width, c.height);
      image.close();
      const k = Math.min((W * 0.42) / c.width, (H * 0.42) / c.height),
        w = c.width * k,
        h = c.height * k;
      put({
        ...newMark("image", { x: (W - w) / 2, y: (H - h) / 2 }),
        w,
        h,
        content: c.toDataURL(),
      });
    } catch {
      out.warn("Choose a readable JPG or PNG image.");
    }
  }
  function activate(t: Mode) {
    if (t === "image") return file.current?.click();
    select(undefined);
    tool(t);
    color(t === "highlight" ? palette[5] : palette[0]);
  }
  const shown = draft
    ? pending?.action === "draw"
      ? [...onPage, draft]
      : onPage.map((m) => (m.id === draft.id ? draft : m))
    : onPage;
  return (
    <div className="workgrid studio hasRail">
      <PageRail
        input={input}
        num={num}
        go={turnTo}
        busy={!!out.busy}
        ready={!!page}
      />
      <section className="panel files canvasPanel" inert={!!out.busy}>
        <div className="toolsBar">
          {modes.map(([id, title, Icon]) => (
            <button
              key={id}
              type="button"
              disabled={id === "image" && !page}
              onClick={() => activate(id)}
              aria-pressed={mode === id}
              aria-label={title}
              title={title}
            >
              <Icon size={19} />
              <span>{title}</span>
            </button>
          ))}
          <div className="row right">
            <button
              aria-label="Undo"
              title="Undo (Ctrl Z)"
              disabled={!past.length}
              onClick={() => undo()}
            >
              <Undo2 />
            </button>
            <button
              aria-label="Redo"
              title="Redo (Ctrl Y)"
              disabled={!future.length}
              onClick={() => undo(true)}
            >
              <Redo2 />
            </button>
          </div>
        </div>
        <input
          hidden
          type="file"
          accept=".jpg,.jpeg,.png"
          aria-label="Insert image"
          ref={file}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void addImage(f);
            e.target.value = "";
          }}
        />
        <Pager
          num={num}
          total={input.count}
          go={turnTo}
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
                  <img src={page.src} alt={"Page " + num} draggable={false} />
                </div>
                <svg
                  viewBox={"0 0 " + W + " " + H}
                  preserveAspectRatio="none"
                  style={{
                    cursor:
                      mode === "select"
                        ? "default"
                        : mode === "text"
                          ? "text"
                          : "crosshair",
                  }}
                  onPointerDown={begin}
                  onPointerMove={(e) => motion(e)}
                  onPointerUp={(e) => motion(e, true)}
                  onPointerCancel={() => {
                    drag(undefined);
                    draw(undefined);
                  }}
                >
                  {shown.map((m) => (
                    <g
                      key={m.id}
                      data-object={m.id}
                      style={{ cursor: mode === "select" ? "move" : undefined }}
                    >
                      {picture(m)}
                      <rect
                        x={m.x - 2}
                        y={m.y - 2}
                        width={m.w + 4}
                        height={m.h + 4}
                        fill="transparent"
                        stroke={selection === m.id ? "#6945ee" : "none"}
                        strokeDasharray="4 2"
                        strokeWidth="1.4"
                        vectorEffect="non-scaling-stroke"
                      />
                      {selection === m.id && (
                        <circle
                          data-handle=""
                          cx={m.x + m.w}
                          cy={m.y + m.h}
                          r={Math.max(4, W / 95)}
                          fill="#6846ee"
                          stroke="white"
                          strokeWidth="1.5"
                          style={{ cursor: "nwse-resize" }}
                        />
                      )}
                    </g>
                  ))}
                </svg>
              </div>
            ))}
        </div>
      </section>
      <section className="panel controls">
        <div className="settings" inert={!!out.busy}>
          <h4>
            {selected
              ? "Object properties"
              : modes.find((t) => t[0] === mode)?.[1]}
          </h4>
          <p>
            {selected
              ? "Drag to move. Resize with the purple handle."
              : mode === "select"
                ? "Select an object or choose a drawing tool."
                : mode === "text"
                  ? "Click the page to place your text."
                  : "Drag across the page to draw."}
          </p>
          {current === "text" && (
            <label>
              Text
              <textarea
                ref={entry}
                rows={3}
                placeholder="Enter your text"
                value={selected?.content ?? content}
                onChange={(e) =>
                  selected
                    ? change({ content: e.target.value })
                    : text(e.target.value)
                }
              />
            </label>
          )}
          {current !== "select" && current !== "image" && (
            <>
              <div className="row colors">
                {palette.map((v) => (
                  <button
                    aria-label={"Use " + v}
                    key={v}
                    style={{ background: v }}
                    aria-pressed={(selected?.ink || ink) === v}
                    onClick={() => (selected ? change({ ink: v }) : color(v))}
                  />
                ))}
                <input
                  type="color"
                  aria-label="Custom color"
                  value={selected?.ink || ink}
                  onChange={(e) =>
                    selected
                      ? change({ ink: e.target.value })
                      : color(e.target.value)
                  }
                />
              </div>
              {current !== "highlight" && (
                <label>
                  {current === "text" ? "Font size" : "Stroke"} ·{" "}
                  {selected?.size ?? (current === "text" ? size : weight)} pt
                  <input
                    type="range"
                    min={current === "text" ? 5 : 1}
                    max={current === "text" ? 100 : 24}
                    value={
                      selected?.size ?? (current === "text" ? size : weight)
                    }
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      if (selected) change({ size: v });
                      else if (current === "text") font(v);
                      else width(v);
                    }}
                  />
                </label>
              )}
            </>
          )}
          {selected && (
            <div className="row edits">
              <button
                className="icon"
                title="Move forward"
                aria-label="Move forward"
                disabled={selected === onPage.at(-1)}
                onClick={() => order(1)}
              >
                <ArrowUp />
              </button>
              <button
                className="icon"
                title="Move backward"
                aria-label="Move backward"
                disabled={selected === onPage[0]}
                onClick={() => order(-1)}
              >
                <ArrowDown />
              </button>
              <button
                className="icon"
                title="Duplicate"
                aria-label="Duplicate"
                onClick={() =>
                  put({
                    ...selected,
                    id: ++seq.current,
                    x: selected.x + 12,
                    y: selected.y + 12,
                  })
                }
              >
                <Copy />
              </button>
              <button
                className="icon right"
                title="Delete"
                aria-label="Delete object"
                onClick={remove}
              >
                <Trash2 />
              </button>
            </div>
          )}
          <div className="row">
            <b>Objects on page</b>
            <span className="count">{onPage.length}</span>
          </div>
          {onPage.length > 0 && (
            <div className="layers">
              {onPage
                .slice()
                .reverse()
                .map((m) => (
                  <button
                    key={m.id}
                    aria-pressed={selection === m.id}
                    aria-label={"Select object " + label(m)}
                    onClick={() => {
                      tool("select");
                      select(m.id);
                    }}
                  >
                    <i style={{ background: m.ink }} />
                    <span>{label(m)}</span>
                  </button>
                ))}
            </div>
          )}
        </div>
        {out.action(
          "Export PDF",
          () => exportPdf(input, { type: "edit", marks }),
          !marks.length,
          () => remember(marks),
        )}
        <small>
          {marks.length} {marks.length === 1 ? "object" : "objects"} across{" "}
          {input.count} {input.count === 1 ? "page" : "pages"}
        </small>
        {openWith && !out.busy && (
          <div className="quickTools">
            <h4>Open original in</h4>
            {(
              [
                ["sign", "Sign PDF", Signature],
                ["ocr", "OCR PDF", ScanText],
                ["compress", "Compress PDF", Minimize2],
                ["rotate", "Rotate PDF", RotateCw],
              ] as const
            ).map(([id, name, Icon]) => (
              <button key={id} onClick={() => openWith(input.file, id)}>
                <Icon size={17} />
                {name}
                <ArrowUpRight size={14} className="right" />
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
