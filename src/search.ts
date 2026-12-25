import { catalog, type Id, type Tool } from "./catalog";
const aliases: Partial<Record<Id, string>> = {
  merge: "join combine append मिलाएं",
  split: "divide separate",
  compress: "shrink reduce size smaller",
  ocr: "hindi हिंदी हिन्दी searchable scan blurry offline recognize extract text ओसीआर",
  images: "jpeg jpg png photo to pdf",
  jpg: "jpeg photo",
  edit: "highlight annotate draw insert",
  forms: "acroform fillable",
  arrange: "rearrange sort pages",
  redact: "black out hide",
  protect: "password encrypt lock",
  unlock: "password decrypt",
  scan: "deskew straighten",
  wordIn: "office to pdf",
  excelIn: "office to pdf",
  slidesIn: "office to pdf ppt",
  slidesOut: "ppt pptx",
  summarize: "ai summary language offline",
  translate: "ai translation language offline",
};
function normalize(s: string) {
  return s
    .normalize("NFC")
    .toLowerCase()
    .replace(/[-_]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}
const index = catalog.map((tool) => {
  const [id, title, desc, category] = tool;
  return {
    tool,
    title: normalize(title),
    text: normalize([title, desc, category, aliases[id]].join(" ")),
  };
});
export function findTools(query: string): Tool[] {
  const q = normalize(query);
  if (!q) return [...catalog];
  const parts = q.split(" ");
  return index
    .filter((entry) => parts.every((part) => entry.text.includes(part)))
    .map(({ tool, title, text }) => ({
      tool,
      rank:
        title === q
          ? 0
          : title.startsWith(q)
            ? 1
            : title.includes(q)
              ? 2
              : parts.every((part) => title.includes(part))
                ? 3
                : text.includes(q)
                  ? 4
                  : 5,
    }))
    .sort((a, b) => a.rank - b.rank)
    .map((entry) => entry.tool);
}
