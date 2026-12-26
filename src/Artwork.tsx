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
import { memo } from "react";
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

export { Crystal as Flight } from "./Crystal";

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
export const FileColors = memo(function FileColors() {
  return (
    <svg className="fileColors" width="0" height="0" aria-hidden="true">
      <defs>
        {["purple", "green", "orange", "pink", "blue", "indigo"].map((tone) => (
          <linearGradient
            key={tone}
            id={"doc-" + tone}
            className={tone}
            x1="0"
            y1="0"
            x2=".88"
            y2="1"
          >
            <stop stopColor="var(--tone)" stopOpacity=".49" />
            <stop offset=".53" stopColor="var(--tone)" stopOpacity=".09" />
            <stop offset="1" stopColor="var(--tone)" stopOpacity=".34" />
          </linearGradient>
        ))}
      </defs>
    </svg>
  );
});
export function Glyph({ tool }: { tool: Tool }) {
  const [id, , , , tone] = tool;
  const Mark = marks[id];
  const tint = "doc-" + tone;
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
        <path
          d="M14 4H32L43 15V42Q43 46 39 46H14Q10 46 10 42V8Q10 4 14 4Z"
          fill={"url(#" + tint + ")"}
        />
        <path
          d="M12 40V8Q12 6 16 6H31"
          stroke="white"
          strokeWidth="1.4"
          opacity=".87"
        />
        <path
          d="M32 4V12Q32 15 35 15H43"
          fill="currentColor"
          fillOpacity=".52"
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
