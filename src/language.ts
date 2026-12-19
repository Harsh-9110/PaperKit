import { groups, type Input } from "./pdf";
import type { Progress } from "./packs";
export type Passage = { page: number; text: string; newBlock?: boolean };

const pause = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
export async function passages(
  input: Input,
  range: string,
  translationLocale: string | undefined,
  signal: AbortSignal,
  progress: Progress,
) {
  const selection = range.trim()
    ? Array.from(new Set(groups(range, input.count).flat()), (n) => n + 1)
    : Array.from({ length: input.count }, (_, i) => i + 1);
  const segmenter = new Intl.Segmenter(translationLocale ?? "en", {
    granularity: "sentence",
  });
  const parts: Passage[] = [],
    missing: number[] = [];
  for (const page of selection) {
    signal.throwIfAborted();
    progress("Reading page " + page);
    const source = await input.view!.getPage(page);
    const data = await source.getTextContent();
    // Respect PDF line geometry so titles, chart labels and footers do not become prose.
    const lines: { text: string; y: number; height: number }[] = [];
    let next = true;
    for (const item of data.items) {
      if (!("str" in item)) continue;
      if (item.str) {
        if (next)
          lines.push({
            text: "",
            y: item.transform[5],
            height: item.height || 11,
          });
        lines.at(-1)!.text += item.str;
        next = false;
      }
      if (item.hasEOL) next = true;
    }
    const blocks: string[] = [];
    let previous: (typeof lines)[number] | undefined;
    for (const line of lines) {
      const text = line.text.trim().replace(/\s+/gu, " ");
      if (!text) continue;
      const last = blocks.at(-1);
      if (previous && last && /\p{L}-$/u.test(last) && /^\p{Ll}/u.test(text))
        blocks[blocks.length - 1] = last.slice(0, -1) + text;
      else if (
        !previous ||
        !last ||
        Math.abs(previous.y - line.y) > 1.7 * previous.height ||
        Math.abs(line.height - previous.height) > previous.height * 0.18 ||
        (previous.text.length < 30 && /^\p{Lu}/u.test(text)) ||
        /[.!?。！？]$/u.test(last)
      )
        blocks.push(text);
      else blocks[blocks.length - 1] += " " + text;
      previous = line;
    }
    if (!blocks.length) {
      missing.push(page);
      continue;
    }
    for (const text of blocks) {
      let newBlock = true;
      // Keep translation inputs short even on long lines without punctuation.
      for (const { segment } of segmenter.segment(text)) {
        let rest = segment.trim();
        while (translationLocale && rest.length > 320) {
          let end = rest.lastIndexOf(" ", 320);
          if (end < 100) end = /[\uD800-\uDBFF]/.test(rest[319]) ? 319 : 320;
          parts.push({ page, text: rest.slice(0, end), newBlock });
          newBlock = false;
          rest = rest.slice(end).trimStart();
        }
        if (rest) parts.push({ page, text: rest, newBlock });
        newBlock = false;
      }
    }
    if (parts.length > 30000)
      throw Error(
        "Too much text to process at once. Choose a smaller page range.",
      );
    await pause();
  }
  if (!parts.length)
    throw Error(
      "No selectable text found. Run OCR PDF first, then open the searchable copy.",
    );
  return { parts, missing };
}

function normalize(v: Float32Array) {
  let sum = 0;
  for (const n of v) sum += n * n;
  const scale = Math.sqrt(sum) || 1;
  for (let i = 0; i < v.length; i++) v[i] /= scale;
  return v;
}
function dot(a: Float32Array, b: Float32Array) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
}
// Model2Vec's pinned English table has one 256-dimensional float32 row per WordPiece.
function encoder([matrix, tokens]: ArrayBuffer[]) {
  const width = 256;
  const vocabulary = new Map(
    new TextDecoder()
      .decode(tokens)
      .trimEnd()
      .split(/\r?\n/)
      .map((w, i) => [w, i]),
  );
  const offset = 8 + Number(new DataView(matrix).getBigUint64(0, true));
  const vectors = new Float32Array(matrix, offset);
  if (vectors.length !== width * vocabulary.size)
    throw Error("Unexpected language model format.");
  return (text: string) => {
    const sentence = new Float32Array(width);
    for (const token of text
      .normalize("NFD")
      .replace(/\p{Mn}/gu, "")
      .toLowerCase()
      .match(/[\p{L}\p{N}]+|[^\s\p{L}\p{N}]/gu) ?? []) {
      if (token.length > 100) continue;
      let start = 0;
      const ids: number[] = [];
      while (start < token.length) {
        let end = token.length,
          id;
        for (; end > start; end--) {
          id = vocabulary.get((start ? "##" : "") + token.slice(start, end));
          if (id !== undefined) break;
        }
        if (id === undefined) {
          ids.length = 0;
          break;
        }
        ids.push(id);
        start = end;
      }
      for (const id of ids)
        for (let j = 0; j < width; j++) sentence[j] += vectors[id * width + j];
    }
    return normalize(sentence);
  };
}

// Rank original sentences. Reward central ideas, prefer new pages and penalize repetition.
export async function summarize(
  parts: Passage[],
  limit: number,
  pack: ArrayBuffer[] | undefined,
  signal: AbortSignal,
  progress: Progress,
) {
  const seen = new Set<string>();
  const unique = parts.filter((p) => {
    const key = p.text.toLowerCase().replace(/\s+/g, " ");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const complete = unique.filter(
    (p) => p.text.length >= 24 && /[.!?。！？][”’"]?$/u.test(p.text),
  );
  const full = complete.length
    ? complete
    : unique.filter((p) => p.text.length >= 30);
  const candidates = full.length ? full : unique;
  const encode = pack ? encoder(pack) : null;
  const centroid = new Float32Array(256);
  const df = new Map<string, number>();
  const entries = [];
  for (const [i, p] of candidates.entries()) {
    if (i % 100 === 0) {
      signal.throwIfAborted();
      progress(
        "Finding key sentences · " +
          Math.round((i * 100) / candidates.length) +
          "%",
      );
      await pause();
    }
    const terms = new Set(
      p.text.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? [],
    );
    for (const t of terms) df.set(t, (df.get(t) || 0) + 1);
    const v = encode?.(p.text);
    if (v) for (let j = 0; j < v.length; j++) centroid[j] += v[j];
    entries.push({ p, i, v, terms, score: 0, overlap: 0 });
  }
  normalize(centroid);
  for (const entry of entries) {
    let score = 0;
    for (const term of entry.terms) {
      const count = df.get(term)!;
      score += Math.log(1 + count) * Math.log((entries.length + 1) / count);
    }
    const weight = score / Math.max(1, entry.terms.size);
    entry.score =
      (entry.v ? dot(centroid, entry.v) : weight) + 0.08 / (1 + entry.i);
  }
  const result: typeof entries = [];
  const pages = new Set<number>();
  while (result.length < Math.min(entries.length, limit)) {
    signal.throwIfAborted();
    let best = -Infinity,
      selected;
    for (const entry of entries) {
      if (entry.overlap > 0.9) continue;
      const value =
        entry.score * (pages.has(entry.p.page) ? 0.82 : 1) -
        entry.overlap * 0.45;
      if (value > best) {
        best = value;
        selected = entry;
      }
    }
    if (!selected) break;
    result.push(selected);
    pages.add(selected.p.page);
    selected.overlap = 1;
    for (const entry of entries) {
      if (entry.v && selected.v)
        entry.overlap = Math.max(entry.overlap, dot(entry.v, selected.v));
      else {
        let shared = 0;
        for (const word of selected.terms) if (entry.terms.has(word)) shared++;
        entry.overlap = Math.max(
          entry.overlap,
          shared / Math.max(1, entry.terms.size + selected.terms.size - shared),
        );
      }
    }
    await pause();
  }
  return result.sort((a, b) => a.i - b.i).map((e) => e.p);
}
