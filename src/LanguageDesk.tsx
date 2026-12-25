import { useSaveOptions } from "./SaveFile";
import { canLeave, useDirty } from "./desk";
import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  Download,
  Languages,
  LoaderCircle,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { DocumentView } from "./ConversionPanel";
import { type Input } from "./pdf";
import { format } from "./catalog";
import {
  packNames,
  type Pack,
  installed,
  removePack,
  installPack,
  loadPack,
  packSize,
} from "./packs";
import { passages, summarize, type Passage } from "./language";
import { translate } from "./translate";
import { readingDoc } from "./openXml";
import { toPdf } from "./convert";
import "./language.css";

type Output = { rows: Passage[]; missing: number[] };
type Mode = Pack | "basic";
const choices = (Object.keys(packNames) as Pack[]).filter(
  (k) => k !== "potion",
);

export function LanguageDesk({
  id,
  input,
}: {
  id: "translate" | "summarize";
  input: Input;
}) {
  const summary = id === "summarize";
  const [mode, choose] = useState<Mode>(summary ? "basic" : "enes");
  const [keys, update] = useState<IDBValidKey[]>([]);
  const [count, size] = useState(5),
    [range, setRange] = useState("");
  const [output, show] = useState<Output>(),
    [busy, progress] = useState(""),
    [error, warn] = useState("");
  const [page, go] = useState(1);
  const [editing, setEditing] = useState<number>(),
    [dirty, changed] = useState(false);
  useDirty(dirty);
  const active = useRef<AbortController | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const ready = mode === "basic" || keys.includes(mode);
  const title = summary ? "Key sentences" : "Translation";
  const label = mode === "basic" ? "Quick summary" : packNames[mode];
  useEffect(() => {
    let live = true;
    installed()
      .then((list) => {
        if (live) update(list);
      })
      .catch(() => {});
    return () => {
      live = false;
      active.current?.abort();
    };
  }, []);
  function reset() {
    if (!canLeave()) return;
    setEditing(undefined);
    changed(false);
    show(undefined);
    warn("");
  }
  function stop() {
    active.current?.abort();
    active.current = null;
    progress("");
  }
  async function job(
    task: (signal: AbortSignal, report: (s: string) => void) => Promise<void>,
  ) {
    if (active.current) return;
    const controller = new AbortController(),
      signal = controller.signal;
    active.current = controller;
    warn("");
    progress("Preparing…");
    try {
      await task(signal, (s) => {
        if (!signal.aborted) progress(s);
      });
    } catch (e) {
      if (!signal.aborted)
        warn((e as Error).message || "Unable to finish. Try a smaller range.");
    } finally {
      if (!signal.aborted) {
        active.current = null;
        progress("");
      }
    }
  }
  function manage() {
    if (mode === "basic") return;
    void job(async (signal, report) => {
      if (ready) await removePack(mode);
      else await installPack(mode, signal, report);
      const current = await installed();
      if (!signal.aborted) update(current);
    });
  }
  function run() {
    void job(async (signal, report) => {
      const { parts, missing } = await passages(
        input,
        range,
        summary ? undefined : mode.slice(0, 2),
        signal,
        report,
      );
      report("Loading language pack…");
      const rows =
        mode === "basic" || mode === "potion"
          ? await summarize(
              parts,
              count,
              mode === "basic" ? undefined : await loadPack(mode, signal),
              signal,
              report,
            )
          : await translate(
              parts,
              mode,
              await loadPack(mode, signal),
              signal,
              report,
            );
      signal.throwIfAborted();
      show({ rows, missing });
      go(rows[0].page);
    });
  }
  function jump(n: number) {
    go(n);
    const panel = root.current?.querySelector(".canvasPanel");
    if (panel && panel.getBoundingClientRect().top < 0)
      panel.scrollIntoView({ block: "start", behavior: "smooth" });
  }
  const save = useSaveOptions(
    input.file.name.slice(0, -4) + "-" + (summary ? "summary" : mode),
  );
  function download(ext: string) {
    if (!output || !save.valid) return;
    void job(async (signal, report) => {
      const filename = save.name + "." + ext;
      const handle = await save.destination(filename);
      if (handle === null) return;
      report("Preparing " + ext.toUpperCase() + "…");
      const header = title + " · " + label;
      const paragraphs = [
        header,
        ...output.rows.map((p) => "Page " + p.page + "  —  " + p.text),
      ];
      if (output.missing.length)
        paragraphs.push("No text on pages " + output.missing.join(", "));
      const name = save.name;
      let blob: Blob;
      if (ext === "txt")
        blob = new Blob([paragraphs.join("\n\n")], {
          type: "text/plain;charset=utf-8",
        });
      else {
        const doc = new File(
          [
            new Uint8Array(
              readingDoc(title, label, output.rows, output.missing),
            ),
          ],
          name + ".docx",
          {
            type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          },
        );
        blob =
          ext === "pdf"
            ? (await toPdf({ file: doc, count: 0 }, "wordIn")).result.blob
            : doc;
      }
      signal.throwIfAborted();
      if (handle) {
        if (await save.write(handle, blob)) changed(false);
        return;
      }
      const link = document.createElement("a");
      link.download = filename;
      link.href = URL.createObjectURL(blob);
      save.downloaded(link.href, () => changed(false));
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    });
  }
  const Icon = summary ? Sparkles : Languages;
  return (
    <div className="workgrid studio language" ref={root}>
      <DocumentView input={input} pageNumber={page} onPage={go} />
      <section className="panel controls">
        {output ? (
          <>
            <div className="row languageTitle">
              <Icon size={19} />
              <h4>{title}</h4>
              <button className="link right" disabled={!!busy} onClick={reset}>
                Settings
              </button>
            </div>
            <p>
              {label} ·{" "}
              {summary
                ? "Selected from the source text."
                : "Machine translated. Check the original for accuracy."}
            </p>
            <div className="reading" inert={!!busy}>
              {output.rows.map((row, i) => (
                <div key={i}>
                  <button
                    className="sourcePage"
                    aria-current={page === row.page ? "page" : undefined}
                    onClick={() => jump(row.page)}
                  >
                    <BookOpen size={13} />
                    Page {row.page}
                  </button>
                  {!summary && (
                    <button
                      className="link editPassage"
                      aria-label={
                        (editing === i
                          ? "Finish editing page "
                          : "Edit page ") + row.page
                      }
                      onClick={() => {
                        setEditing(editing === i ? undefined : i);
                        go(row.page);
                      }}
                    >
                      {editing === i ? "Done" : "Edit"}
                    </button>
                  )}
                  {editing === i ? (
                    <textarea
                      aria-label={"Translation for page " + row.page}
                      rows={9}
                      value={row.text}
                      dir="auto"
                      onChange={(e) => {
                        const rows = [...output.rows];
                        rows[i] = { ...row, text: e.target.value };
                        show({ ...output, rows });
                        changed(true);
                      }}
                    />
                  ) : (
                    <p dir="auto">{row.text}</p>
                  )}
                </div>
              ))}
            </div>
            {output.missing.length > 0 && (
              <p className="advice">
                No text on pages {output.missing.join(", ")}. Use OCR PDF to
                include scans.
              </p>
            )}
            {save.controls}
            <div className="exports" inert={!!busy || !save.valid}>
              <button className="primary" onClick={() => download("pdf")}>
                <Download size={16} />
                Save PDF
              </button>
              <button className="secondary" onClick={() => download("docx")}>
                DOCX
              </button>
              <button className="secondary" onClick={() => download("txt")}>
                TXT
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="row languageTitle">
              <Icon size={20} />
              <h4>{summary ? "Summary settings" : "Translation settings"}</h4>
            </div>
            <div className="settings" inert={!!busy}>
              <label>
                {summary ? "Summary method" : "Language pair"}
                <select
                  value={mode}
                  onChange={(e) => {
                    choose(e.target.value as Mode);
                    warn("");
                  }}
                >
                  {summary ? (
                    <>
                      <option value="basic">Quick · No download</option>
                      <option value="potion">{packNames.potion}</option>
                    </>
                  ) : (
                    choices.map((k) => (
                      <option value={k} key={k}>
                        {packNames[k]}
                      </option>
                    ))
                  )}
                </select>
              </label>
              {mode !== "basic" && (
                <div className="pack">
                  <div className="row">
                    <b>{mode === "potion" ? "Potion 8M" : "Bergamot"}</b>
                    <span className="right">{format(packSize(mode))}</span>
                  </div>
                  {ready ? (
                    <div className="row">
                      <CheckCircle2 size={15} />
                      Installed · Ready offline
                      <button
                        className="icon right"
                        aria-label="Remove pack"
                        title="Remove pack"
                        onClick={manage}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ) : (
                    <p>
                      Download once from{" "}
                      {mode === "potion" ? "Hugging Face" : "Bergamot"}. Only
                      the language pack is requested. Your PDF stays here.
                    </p>
                  )}
                </div>
              )}
              {summary && (
                <label>
                  Maximum sentences
                  <select value={count} onChange={(e) => size(+e.target.value)}>
                    {[3, 5, 8, 12].map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                </label>
              )}
              <label>
                Pages
                <input
                  value={range}
                  onChange={(e) => setRange(e.target.value)}
                  placeholder="All pages or 1, 3-5"
                />
              </label>
              <p>
                {summary
                  ? (mode === "basic"
                      ? "Rank sentences by recurring terms."
                      : "Rank English sentences by meaning using a local embedding model.") +
                    " Select a page reference to check the original."
                  : "Translate selectable text with page references. Layout and images are omitted."}
              </p>
            </div>
            {!busy &&
              (ready ? (
                <button className="primary" onClick={run}>
                  <Icon size={17} />
                  {summary ? "Summarize" : "Translate"}
                </button>
              ) : (
                <button className="primary" onClick={manage}>
                  <Download size={17} />
                  Download pack
                </button>
              ))}
          </>
        )}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {busy && (
          <div className="row job" role="status">
            <LoaderCircle className="spin" size={17} />
            {busy}
            <button className="link right" onClick={stop}>
              Cancel
            </button>
          </div>
        )}
        <small className="row">
          <ShieldCheck size={16} />
          Documents stay on this device
        </small>
      </section>
    </div>
  );
}
