import { SaveFile } from "./SaveFile";
import { useEffect, useState, useMemo, createContext, useContext } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  LoaderCircle,
  Plus,
  Minus,
} from "lucide-react";
import { previewBlob, render, type Input, type Result } from "./pdf";
import { format } from "./catalog";

export function usePage(input: Input, num: number, width = 1250) {
  const [result, set] = useState<{
    src: string;
    w: number;
    h: number;
    item: Input;
    num: number;
  }>();
  // Hold at most three compressed previews for the current document and zoom.
  const cache = useMemo(
    () => new Map<number, { blob: Blob; w: number; h: number }>(),
    [input, width],
  );
  const [failed, error] = useState("");
  useEffect(() => {
    const controller = new AbortController(),
      signal = controller.signal;
    let url = "";
    error("");
    async function load() {
      let preview = cache.get(num);
      if (!preview) {
        const { canvas, w, h } = await render(
          input.view!,
          num,
          width,
          0,
          0,
          signal,
        );
        signal.throwIfAborted();
        const blob = await previewBlob(canvas);
        signal.throwIfAborted();
        preview = { blob, w, h };
      }
      cache.delete(num);
      if (preview.blob.size <= 4 * 1024 * 1024) cache.set(num, preview);
      if (cache.size > 3) cache.delete(cache.keys().next().value!);
      url = URL.createObjectURL(preview.blob);
      set({ src: url, w: preview.w, h: preview.h, item: input, num });
    }
    if (num <= input.count)
      void load().catch((e) => {
        if (!signal.aborted) error(e.message);
      });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [input, num, width, cache]);
  return {
    page: result?.item === input && result.num === num ? result : undefined,
    failed,
  };
}
export function fitSheet(page: { w: number; h: number }, zoom: number) {
  return {
    width: zoom + "%",
    maxWidth:
      "calc((clamp(400px, 66vh, 980px) - 54px) * " +
      ((page.w / page.h) * zoom) / 100 +
      ")",
  };
}
export function Pager({
  num,
  total,
  go,
  zoom,
  scale,
}: {
  num: number;
  total: number;
  go: (i: number) => void;
  zoom?: number;
  scale?: (v: number) => void;
}) {
  return (
    <div className="row docNav">
      <button
        className="icon"
        aria-label="Previous page"
        disabled={num <= 1}
        onClick={() => go(num - 1)}
      >
        <ChevronLeft />
      </button>
      <span>
        Page {num} of {total}
      </span>
      <button
        className="icon"
        aria-label="Next page"
        disabled={num >= total}
        onClick={() => go(num + 1)}
      >
        <ChevronRight />
      </button>
      {scale && zoom && (
        <>
          <button
            className="icon right"
            aria-label="Zoom out"
            disabled={zoom === 50}
            onClick={() => scale(zoom - 25)}
          >
            <Minus />
          </button>
          <button onClick={() => scale(100)} title="Fit page">
            {zoom}%
          </button>
          <button
            className="icon"
            aria-label="Zoom in"
            disabled={zoom === 250}
            onClick={() => scale(zoom + 25)}
          >
            <Plus />
          </button>
        </>
      )}
    </div>
  );
}
export function useExport() {
  const [result, save] = useState<Result>();
  const [error, warn] = useState("");
  const [busy, report] = useState("");
  const [url, set] = useState("");
  function clear() {
    save(undefined);
    warn("");
  }
  async function run(fn: () => Promise<Result>) {
    clear();
    report("Preparing…");
    try {
      save(await fn());
    } catch (e) {
      warn((e as Error).message);
    } finally {
      report("");
    }
  }
  useEffect(() => {
    if (!result) return;
    const u = URL.createObjectURL(result.blob);
    set(u);
    return () => URL.revokeObjectURL(u);
  }, [result]);
  function action(
    title: string,
    fn: () => Promise<Result>,
    disabled = false,
    onSave?: () => void,
  ) {
    return (
      <>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {result ? (
          <div className="done" role="status">
            <b>Ready to save · {format(result.blob.size)}</b>
            {result.notice && <p>{result.notice}</p>}
            <SaveFile result={result} url={url} onSave={onSave} />
            <button className="link" onClick={clear}>
              Keep editing
            </button>
          </div>
        ) : (
          <button
            className="primary"
            disabled={!!busy || disabled}
            onClick={() => run(fn)}
          >
            {busy ? (
              <>
                <LoaderCircle className="spin" />
                {busy}
              </>
            ) : (
              <>
                <Download size={17} />
                {title}
              </>
            )}
          </button>
        )}
      </>
    );
  }
  return { clear, action, warn, report, busy };
}
export const TabScope = createContext({ id: 0, active: true });
export function useDirty(dirty: boolean) {
  const { id, active } = useContext(TabScope);
  useEffect(() => {
    if (!dirty) return;
    const prevent = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    const guard = (e: Event) => {
      const target = (e as CustomEvent<number | undefined>).detail;
      if (target == null ? !active : target !== id) return;
      if (!confirm("Leave this tool and discard unsaved changes?"))
        e.preventDefault();
    };
    window.addEventListener("beforeunload", prevent);
    window.addEventListener("paperkit-leave", guard);
    return () => {
      window.removeEventListener("beforeunload", prevent);
      window.removeEventListener("paperkit-leave", guard);
    };
  }, [dirty, active, id]);
}
export const canLeave = (id?: number) =>
  window.dispatchEvent(
    new CustomEvent("paperkit-leave", { cancelable: true, detail: id }),
  );
