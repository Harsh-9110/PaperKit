import { memo, useContext, useEffect, useRef, useState } from "react";
import { PanelsTopLeft } from "lucide-react";
import { TabScope } from "./desk";
import { render, previewBlob, type Input } from "./pdf";

const itemHeight = 157;

// Keep work bounded even for documents with thousands of pages.
const Thumbnail = memo(function Thumbnail({
  input,
  num,
}: {
  input: Input;
  num: number;
}) {
  const [src, set] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    let url = "";
    const job = requestIdleCallback(
      async () => {
        try {
          const { canvas } = await render(
            input.view!,
            num,
            154,
            0,
            0,
            controller.signal,
          );
          const blob = await previewBlob(canvas, "image/jpeg");
          if (!controller.signal.aborted) {
            url = URL.createObjectURL(blob);
            set(url);
          }
        } catch {
          /* The page number stays usable if a preview cannot render. */
        }
      },
      { timeout: 500 },
    );
    return () => {
      cancelIdleCallback(job);
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [input, num]);
  return src ? (
    <img src={src} alt="" draggable={false} />
  ) : (
    <span className="blankSheet" />
  );
});

export const PageRail = memo(function PageRail({
  input,
  num,
  go,
  busy,
  ready,
}: {
  input: Input;
  num: number;
  go: (page: number) => void;
  busy: boolean;
  ready: boolean;
}) {
  const { active } = useContext(TabScope);
  const list = useRef<HTMLDivElement>(null);
  const [warmed, warm] = useState(false);
  useEffect(() => {
    if (ready) warm(true);
  }, [ready]);
  const [height, resize] = useState(0);
  const [first, offset] = useState(0);
  useEffect(() => {
    const div = list.current!;
    const observer = new ResizeObserver(() => resize(div.clientHeight));
    observer.observe(div);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!active || !height) return;
    const div = list.current!;
    const y = (num - 1) * itemHeight;
    if (y < div.scrollTop || y + itemHeight > div.scrollTop + height)
      div.scrollTop = Math.max(0, y - (height - itemHeight) / 2);
    offset(Math.floor(div.scrollTop / itemHeight));
  }, [num, active, height]);
  const start = Math.max(0, first - 1);
  const end = Math.min(input.count, first + Math.ceil(height / itemHeight) + 2);
  return (
    <section className="panel rail" aria-label="Page thumbnails" inert={busy}>
      <h4>
        <PanelsTopLeft size={17} />
        Pages
      </h4>
      <div
        ref={list}
        className="thumbList"
        onScroll={(e) =>
          offset(Math.floor(e.currentTarget.scrollTop / itemHeight))
        }
      >
        <div style={{ height: input.count * itemHeight }}>
          {active &&
            height > 0 &&
            Array.from({ length: end - start }, (_, i) => {
              const n = start + i + 1;
              return (
                <button
                  key={n}
                  aria-current={n === num ? "page" : undefined}
                  aria-label={"Go to page " + n}
                  style={{ top: (n - 1) * itemHeight, height: itemHeight }}
                  onClick={() => go(n)}
                >
                  <span className="paperThumb">
                    {warmed && <Thumbnail input={input} num={n} />}
                  </span>
                  <span>{n}</span>
                </button>
              );
            })}
        </div>
      </div>
    </section>
  );
});
