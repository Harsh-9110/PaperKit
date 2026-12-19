import manifest from "./models.json";

export const packNames = {
  potion: "Semantic summary · English",
  enes: "English → Spanish",
  esen: "Spanish → English",
  enfr: "English → French",
  fren: "French → English",
};
export type Pack = keyof typeof manifest;
export type Progress = (label: string) => void;
export const packSize = (id: Pack) =>
  manifest[id].reduce((total, f) => total + f.size, 0);

async function storage<T>(
  run: (store: IDBObjectStore) => IDBRequest<T>,
  write = false,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const db = indexedDB.open("Paperkit-language", 1);
    db.onupgradeneeded = () => db.result.createObjectStore("packs");
    db.onerror = () =>
      reject(
        Error(
          "Local model storage is unavailable. Allow site storage or use a regular browser window.",
        ),
      );
    db.onsuccess = () => {
      const conn = db.result;
      const tx = conn.transaction("packs", write ? "readwrite" : "readonly");
      const result = run(tx.objectStore("packs"));
      tx.oncomplete = () => resolve(result.result);
      tx.onabort = () =>
        reject(
          Error("Could not access the model. Check available storage space."),
        );
      conn.close();
    };
  });
}
export const installed = () => storage((store) => store.getAllKeys());
export const removePack = (id: Pack) =>
  storage((store) => store.delete(id), true);

async function check(
  bytes: ArrayBuffer,
  part: { size: number; sha256: string },
) {
  if (bytes?.byteLength !== part.size)
    throw Error(
      "Incomplete model file. Remove the pack if installed and retry.",
    );
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  if (
    Array.from(digest, (v) => v.toString(16).padStart(2, "0")).join("") !==
    part.sha256
  )
    throw Error(
      "Model verification failed. Remove the pack if installed and retry.",
    );
}
export async function loadPack(id: Pack, signal: AbortSignal) {
  const data: ArrayBuffer[] | undefined = await storage((s) => s.get(id));
  if (!data) throw Error("This pack is missing. Download it again.");
  for (const [index, file] of manifest[id].entries()) {
    signal.throwIfAborted();
    await check(data[index], file);
  }
  return data;
}
// This is the only network operation. It takes a catalog key, never document data.
export async function installPack(
  id: Pack,
  signal: AbortSignal,
  report: Progress,
) {
  const data: ArrayBuffer[] = [];
  let received = 0;
  for (const part of manifest[id]) {
    const buffer = new Uint8Array(part.size);
    try {
      const r = await fetch(part.url, {
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.any([signal, AbortSignal.timeout(180000)]),
      });
      if (!r.ok || !r.body) throw Error();
      const reader = r.body.getReader();
      let offset = 0;
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        if (offset + value.length > part.size) {
          await reader.cancel();
          throw Error();
        }
        buffer.set(value, offset);
        offset += value.length;
        received += value.length;
        report(
          "Downloading · " + Math.floor((100 * received) / packSize(id)) + "%",
        );
      }
      if (offset !== part.size) throw Error();
    } catch {
      throw Error(
        "Download failed. Check your connection and retry. Other tools still work offline.",
      );
    }
    report("Verifying files…");
    await check(buffer.buffer, part);
    data.push(buffer.buffer);
  }
  signal.throwIfAborted();
  await storage((s) => s.put(data, id), true);
}
