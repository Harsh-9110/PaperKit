import { useState } from "react";
import { LoaderCircle, Trash2, Undo2, ShieldCheck } from "lucide-react";
import { useDirty, usePage, Pager, fitSheet, useExport } from "./desk";
import type { Input } from "./pdf";
import { imageCopy, type Region } from "./raster";

function point(e: React.PointerEvent<HTMLDivElement>) {
  const r = e.currentTarget.getBoundingClientRect();
  const bound = (n: number) => Math.min(1, Math.max(0, n));
  return {
    x: bound((e.clientX - r.left) / r.width),
    y: bound((e.clientY - r.top) / r.height),
  };
}
export function Redact({ input }: { input: Input }) {
  const [num, go] = useState(1),
    [zoom, scale] = useState(100),
    [regions, set] = useState<Region[]>([]);
  const [origin, start] = useState<{ x: number; y: number }>(),
    [draft, draw] = useState<Region>(),
    [saved, remember] = useState<Region[]>();
  const { page, failed } = usePage(input, num, 1500);
  const out = useExport();
  useDirty(!!regions.length && saved !== regions);
  function change(next: Region[]) {
    set(next);
    out.clear();
  }
  function move(e: React.PointerEvent<HTMLDivElement>, end = false) {
    if (!origin || !e.isPrimary) return;
    const p = point(e);
    const region = {
      page: num,
      x: Math.min(p.x, origin.x),
      y: Math.min(p.y, origin.y),
      w: Math.abs(p.x - origin.x),
      h: Math.abs(p.y - origin.y),
    };
    if (!end) {
      draw(region);
      return;
    }
    start(undefined);
    draw(undefined);
    if (region.w > 0.002 && region.h > 0.002) change([...regions, region]);
  }
  const list = regions.filter((r) => r.page === num);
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
                className="sheet art maskSheet"
                style={fitSheet(page, zoom)}
                onPointerDown={(e) => {
                  if (e.button === 0 && e.isPrimary) {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    start(point(e));
                  }
                }}
                onPointerMove={(e) => move(e)}
                onPointerUp={(e) => move(e, true)}
                onPointerCancel={() => {
                  start(undefined);
                  draw(undefined);
                }}
              >
                <div className="preview">
                  <img draggable={false} alt={"Page " + num} src={page.src} />
                </div>
                {(draft ? [...list, draft] : list).map((m, i) => (
                  <span
                    className="blackout"
                    key={i}
                    style={{
                      left: m.x * 100 + "%",
                      top: m.y * 100 + "%",
                      width: m.w * 100 + "%",
                      height: m.h * 100 + "%",
                    }}
                  />
                ))}
              </div>
            ))}
        </div>
      </section>
      <section className="panel controls">
        <div className="settings" inert={!!out.busy}>
          <div className="row">
            <h4>Redaction areas</h4>
            <span className="count">{regions.length}</span>
          </div>
          <p>
            Drag a box over each sensitive area. Leave a little extra space
            around every edge.
          </p>
          <div className="row">
            <button
              className="link"
              disabled={!regions.length}
              onClick={() => {
                go(regions.at(-1)!.page);
                change(regions.slice(0, -1));
              }}
            >
              <Undo2 size={16} />
              Undo last
            </button>
            <button
              className="link right"
              disabled={!list.length}
              onClick={() => change(regions.filter((r) => r.page !== num))}
            >
              Clear page
            </button>
          </div>
          {regions.length > 0 && (
            <div className="regionList">
              {regions.map((r, i) => (
                <div key={i} className="row">
                  <button className="link" onClick={() => go(r.page)}>
                    Area {i + 1} · Page {r.page}
                  </button>
                  <button
                    aria-label={"Remove area " + (i + 1)}
                    className="icon right"
                    onClick={() => change(regions.filter((item) => item !== r))}
                  >
                    <Trash2 />
                  </button>
                </div>
              ))}
            </div>
          )}
          <p className="advice">
            The new PDF contains page images only. Masked pixels are replaced
            before saving. Text, forms, links and original metadata are omitted
            on all pages. Review the saved copy before sharing.
          </p>
        </div>
        {out.action(
          "Apply redactions",
          () => imageCopy(input, regions, out.report),
          !regions.length,
          () => remember(regions),
        )}
        <small className="row">
          <ShieldCheck size={16} />
          Original file stays unchanged
        </small>
      </section>
    </div>
  );
}
