import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import fs from "node:fs";
import path from "node:path";
const packages = [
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
  "Tesseract OCR trained data for English, French and Spanish (tessdata, Apache-2.0), distributed by @tesseract.js-data (MIT).\n\n" +
  packages
    .map((pkg) => {
      const dir = path.join("node_modules", pkg);
      const name = fs
        .readdirSync(dir)
        .find((f) => /^license(\.(md|txt))?$/i.test(f));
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
const models = Object.fromEntries(
  ["eng", "spa", "fra"].map((lang) => [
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
const policy =
  "default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval' blob:; style-src 'unsafe-inline'; worker-src blob:; font-src data: blob:; img-src data: blob:";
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
    __NOTICES__: JSON.stringify(licenses),
  },
  build: {
    target: "es2022",
    rollupOptions: {
      external: ["@google-cloud/kms", "@google-cloud/secret-manager"],
    },
  },
});
