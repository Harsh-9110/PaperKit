import { transformSync } from "esbuild";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import fs from "node:fs";
import path from "node:path";
const packages = [
  "reamkit",
  "@expo-google-fonts/arimo",
  "pptxgenjs",
  "jszip",
  "parse5",
  "entities",
  "fast-xml-parser",
  "fast-xml-builder",
  "anynum",
  "is-unsafe",
  "path-expression-matcher",
  "strnum",
  "xml-naming",
  "core-util-is",
  "immediate",
  "inherits",
  "lie",
  "process-nextick-args",
  "readable-stream",
  "safe-buffer",
  "setimmediate",
  "string_decoder",
  "util-deprecate",

  "@libpdf/core",
  "@libpdf/core/node_modules/pako",
  "@noble/ciphers",
  "@noble/hashes",
  "@scure/base",
  "asn1js",
  "lru-cache",
  "pkijs",
  "pkijs/node_modules/@noble/hashes",
  "pvutils",
  "pvtsutils",
  "bytestreamjs",
  "pkijs/node_modules/tslib",
  "tesseract.js-core",
  "react",
  "react-dom",
  "scheduler",
  "pdf-lib",
  "@pdf-lib/upng",
  "@pdf-lib/standard-fonts",
  "pako",
  "tslib",
  "pdfjs-dist",
  "fflate",
  "lucide-react",
  "@fontsource-variable/inter",
];
const licenses =
  "@browsermt/bergamot-translator 0.4.9 (MPL-2.0). Upstream source https://github.com/browsermt/bergamot-translator and https://www.npmjs.com/package/@browsermt/bergamot-translator/v/0.4.9. Local asset-loading changes in https://github.com/Harsh-9110/PaperKit/blob/main/vite.config.js.\n" +
  fs.readFileSync("docs/Bergamot-LICENSE.txt", "utf8") +
  "\n\n" +
  fs.readFileSync(
    "node_modules/@expo-google-fonts/arimo/LICENSE_FONT",
    "utf8",
  ) +
  "\n\n" +
  "@nodable/entities 3.1.0 by Amit Gupta (MIT). See the MIT terms under fast-xml-parser.\n\n" +
  "Tesseract OCR trained data for English, French, Hindi and Spanish (tessdata, Apache-2.0), distributed by @tesseract.js-data (MIT).\n\n" +
  packages
    .map((pkg) => {
      const dir = path.join("node_modules", pkg);
      const name = fs
        .readdirSync(dir)
        .find((f) => /^license(\.(md|txt|markdown))?$/i.test(f));
      const version = JSON.parse(
        fs.readFileSync(path.join(dir, "package.json"), "utf8"),
      ).version;
      return (
        pkg +
        " " +
        version +
        "\n" +
        fs.readFileSync(path.join(dir, name), "utf8")
      );
    })
    .join("\n\n");
const fontFiles = [
  "400Regular",
  "700Bold",
  "400Regular_Italic",
  "700Bold_Italic",
].map((name) =>
  fs
    .readFileSync(
      path.join(
        "node_modules/@expo-google-fonts/arimo",
        name,
        "Arimo_" + name + ".ttf",
      ),
    )
    .toString("base64"),
);
const models = Object.fromEntries(
  ["eng", "spa", "fra", "hin"].map((lang) => [
    lang,
    fs
      .readFileSync(
        path.join(
          "node_modules",
          "@tesseract.js-data",
          lang,
          "4.0.0_best_int",
          lang + ".traineddata.gz",
        ),
      )
      .toString("base64"),
  ]),
);
// Keep the pinned Bergamot worker and its runtime in the offline HTML.
// Only the model weights are downloaded. The two replacements supply local assets.
const bergamotFile = (file, encoding = "utf8") =>
  fs.readFileSync(
    path.join("node_modules/@browsermt/bergamot-translator/worker", file),
    encoding,
  );
const script = bergamotFile("bergamot-translator-worker.js");
const wasm = bergamotFile("bergamot-translator-worker.wasm", "base64");
const worker = bergamotFile("translator-worker.js")
  .replace(
    "await self.fetch(new URL('./bergamot-translator-worker.wasm', self.location))",
    () =>
      `new Response(Uint8Array.from(atob("${wasm}"), c=>c.charCodeAt(0)),{headers:{"Content-Type":"application/wasm"}})`,
  )
  .replace(
    "self.importScripts('bergamot-translator-worker.js');",
    () =>
      `self.importScripts(URL.createObjectURL(new Blob([${JSON.stringify(script)}],{type:"text/javascript"})));`,
  );
if (!worker.includes(wasm) || !worker.includes(JSON.stringify(script)))
  throw Error("Check the Bergamot worker asset imports.");
const pdfWorker = transformSync(
  fs.readFileSync("node_modules/pdfjs-dist/build/pdf.worker.min.mjs", "utf8"),
  {
    format: "iife",
    target: "es2022",
    minify: true,
    define: { "import.meta.url": "self.location.href" },
  },
).code;
const policy =
  "default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval' blob:; style-src 'unsafe-inline'; worker-src blob:; font-src data: blob:; img-src data: blob:; connect-src https://bergamot.s3.amazonaws.com/models/ https://huggingface.co/minishlab/potion-base-8M/ https://*.cdn.hf.co https://*.xethub.hf.co";
const offline = {
  name: "offline-policy",
  apply: "build",
  transformIndexHtml(html) {
    return html.replace(
      "<head>",
      '<head><meta http-equiv="Content-Security-Policy" content="' +
        policy +
        '">',
    );
  },
};
export default defineConfig({
  plugins: [viteSingleFile(), offline],
  define: {
    __MODELS__: JSON.stringify(models),
    __PDF_WORKER__: JSON.stringify(pdfWorker),
    __BERGAMOT__: JSON.stringify(worker),
    __ARIMO__: JSON.stringify(fontFiles),
    __NOTICES__: JSON.stringify(licenses),
  },
  build: {
    target: "es2022",
    rollupOptions: {
      external: ["@google-cloud/kms", "@google-cloud/secret-manager"],
    },
  },
});
