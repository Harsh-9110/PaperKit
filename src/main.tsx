import { canLeave } from "./desk";
import { findTools } from "./search";
import { memo, useState, useEffect, useRef, useMemo } from "react";
import { createRoot } from "react-dom/client";
import {
  Languages,
  LayoutGrid,
  Star,
  FolderOpen,
  Layers3,
  ScanLine,
  ArrowLeftRight,
  PenLine,
  ShieldCheck,
  Search,
  Grid2x2,
  List,
  ChevronRight,
  ChevronDown,
  Upload,
  Menu,
  X,
  Moon,
  Sun,
  CircleHelp,
  ArrowUpDown,
  Plus,
  LockKeyhole,
} from "lucide-react";
import "@fontsource-variable/inter/index.css";
import "./style.css";
import { Logo, Flight, Glyph } from "./Artwork";
import { catalog, imageFile, importer, isImport, type Tool } from "./catalog";
import { Workspace } from "./Workspace";

import "./glass.css";
const ToolGlyph = memo(Glyph);
declare const __NOTICES__: string;
const categories = [
  ["Organize", Layers3],
  ["Optimize", ScanLine],
  ["Convert", ArrowLeftRight],
  ["Edit", PenLine],
  ["Security", LockKeyhole],
  ["Language", Languages],
] as const;
const primary = [
  ["All tools", LayoutGrid],
  ["Favorites", Star],
] as const;
function stored<T>(key: string, init: T) {
  const [v, set] = useState<T>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? "null") ?? init;
    } catch {
      return init;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(v));
    } catch {}
  }, [v]);
  return [v, set] as const;
}
function App() {
  const [section, select] = useState("All tools");
  const [favorites, fav] = stored<string[]>("favorites", []);
  const [list, layout] = stored("list", false);
  const [dark, theme] = stored("dark", false);
  const [sort, sortBy] = stored("order", "Recommended");
  const [query, search] = useState("");
  const [menu, showMenu] = useState(false);
  const [help, showHelp] = useState(false);
  const [tool, setTool] = useState<Tool>();
  const [batch, setBatch] = useState<File[]>([]);
  const [notice, warn] = useState("");
  const [drag, dragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const side = useRef<HTMLElement>(null),
    menuTrigger = useRef<HTMLButtonElement>(null),
    lastTool = useRef<Tool | undefined>(undefined);
  useEffect(() => {
    const prev = lastTool.current;
    lastTool.current = tool;
    document.title = (tool?.[1] || "Local PDF tools") + " · Paperkit";
    if (tool)
      document
        .querySelector<HTMLElement>(".toolTitle h1")
        ?.focus({ preventScroll: true });
    else if (prev) {
      const button = document.querySelector<HTMLButtonElement>(
        '[data-tool="' + prev[0] + '"]',
      );
      if (button?.isConnected) button.focus();
      else field.current?.focus();
    }
  }, [tool]);
  useEffect(() => {
    if (!menu) return;
    const media = matchMedia("(max-width:930px)");
    const resize = () => {
      if (!media.matches) showMenu(false);
    };
    media.addEventListener("change", resize);
    side.current?.querySelector("button")?.focus();
    return () => {
      media.removeEventListener("change", resize);
      menuTrigger.current?.focus();
    };
  }, [menu]);
  const page = query.trim() ? "Search results" : section;
  const visible = useMemo(() => {
    const tools = query.trim()
      ? findTools(query)
      : catalog.filter(
          ([id, , , category]) =>
            section === "All tools" ||
            (section === "Favorites"
              ? favorites.includes(id)
              : category === section),
        );
    if (sort !== "Recommended")
      tools.sort(
        (a, b) => a[1].localeCompare(b[1]) * (sort === "A to Z" ? 1 : -1),
      );
    return tools;
  }, [query, section, favorites, sort]);
  function go(to: string) {
    if (!canLeave()) return;
    select(to);
    search("");
    showMenu(false);
    warn("");
    setBatch([]);
    setTool(undefined);
    window.scrollTo(0, 0);
  }
  function start(t: Tool, files: File[] = []) {
    warn("");
    setBatch(files);

    setTool(t);
    window.scrollTo(0, 0);
  }
  function pick(files: File[]) {
    if (!files.length) return;
    const source = importer(files[0]);
    if (source && files.length === 1)
      return start(
        catalog.find((t) => t[0] === source)!,
        files,
      );
    if (files.every(imageFile))
      return start(
        catalog.find((t) => t[0] === "images")!,
        files,
      );
    if (!files.every((f) => /\.pdf$/i.test(f.name)))
      return warn(
        "Choose one Office or HTML document, a set of PDFs, or JPG and PNG images.",
      );
    if (files.length > 1) return start(catalog[0], files);
    setBatch(files);
    warn("");
    dialog.current?.showModal();
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (document.querySelector("dialog[open]")) return;
        showMenu(false);
        search("");
        warn("");
      }
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === "k" &&
        field.current &&
        !document.querySelector("dialog[open]")
      ) {
        e.preventDefault();
        showMenu(false);
        field.current.focus();
        field.current.select();
      }
    };
    const stop = (e: DragEvent) => {
      e.preventDefault();
    };
    window.addEventListener("keydown", key);
    window.addEventListener("drop", stop);
    window.addEventListener("dragover", stop);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("drop", stop);
      window.removeEventListener("dragover", stop);
    };
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);
  function navigation(items: readonly (readonly [string, typeof Star])[]) {
    return items.map(([name, Icon]) => (
      <button
        key={name}
        aria-current={section === name && !query && !tool ? "page" : undefined}
        className={section === name && !query && !tool ? "active" : ""}
        onClick={() => go(name)}
      >
        <Icon />
        {name}
        {name === "Favorites" && favorites.length > 0 && (
          <small>{favorites.length}</small>
        )}
      </button>
    ));
  }
  return (
    <div
      className="shell"
      onDragOver={(e) => {
        if (!tool && e.dataTransfer.types.includes("Files")) dragging(true);
      }}
      onDragLeave={(e) => {
        if (!e.relatedTarget) dragging(false);
      }}
      onDrop={(e) => {
        dragging(false);
        if (!tool) pick([...e.dataTransfer.files]);
      }}
    >
      {menu && (
        <button
          className="veil"
          aria-label="Close navigation"
          onClick={() => showMenu(false)}
        />
      )}
      <aside
        ref={side}
        id="tool-menu"
        aria-label="Paperkit"
        className={menu ? "shown" : ""}
      >
        <button className="brand" onClick={() => go("All tools")}>
          <Logo />
          Paperkit
        </button>
        <nav aria-label="Tool categories">
          {navigation(primary)}
          <div className="divider" />
          <div className="categoryLabel">Categories</div>
          {navigation(categories)}
        </nav>
        <div className="asideEnd">
          <div className="privacy">
            <ShieldCheck />
            <div>
              <b>Local processing</b>
              <span>Files stay on your device</span>
            </div>
          </div>
          <button onClick={() => showHelp(true)}>
            <CircleHelp />
            Help &amp; shortcuts
          </button>
        </div>
      </aside>
      <main inert={menu}>
        <header className={tool ? undefined : "libraryBar"}>
          <button
            ref={menuTrigger}
            aria-label="Navigation"
            aria-controls="tool-menu"
            aria-expanded={menu}
            className="icon mobile"
            onClick={() => showMenu(true)}
          >
            <Menu />
          </button>
          <div className="crumb">
            <button onClick={() => go("All tools")}>Workspace</button>
            <ChevronRight size={15} />
            <strong>{tool?.[1] || page}</strong>
          </div>
          {!tool && (
            <div className="search">
              <button
                className="searchAction"
                aria-label="Focus search"
                onClick={() => {
                  field.current?.focus();
                  field.current?.select();
                }}
              >
                <Search size={18} />
              </button>
              <input
                ref={field}
                value={query}
                placeholder="Search tools..."
                aria-label="Search tools"
                autoComplete="off"
                enterKeyHint="go"
                maxLength={120}
                onKeyDown={(e) => {
                  if (e.nativeEvent.isComposing || !visible.length) return;
                  if (e.key === "Enter" && query.trim()) {
                    e.preventDefault();
                    start(visible[0]);
                  }
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    document
                      .querySelector<HTMLButtonElement>(".grid .card")
                      ?.focus();
                  }
                }}
                onChange={(e) => {
                  if (window.scrollY > 0) window.scrollTo(0, 0);
                  search(e.target.value);
                  warn("");
                }}
              />
              {query ? (
                <button
                  className="icon"
                  onClick={() => {
                    search("");
                    field.current?.focus();
                  }}
                  aria-label="Clear search"
                >
                  <X size={16} />
                </button>
              ) : (
                <kbd onClick={() => field.current?.focus()}>Ctrl K</kbd>
              )}
            </div>
          )}
          <button
            className="icon theme"
            aria-label={dark ? "Light mode" : "Dark mode"}
            title={dark ? "Light mode" : "Dark mode"}
            onClick={() => theme(!dark)}
          >
            {dark ? <Sun /> : <Moon />}
          </button>
        </header>
        <div className="content" key={tool?.[0] ?? section}>
          {tool ? (
            <Workspace
              key={tool[0]}
              tool={tool}
              initialFiles={batch}
              back={() => {
                if (canLeave()) {
                  setTool(undefined);
                  setBatch([]);
                  warn("");
                }
              }}
            />
          ) : (
            <>
              {page === "All tools" && (
                <section className="hero">
                  <Flight />
                  <div>
                    <h1>
                      Your PDF toolkit<span>.</span>
                    </h1>
                    <p>Free tools that work on your device.</p>
                    <div className="row">
                      <button
                        className="primary"
                        onClick={() => input.current?.click()}
                      >
                        <Upload size={18} />
                        Open files
                      </button>
                      <span>or drop files here</span>
                    </div>
                  </div>
                  <input
                    hidden
                    type="file"
                    multiple
                    accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.html,.htm"
                    ref={input}
                    onChange={(e) => {
                      pick([...e.target.files!]);
                      e.target.value = "";
                    }}
                  />
                </section>
              )}
              {notice && (
                <p className="error" role="alert">
                  {notice}
                </p>
              )}
              <div className="toolbar">
                {page === "All tools" ? (
                  <h2>{page}</h2>
                ) : (
                  <h1 className="sectionTitle">{page}</h1>
                )}
                <span className="count" role="status" aria-atomic="true">
                  {visible.length}
                  <span className="sr-only"> tools</span>
                </span>
                <div className="sort">
                  <ArrowUpDown size={16} />
                  <select
                    aria-label="Sort tools"
                    value={sort}
                    onChange={(e) => sortBy(e.target.value)}
                  >
                    {["Recommended", "A to Z", "Z to A"].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                  <ChevronDown size={15} />
                </div>
                <div className="switch">
                  {[Grid2x2, List].map((Icon, i) => (
                    <button
                      key={i}
                      className={!!i === list ? "selected" : ""}
                      aria-label={i ? "List view" : "Grid view"}
                      aria-pressed={!!i === list}
                      onClick={() => layout(!!i)}
                    >
                      <Icon size={17} />
                    </button>
                  ))}
                </div>
              </div>
              <div
                className={list ? "grid list" : "grid"}
                onKeyDown={(e) => {
                  if (
                    !query.trim() ||
                    !(e.target instanceof HTMLButtonElement) ||
                    !e.target.matches(".card")
                  )
                    return;
                  if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
                  e.preventDefault();
                  const buttons = Array.from(
                    e.currentTarget.querySelectorAll<HTMLButtonElement>(
                      ".card",
                    ),
                  );
                  const next =
                    buttons.indexOf(e.target) +
                    (e.key === "ArrowDown" ? 1 : -1);
                  if (next < 0) field.current?.focus();
                  else buttons[next]?.focus();
                }}
              >
                {visible.map((t) => {
                  const active = favorites.includes(t[0]);
                  return (
                    <article key={t[0]}>
                      <button
                        className="card"
                        data-tool={t[0]}
                        onClick={() => start(t)}
                      >
                        <ToolGlyph tool={t} />
                        <div>
                          <h4>{t[1]}</h4>
                          <p>{t[2]}</p>
                        </div>
                      </button>
                      <button
                        aria-label={
                          (active ? "Unfavorite " : "Favorite ") + t[1]
                        }
                        aria-pressed={active}
                        className={"icon star" + (active ? " starred" : "")}
                        onClick={() =>
                          fav(
                            active
                              ? favorites.filter((id) => id !== t[0])
                              : [...favorites, t[0]],
                          )
                        }
                      >
                        <Star
                          size={18}
                          fill={active ? "currentColor" : "none"}
                        />
                      </button>
                    </article>
                  );
                })}
              </div>
              {!visible.length && (
                <div className="empty">
                  {query ? <Search /> : <Star />}
                  <h2>{query ? "No tools found" : "No favorites yet"}</h2>
                  <p>
                    {query
                      ? "Try a different search."
                      : "Click the star on a tool to save it here."}
                  </p>
                  <button className="secondary" onClick={() => go("All tools")}>
                    View all tools
                  </button>
                </div>
              )}
              {drag && (
                <div className="dropOverlay">
                  <Plus /> Drop documents or images here
                </div>
              )}
            </>
          )}
        </div>
      </main>
      <dialog
        aria-labelledby="picker-title"
        ref={dialog}
        onCancel={() => setBatch([])}
      >
        <div className="row">
          <h2 id="picker-title">Choose a tool</h2>
          <button
            className="icon right"
            aria-label="Close"
            onClick={() => {
              dialog.current?.close();
              setBatch([]);
            }}
          >
            <X />
          </button>
        </div>
        <p className="fileLabel">
          <FolderOpen size={18} />
          {batch[0]?.name}
        </p>
        <div className="picker">
          {batch.length > 0 &&
            !tool &&
            catalog
              .filter(
                (t) => !isImport(t[0]) && t[0] !== "images" && t[0] !== "scan",
              )
              .map((t) => (
                <button
                  key={t[0]}
                  onClick={() => {
                    dialog.current?.close();
                    start(t, batch);
                  }}
                >
                  <ToolGlyph tool={t} />
                  {t[1]}
                </button>
              ))}
        </div>
      </dialog>
      {help && <Help close={() => showHelp(false)} />}
    </div>
  );
}
function Help({ close }: { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      aria-labelledby="help-title"
      ref={ref}
      onClose={close}
      className="help"
    >
      <div className="row">
        <h2 id="help-title">Help &amp; shortcuts</h2>
        <button
          className="icon right"
          onClick={() => ref.current?.close()}
          aria-label="Close"
        >
          <X />
        </button>
      </div>
      <p>
        <kbd>Ctrl K</kbd> Search the tool library. <kbd>Esc</kbd> Clear the
        search. <kbd>Enter</kbd> Open the first result. <kbd>Ctrl S</kbd> Save a
        finished export.
      </p>
      <p>
        Drop an Office or HTML file to convert it to PDF. Drop one PDF on the
        home screen to choose a tool. Drop several PDFs to merge them, or images
        to make a PDF.
      </p>
      <p>
        Use commas to separate pages and hyphens for ranges, such as 1, 3-5.
        Multiple exports are bundled into a ZIP file.
      </p>
      <p>
        Use Ctrl Z and Ctrl Y to undo and redo in the editor. Arrow keys nudge a
        selected object. Save your result before switching tools. Edits may
        invalidate digital signatures and affect forms, bookmarks and links. Use
        unsigned copies. Use Unlock PDF and the current password for encrypted
        files.
      </p>
      <div className="row">
        <LockKeyhole size={18} />
        Paperkit 0.7.0 · Local processing
      </div>
      <p>
        Preferences, favorites and saved workflows stay on this device. Your
        original files stay unchanged. Optional language packs require a
        one-time download from Bergamot or Hugging Face. Documents stay on this
        device.
      </p>
      <details>
        <summary>Third-party notices</summary>
        <pre
          style={{
            whiteSpace: "pre-wrap",
            overflowWrap: "anywhere",
            fontSize: 11,
          }}
        >
          {__NOTICES__}
        </pre>
      </details>
    </dialog>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
