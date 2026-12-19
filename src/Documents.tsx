import { useState, useEffect, useRef } from "react";
import { LoaderCircle, RotateCcw } from "lucide-react";
import { dispose, open, type Input } from "./pdf";
import {
  exportPdf,
  fieldsFor,
  baseTrim,
  type Trim,
  type Field,
  type Answers,
  type Value,
} from "./studioPdf";
import { fitSheet, Pager, useDirty, useExport, usePage } from "./desk";

export function Crop({ input }: { input: Input }) {
  const [num, go] = useState(1),
    [zoom, scale] = useState(100);
  const { page, failed } = usePage(input, num);
  const [trim, set] = useState<Trim>(baseTrim),
    [range, pages] = useState("");
  const out = useExport();
  const frame = useRef<HTMLDivElement>(null);
  function change(next: Partial<Trim>) {
    set({ ...trim, ...next });
    out.clear();
  }
  const opposite = {
    top: "bottom",
    left: "right",
    right: "left",
    bottom: "top",
  } as const;
  function update(k: keyof Trim, n: number) {
    change({
      [k]:
        Math.round(Math.min(99 - trim[opposite[k]], Math.max(0, n)) * 10) / 10,
    });
  }
  return (
    <div className="workgrid studio">
      <section className="panel files canvasPanel" inert={!!out.busy}>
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
              <div
                className="sheet art"
                ref={frame}
                style={fitSheet(page, zoom)}
              >
                <div className="preview">
                  <img src={page.src} alt="Crop preview" draggable={false} />
                </div>
                <div
                  className="crop"
                  style={{
                    inset:
                      [trim.top, trim.right, trim.bottom, trim.left].join(
                        "% ",
                      ) + "%",
                  }}
                >
                  {(Object.keys(trim) as (keyof Trim)[]).map((k) => (
                    <div
                      className={"edge " + k}
                      key={k}
                      onPointerDown={(e) =>
                        e.currentTarget.setPointerCapture(e.pointerId)
                      }
                      onPointerMove={(e) => {
                        if (!e.currentTarget.hasPointerCapture(e.pointerId))
                          return;
                        const r = frame.current!.getBoundingClientRect();
                        const x = (e.clientX - r.left) / r.width,
                          y = (e.clientY - r.top) / r.height;
                        update(
                          k,
                          100 *
                            { top: y, left: x, right: 1 - x, bottom: 1 - y }[k],
                        );
                      }}
                    />
                  ))}
                </div>
              </div>
            ))}
        </div>
      </section>
      <section className="panel controls">
        <div className="settings" inert={!!out.busy}>
          <div className="row">
            <h4>Crop margins</h4>
            <button
              className="link right"
              onClick={() => change({ top: 0, bottom: 0, left: 0, right: 0 })}
            >
              <RotateCcw size={15} />
              Reset
            </button>
          </div>
          <p>
            Drag the page edges or enter the percentage to trim from each side.
          </p>
          <div className="two">
            {(Object.keys(trim) as (keyof Trim)[]).map((k) => (
              <label key={k}>
                {k[0].toUpperCase() + k.slice(1)} (%)
                <input
                  type="number"
                  min={0}
                  step={0.1}
                  max={99 - trim[opposite[k]]}
                  value={trim[k]}
                  onChange={(e) => update(k, Number(e.target.value))}
                />
              </label>
            ))}
          </div>
          {page && (
            <b>
              {((page.w * (100 - trim.left - trim.right)) / 100).toFixed(1)} ×{" "}
              {((page.h * (100 - trim.top - trim.bottom)) / 100).toFixed(1)} pt
            </b>
          )}
          <label>
            Apply to pages
            <input
              value={range}
              placeholder="All pages"
              onChange={(e) => {
                pages(e.target.value);
                out.clear();
              }}
            />
          </label>
          <div className="row">
            <button
              className="link"
              onClick={() => {
                pages(String(num));
                out.clear();
              }}
            >
              Current page
            </button>
            <button
              className="link right"
              onClick={() => {
                pages("");
                out.clear();
              }}
            >
              All pages
            </button>
          </div>
          <p>
            Use ranges like 1, 3-5. Cropping only hides content. Hidden content
            is recoverable.
          </p>
        </div>
        {out.action("Crop PDF", () =>
          exportPdf(input, { type: "crop", trim, range }),
        )}
      </section>
    </div>
  );
}
function FormField({
  field: f,
  value,
  edit,
}: {
  field: Field;
  value: Value;
  edit: (v: Value) => void;
}) {
  const attrs = { disabled: f.readonly, "aria-label": f.name };
  const title = f.name + (f.readonly ? " (read only)" : "");
  if (f.kind === "check")
    return (
      <label className="check">
        <input
          type="checkbox"
          {...attrs}
          checked={!!value}
          onChange={(e) => edit(e.target.checked)}
        />
        {title}
      </label>
    );
  if (f.choices) {
    const selected = Array.isArray(value) ? value : [String(value)];
    return (
      <label>
        {title}
        <select
          {...attrs}
          multiple={f.multi}
          value={f.multi ? selected : selected[0] || ""}
          onChange={(e) =>
            edit(
              f.kind === "radio"
                ? e.target.value
                : [...e.target.selectedOptions]
                    .map((o) => o.value)
                    .filter(Boolean),
            )
          }
        >
          {!f.multi && <option value="">Choose an option</option>}
          {f.choices.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </label>
    );
  }
  const props = {
    ...attrs,
    value: String(value),
    maxLength: f.limit,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      edit(e.target.value),
  };
  return (
    <label>
      {title}
      {f.kind === "paragraph" ? (
        <textarea rows={3} {...props} />
      ) : (
        <input {...props} />
      )}
    </label>
  );
}
export function Forms({ input }: { input: Input }) {
  const [num, go] = useState(1),
    [zoom, scale] = useState(100);
  const [fields, show] = useState<Field[]>(),
    [answers, change] = useState<Answers>({}),
    [saved, remember] = useState<Answers>(answers);
  const [preview, set] = useState<Input>(),
    [notice, warn] = useState(""),
    [loading, wait] = useState(false);
  const out = useExport();
  const { page, failed } = usePage(preview || input, num);
  const dirty = Object.keys(answers).length > 0;
  useDirty(answers !== saved && dirty);
  useEffect(() => {
    fieldsFor(input)
      .then(show)
      .catch((e) => warn(e.message));
  }, [input]);
  function prepare() {
    return exportPdf(input, { type: "forms", answers });
  }
  useEffect(() => {
    if (!dirty) {
      set(undefined);
      return;
    }
    let active = true,
      item: Input | undefined;
    wait(true);
    warn("");
    const timer = setTimeout(async () => {
      try {
        const result = await prepare();
        item = await open(new File([result.blob], result.name), false);
        if (active) set(item);
        else dispose(item);
      } catch (e) {
        if (active) {
          set(undefined);
          warn((e as Error).message);
        }
      } finally {
        if (active) wait(false);
      }
    }, 360);
    return () => {
      clearTimeout(timer);
      active = false;
      if (item) dispose(item);
    };
  }, [answers]);
  return (
    <div className="workgrid studio">
      <section className="panel files canvasPanel">
        <Pager
          num={num}
          total={input.count}
          go={go}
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
                  <img src={page.src} alt="Form preview" />
                </div>
              </div>
            ))}
        </div>
      </section>
      <section className="panel controls">
        <div className="row">
          <h4>Form fields</h4>
          {fields && <span className="count">{fields.length}</span>}
          {loading && <LoaderCircle className="spin right" size={17} />}
        </div>
        {notice && (
          <p role="alert" className="error">
            {notice}
          </p>
        )}
        {!fields && !notice && <p>Reading form…</p>}
        {fields &&
          (fields.length === 0 ? (
            <p>
              No supported form fields found. Use Edit PDF to add text to a flat
              document.
            </p>
          ) : (
            <>
              <div className="settings fields" inert={!!out.busy}>
                {fields.map((f) => (
                  <FormField
                    key={f.name}
                    field={f}
                    value={
                      Object.hasOwn(answers, f.name) ? answers[f.name] : f.value
                    }
                    edit={(v) => {
                      change({ ...answers, [f.name]: v });
                      out.clear();
                    }}
                  />
                ))}
              </div>
              <p>
                Changes appear in the preview. Fields stay editable in the saved
                PDF.
              </p>
              {out.action(
                "Save filled PDF",
                prepare,
                !dirty || loading || !!notice,
                () => remember(answers),
              )}
              <button
                className="link"
                disabled={!dirty}
                onClick={() => {
                  change({});
                  out.clear();
                  wait(false);
                  warn("");
                }}
              >
                Reset fields
              </button>
            </>
          ))}
      </section>
    </div>
  );
}
