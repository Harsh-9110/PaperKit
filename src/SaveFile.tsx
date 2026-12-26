import { createContext, useContext, useState, useEffect, useRef } from "react";
import { Download } from "lucide-react";
import type { Result } from "./pdf";
import "./save.css";

import type { Id } from "./catalog";
export const OpenWith = createContext<
  ((file: File, tool?: Id) => void) | undefined
>(undefined);

const desktop = location.origin === "https://paperkit.invalid";
type Pick = (options: {
  suggestedName: string;
}) => Promise<FileSystemFileHandle>;
const pick = (window as Window & { showSaveFilePicker?: Pick })
  .showSaveFilePicker;

function safeStem(value: string, extension: string) {
  let stem = value
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_")
    .trim()
    .replace(/[. ]+$/, "");
  if (extension && stem.toLowerCase().endsWith(extension.toLowerCase()))
    stem = stem.slice(0, -extension.length).replace(/[. ]+$/, "");
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(stem))
    stem = "_" + stem;
  return stem;
}

export function useSaveOptions(suggestion: string, extension = "") {
  const [edit, rename] = useState<string>();
  const [choose, ask] = useState(() => {
    try {
      return (
        !desktop && !!pick && localStorage.getItem("paperkit.askWhere") === "1"
      );
    } catch {
      return false;
    }
  });
  const [message, note] = useState("");
  const pending = useRef<{ url: string; done: () => void } | undefined>(
    undefined,
  );
  useEffect(() => {
    if (!desktop) return;
    function finish(e: Event) {
      const { url, saved, canceled } = (e as CustomEvent).detail;
      if (pending.current?.url !== url) return;
      if (saved) pending.current?.done();
      note(
        saved
          ? "Saved on this device."
          : canceled
            ? "Save canceled."
            : "Could not save. Try another folder.",
      );
      pending.current = undefined;
    }
    window.addEventListener("paperkit-download", finish);
    return () => window.removeEventListener("paperkit-download", finish);
  }, []);
  const raw = edit ?? suggestion.slice(0, 180);
  const stem = safeStem(raw, extension);
  const name = stem + extension;
  const controls = (
    <div className="saveOptions">
      <label>
        File name
        <span className="saveName">
          <input
            value={raw}
            maxLength={180}
            onChange={(e) => {
              rename(e.target.value);
              note("");
            }}
            onBlur={() => rename(stem)}
          />
          {extension && <span aria-hidden="true">{extension}</span>}
        </span>
      </label>
      {!stem && <small role="alert">Enter a file name to save.</small>}
      {desktop ? (
        <small>Choose a folder in the Save As window.</small>
      ) : pick ? (
        <label className="chooseFolder">
          <input
            type="checkbox"
            checked={choose}
            onChange={(e) => {
              ask(e.target.checked);
              try {
                localStorage.setItem(
                  "paperkit.askWhere",
                  e.target.checked ? "1" : "0",
                );
              } catch {
                /* The current export still honors the option. */
              }
              note("");
            }}
          />
          Choose where to save
        </label>
      ) : (
        <small>Your browser controls the download folder.</small>
      )}
      {message && <small role="status">{message}</small>}
    </div>
  );
  async function destination(filename: string) {
    if (desktop || !choose || !pick) return undefined;
    try {
      return await pick.call(window, { suggestedName: filename });
    } catch (e) {
      note(
        (e as Error).name === "AbortError"
          ? "Save canceled."
          : "Could not open Save As. Uncheck the folder option to download.",
      );
      return null;
    }
  }
  async function write(handle: FileSystemFileHandle, blob: Blob) {
    try {
      const file = await handle.createWritable();
      await file.write(blob);
      await file.close();
      note("Saved " + handle.name);
      return true;
    } catch {
      note("Unable to save. Choose another location and try again.");
      return false;
    }
  }
  function downloaded(url: string, done?: () => void) {
    note("");
    if (desktop) pending.current = { url, done: done ?? (() => {}) };
    else done?.();
  }
  return {
    controls,
    choose,
    valid: !!stem,
    name,
    destination,
    write,
    downloaded,
  };
}

export function SaveFile({
  result,
  url,
  onSave,
  label = "Save file",
}: {
  result: Result;
  url: string;
  onSave?: () => void;
  label?: string;
}) {
  const openWith = useContext(OpenWith);
  const split = result.name.lastIndexOf(".");
  const save = useSaveOptions(
    result.name.slice(0, split),
    result.name.slice(split),
  );
  const [busy, setBusy] = useState(false);
  const link = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (
        !(event.ctrlKey || event.metaKey) ||
        event.key.toLowerCase() !== "s" ||
        event.altKey ||
        event.shiftKey ||
        event.isComposing ||
        event.defaultPrevented ||
        document.querySelector("dialog[open]") ||
        link.current?.closest("[inert]")
      )
        return;
      event.preventDefault();
      if (!event.repeat) link.current?.click();
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  return (
    <>
      {save.controls}
      <a
        className="primary"
        ref={link}
        title="Save file (Ctrl+S)"
        aria-keyshortcuts="Control+S Meta+S"
        href={url || undefined}
        download={save.name}
        aria-disabled={!save.valid || !url || busy}
        onClick={async (e) => {
          if (!save.valid || !url || busy) {
            e.preventDefault();
            return;
          }
          if (desktop || !pick || !save.choose) {
            save.downloaded(url, onSave);
            return;
          }
          e.preventDefault();
          setBusy(true);
          try {
            const handle = await save.destination(save.name);
            if (handle && (await save.write(handle, result.blob))) onSave?.();
          } finally {
            setBusy(false);
          }
        }}
      >
        <Download size={17} />
        {busy ? "Saving…" : label}
      </a>
      {openWith && /\.pdf$/i.test(result.name) && (
        <button
          className="secondary continueFile"
          disabled={busy || !save.valid}
          onClick={() =>
            openWith(
              new File([result.blob], save.name, { type: "application/pdf" }),
            )
          }
        >
          Use PDF in another tool
        </button>
      )}
    </>
  );
}
