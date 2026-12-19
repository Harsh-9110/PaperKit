import type { Pack, Progress } from "./packs";
import type { Passage } from "./language";

declare const __BERGAMOT__: string;
type ResponseRow = { target: { text: string } };

export async function translate(
  parts: Passage[],
  pair: Exclude<Pack, "potion">,
  data: ArrayBuffer[],
  signal: AbortSignal,
  report: Progress,
) {
  signal.throwIfAborted();
  const source = URL.createObjectURL(
    new Blob([__BERGAMOT__], { type: "text/javascript" }),
  );
  const engine = new Worker(source);
  let id = 0;
  function call<T>(
    name: string,
    args: unknown[],
    transfer: ArrayBuffer[] = [],
  ) {
    signal.throwIfAborted();
    return new Promise<T>((resolve, reject) => {
      const stop = () => reject(signal.reason);
      signal.addEventListener("abort", stop, { once: true });
      const fail = () => {
        signal.removeEventListener("abort", stop);
        reject(
          Error(
            "Translation could not finish. Try fewer pages in a current 64-bit Edge or Chrome browser.",
          ),
        );
      };
      engine.onerror = fail;
      engine.onmessageerror = fail;
      engine.onmessage = (e) => {
        if (e.data.id !== id) return;
        signal.removeEventListener("abort", stop);
        if (e.data.error) fail();
        else resolve(e.data.result);
      };
      engine.postMessage({ id: ++id, name, args }, transfer);
    });
  }
  try {
    report("Starting translation…");
    await call("initialize", [{}]);
    const model = { from: pair.slice(0, 2), to: pair.slice(2) };
    await call(
      "loadTranslationModel",
      [model, { model: data[0], shortlist: data[1], vocabs: [data[2]] }],
      data,
    );
    const output: Passage[] = [];
    for (let i = 0; i < parts.length; i += 6) {
      const group = parts.slice(i, i + 6);
      report("Translating · " + (i + 1) + " of " + parts.length);
      const rows = await call<ResponseRow[]>("translate", [
        {
          models: [model],
          texts: group.map((p) => ({
            text: p.text,
            html: false,
            qualityScores: false,
          })),
        },
      ]);
      group.forEach((p, j) => {
        const text = rows[j]?.target.text.trim();
        if (!text)
          throw Error(
            "An empty translation was returned on page " +
              p.page +
              ". Check the source language.",
          );
        const last = output.at(-1);
        if (last && last.page === p.page)
          last.text += (p.newBlock ? "\n" : " ") + text;
        else output.push({ page: p.page, text });
      });
    }
    return output;
  } finally {
    engine.terminate();
    URL.revokeObjectURL(source);
  }
}
