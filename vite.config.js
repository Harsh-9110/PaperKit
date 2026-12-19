import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import fs from "node:fs";
import path from "node:path";
const packages = [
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
const licenses = packages
  .map((pkg) => {
    const dir = path.join("node_modules", pkg);
    const name = fs
      .readdirSync(dir)
      .find((f) => /^license(\.(md|txt))?$/i.test(f));
    const version = JSON.parse(
      fs.readFileSync(path.join(dir, "package.json"), "utf8"),
    ).version;
    return (
      pkg + " " + version + "\n" + fs.readFileSync(path.join(dir, name), "utf8")
    );
  })
  .join("\n\n");
const policy =
  "default-src 'none'; script-src 'unsafe-inline' blob:; style-src 'unsafe-inline'; worker-src blob:; font-src data: blob:; img-src data: blob:";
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
  define: { __NOTICES__: JSON.stringify(licenses) },
  build: { target: "es2022" },
});
