import { format } from "./catalog";
import { useState, useEffect } from "react";
import { LoaderCircle, Save, Trash2, Plus, X } from "lucide-react";
import { render, type Input } from "./pdf";
import { Pager, useExport } from "./desk";
import { batch, type Recipe } from "./studioPdf";

export type Collection = {
  files: Input[];
  add: () => void;
  remove: (index: number) => void;
};
function Files({ files, add, remove }: Collection) {
  return (
    <div className="panel files">
      <div className="row">
        <h4>PDF files · {files.length}</h4>
        <button className="link right" onClick={add}>
          <Plus size={16} />
          Add files
        </button>
      </div>
      {files.map(({ file, count }, i) => (
        <div className="file" key={i}>
          <div className="info">
            <b>{file.name}</b>
            <p>
              {format(file.size)} · {count} pages
            </p>
          </div>
          <button
            aria-label="Remove file"
            className="icon"
            onClick={() => remove(i)}
          >
            <X />
          </button>
        </div>
      ))}
    </div>
  );
}
const defaultRecipe = {
  angle: 0,
  number: true,
  position: "Bottom center",
  stamp: "",
};
type Preset = { name: string; recipe: Recipe };
export function Batch(props: Collection) {
  const [recipe, set] = useState<Recipe>(defaultRecipe);
  const [presets, keep] = useState<Preset[]>(() => {
    try {
      return JSON.parse(localStorage.getItem("workflows") || "[]");
    } catch {
      return [];
    }
  });
  const [name, rename] = useState("");
  const out = useExport();
  useEffect(() => {
    out.clear();
  }, [props.files]);
  function update(p: Partial<Recipe>) {
    out.clear();
    set({ ...recipe, ...p });
  }
  function save(next: Preset[]) {
    try {
      localStorage.setItem("workflows", JSON.stringify(next));
      keep(next);
      rename("");
    } catch {
      out.warn("Local storage unavailable. You can still run this batch.");
    }
  }
  return (
    <div className="workgrid studio">
      <section inert={!!out.busy}>
        <Files {...props} />
        <div className="panel presets settings">
          <h4>Saved workflows</h4>
          {presets.map((p) => (
            <div className="row" key={p.name}>
              <button className="link" onClick={() => update(p.recipe)}>
                {p.name}
              </button>
              <button
                className="icon right"
                aria-label={"Delete " + p.name}
                onClick={() => save(presets.filter((q) => q !== p))}
              >
                <Trash2 />
              </button>
            </div>
          ))}
          <p>
            Save these settings, including watermark text, on this device. PDFs
            are never included.
          </p>
          <div className="row">
            <input
              value={name}
              placeholder="Workflow name"
              onChange={(e) => rename(e.target.value)}
            />
            <button
              className="secondary"
              disabled={
                !name.trim() || presets.some((p) => p.name === name.trim())
              }
              onClick={() => save([...presets, { name: name.trim(), recipe }])}
            >
              <Save size={16} />
              Save
            </button>
          </div>
        </div>
      </section>
      <section className="panel controls">
        <div className="settings" inert={!!out.busy}>
          <h4>Batch actions</h4>
          <label>
            Rotation
            <select
              value={recipe.angle}
              onChange={(e) => update({ angle: +e.target.value })}
            >
              {[0, 90, 180, 270].map((v) => (
                <option value={v} key={v}>
                  {v ? v + "° clockwise" : "Keep original"}
                </option>
              ))}
            </select>
          </label>
          <label>
            Watermark
            <input
              placeholder="Optional text"
              value={recipe.stamp}
              onChange={(e) => update({ stamp: e.target.value })}
            />
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={recipe.number}
              onChange={(e) => update({ number: e.target.checked })}
            />
            Add page numbers
          </label>
          {recipe.number && (
            <label>
              Position
              <select
                value={recipe.position}
                onChange={(e) => update({ position: e.target.value })}
              >
                {[
                  "Bottom center",
                  "Bottom right",
                  "Top center",
                  "Top right",
                ].map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </label>
          )}
          <p>Each PDF is processed separately and saved in a single ZIP.</p>
        </div>
        {out.action("Run batch", () => batch(props.files, recipe, out.report))}
      </section>
    </div>
  );
}
async function pair(files: Input[], n: number) {
  const docs = await Promise.all(
    files.map(async (f) => {
      if (n > f.count) return;
      const v = (await f.view!.getPage(n)).getViewport({ scale: 1 });
      return v;
    }),
  );
  const W = Math.max(...docs.map((d) => d?.width || 0)),
    H = Math.max(...docs.map((d) => d?.height || 0));
  const scale = Math.min(1300 / W, 1800 / H);
  const layers = await Promise.all(
    files.map(async (f, i) => {
      const c = document.createElement("canvas");
      c.width = Math.ceil(W * scale);
      c.height = Math.ceil(H * scale);
      const ctx = c.getContext("2d")!;
      ctx.fillStyle = "#ececf5";
      ctx.fillRect(0, 0, c.width, c.height);
      if (docs[i]) {
        const { canvas } = await render(f.view!, n, 0, 0, scale * 72);
        ctx.drawImage(canvas, 0, 0);
      }
      return {
        src: c.toDataURL(),
        pixels: ctx.getImageData(0, 0, c.width, c.height),
        ctx,
      };
    }),
  );
  const [a, b] = layers,
    src = a.pixels.data,
    dst = b.pixels.data;
  let changed = 0;
  for (let i = 0; i < src.length; i += 4) {
    const diff = Math.max(
      Math.abs(src[i] - dst[i]),
      Math.abs(src[i + 1] - dst[i + 1]),
      Math.abs(src[i + 2] - dst[i + 2]),
    );
    if (diff > 14) {
      changed++;
      src[i] = 236;
      src[i + 1] = 45;
      src[i + 2] = 100;
    } else for (let j = 0; j < 3; j++) src[i + j] = src[i + j] * 0.45 + 140;
  }
  a.ctx.putImageData(a.pixels, 0, 0);
  const detail = docs.some((v) => !v)
    ? "Page missing from one file"
    : changed
      ? Math.max(0.01, (400 * changed) / src.length).toFixed(2) +
        "% of rendered pixels differ"
      : "No visible differences detected";
  return {
    images: layers.map((l) => l.src),
    diff: a.ctx.canvas.toDataURL(),
    detail,
  };
}
export function Compare(props: Collection) {
  const { files } = props;
  const [num, go] = useState(1),
    [zoom, scale] = useState(100),
    [overlay, toggle] = useState(false);
  const [result, set] = useState<Awaited<ReturnType<typeof pair>>>(),
    [error, warn] = useState("");
  useEffect(() => {
    go(1);
  }, [files]);
  useEffect(() => {
    let live = true;
    set(undefined);
    warn("");
    if (files.length === 2)
      pair(files, num)
        .then((v) => {
          if (live) set(v);
        })
        .catch((e) => {
          if (live) warn(e.message);
        });
    return () => {
      live = false;
    };
  }, [files, num]);
  if (files.length !== 2) return <Files {...props} />;
  return (
    <section className="panel files compare">
      <div className="row compareHead">
        <button
          className={!overlay ? "primary" : "secondary"}
          onClick={() => toggle(false)}
        >
          Side by side
        </button>
        <button
          className={overlay ? "primary" : "secondary"}
          onClick={() => toggle(true)}
        >
          Highlight changes
        </button>
        <b role="status" className="right">
          {result?.detail}
        </b>
      </div>
      <Pager
        num={num}
        total={Math.max(...files.map((f) => f.count))}
        go={go}
        zoom={zoom}
        scale={scale}
      />
      <div className="board">
        {error ||
          (!result ? (
            <LoaderCircle className="spin" />
          ) : (
            <div className="pair" style={{ width: zoom + "%" }}>
              {overlay ? (
                <img
                  src={result.diff}
                  alt="Changed pixels highlighted in pink"
                />
              ) : (
                files.map((f, i) => (
                  <div key={i}>
                    <strong>
                      {f.count < num ? "No matching page" : f.file.name}
                    </strong>
                    <img src={result.images[i]} alt={"Document " + (i + 1)} />
                  </div>
                ))
              )}
            </div>
          ))}
      </div>
      <div className="row compareHead">
        <p>
          Pages are matched by number. Small rendering differences can appear in
          pink.
        </p>
        <button className="link right" onClick={() => props.remove(0)}>
          Replace first
        </button>
        <button className="link" onClick={() => props.remove(1)}>
          Replace second
        </button>
      </div>
    </section>
  );
}
