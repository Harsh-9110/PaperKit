import {
  FileType2,
  Table2,
  Presentation,
  CodeXml,
  Heading1,
  Languages,
  ListFilter,
  Archive,
} from "lucide-react";
import {
  Scan,
  WholeWord,
  Wrench,
  LockKeyhole,
  LockKeyholeOpen,
  RectangleHorizontal,
  FileBadge,
} from "lucide-react";
import { Columns2, ListChecks, Workflow } from "lucide-react";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Minimize2,
  Images,
  ImagePlus,
  RotateCw,
  PenLine,
  Signature,
  LayoutGrid,
  Droplet,
  Hash,
  Crop,
  FileMinus2,
  ScanText,
  Image as Photo,
} from "lucide-react";
import type { Tool } from "./catalog";

export function Logo() {
  return (
    <svg width="36" height="36" viewBox="0 0 40 40" aria-hidden="true">
      <path fill="#8d7aff" d="M1 16 37 3 15 23Z" />
      <path fill="#4123ba" d="M15 23 37 3 13 36Z" />
      <path fill="#6446f5" d="M37 3 27 37 17 24Z" />
      <path fill="#ad9dff" d="M13 36 17 24 21 29Z" />
    </svg>
  );
}

export function Flight() {
  return (
    <svg
      className="flight"
      viewBox="0 0 520 212"
      aria-hidden="true"
      fill="none"
    >
      <defs>
        <linearGradient id="wing" x2=".85" y2=".4">
          <stop stopColor="#b5a8ff" />
          <stop offset="1" stopColor="#7957ff" />
        </linearGradient>
        <linearGradient id="wing2" x2=".35" y2=".95">
          <stop stopColor="#a993ff" />
          <stop offset="1" stopColor="#5832ed" />
        </linearGradient>
        <linearGradient id="fold" x2="1" y2="1">
          <stop stopColor="#4d2acf" />
          <stop offset="1" stopColor="#32169c" />
        </linearGradient>
        <radialGradient id="shadow">
          <stop stopColor="#6043d0" stopOpacity=".23" />
          <stop offset="1" stopColor="#8873e7" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="340" cy="183" rx="114" ry="13" fill="url(#shadow)" />
      <path
        d="M-5 166C72 124 117 205 176 149C221 107 177 86 159 114C138 147 202 186 286 120"
        stroke="#9c89f5"
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray="6 7"
      />
      <g transform="rotate(6 334 92)">
        <path d="M215 89 431 21 308 106Z" fill="url(#wing)" />
        <path d="M308 106 431 21 303 160Z" fill="url(#fold)" />
        <path d="M303 160 325 115 350 128Z" fill="#9882fc" />
        <path d="M325 115 431 21 380 169Z" fill="url(#wing2)" />
        <path d="M215 89 308 106 431 21 306 103Z" fill="white" opacity=".55" />
        <path d="M325 115 431 21 329 115 380 169Z" fill="white" opacity=".5" />
      </g>
      <g fill="#a695ff">
        <path
          id="spark"
          d="M199 29Q200 42 211 43Q200 45 199 57Q197 45 186 43Q197 42 199 29"
        />
        <use href="#spark" transform="translate(317 100) scale(.65)" />
        <use href="#spark" transform="translate(-7 56) scale(.55)" />
        <circle cx="458" cy="80" r="4" />
        <circle cx="268" cy="38" r="3" />
        <circle cx="252" cy="173" r="3.5" />
      </g>
    </svg>
  );
}

const marks = {
  wordIn: FileType2,
  wordOut: FileType2,
  excelIn: Table2,
  excelOut: Table2,
  slidesIn: Presentation,
  slidesOut: Presentation,
  htmlIn: CodeXml,
  markdown: Heading1,
  summarize: ListFilter,
  translate: Languages,
  archive: Archive,
  scan: Scan,
  ocr: WholeWord,
  repair: Wrench,
  protect: LockKeyhole,
  unlock: LockKeyholeOpen,
  redact: RectangleHorizontal,
  certificate: FileBadge,
  forms: ListChecks,
  compare: Columns2,
  batch: Workflow,
  merge: ArrowDownToLine,
  split: ArrowUpFromLine,
  compress: Minimize2,
  jpg: Photo,
  images: ImagePlus,
  edit: PenLine,
  sign: Signature,
  rotate: RotateCw,
  arrange: LayoutGrid,
  watermark: Droplet,
  number: Hash,
  crop: Crop,
  extract: Images,
  remove: FileMinus2,
  png: Photo,
  text: ScanText,
};
export function Glyph({ tool }: { tool: Tool }) {
  const [id, , , , tone] = tool;
  const Mark = marks[id];
  const img = id === "jpg" || id === "png";
  return (
    <svg
      aria-hidden="true"
      className={"glyph " + tone}
      width="52"
      height="52"
      viewBox="0 0 52 52"
      fill="none"
    >
      <g
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        {["merge", "split", "images", "arrange", "extract"].includes(id) && (
          <rect
            x="5"
            y="9"
            rx="4"
            width="29"
            height="38"
            transform="rotate(-9 19 29)"
            fill="var(--tint)"
          />
        )}
        <path
          d="M14 4H32L43 15V42Q43 46 39 46H14Q10 46 10 42V8Q10 4 14 4Z"
          fill="var(--tint)"
        />
        <path
          d="M32 4V12Q32 15 35 15H43"
          fill="currentColor"
          fillOpacity=".24"
        />
        {id === "merge" || id === "split" ? (
          <g transform={id === "split" ? "translate(53 54) rotate(180)" : ""}>
            <path
              strokeWidth="2.6"
              d="M18 17v4q0 3 3 3h11q3 0 3-3v-4M26.5 24v12m-5-5 5 5 5-5"
            />
          </g>
        ) : (
          <Mark
            x={img ? 16 : 15}
            y={img ? 14 : 16}
            width={img ? 19 : 23}
            height={img ? 19 : 23}
            strokeWidth="2.35"
          />
        )}
      </g>
      {img && (
        <>
          <rect
            x="17"
            y="33"
            width="32"
            height="15"
            rx="4"
            fill="currentColor"
          />
          <text
            fill="white"
            fontSize="10.5"
            fontWeight="800"
            x="33"
            y="44.5"
            textAnchor="middle"
          >
            {id.toUpperCase()}
          </text>
        </>
      )}
    </svg>
  );
}
