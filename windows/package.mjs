// Gather only the release binaries, documentation and notices from this build.
import {
  readFileSync,
  writeFileSync,
  existsSync,
  mkdirSync,
  copyFileSync,
} from "node:fs";
import { join } from "node:path";

const assets = JSON.parse(
  readFileSync("windows/obj/project.assets.json", "utf8"),
);
const packages = Object.keys(assets.packageFolders);
const dependencies =
  Object.values(assets.project.frameworks)[0].downloadDependencies ?? [];
const names = Object.keys(assets.libraries).concat(
  dependencies.map((p) => p.name + "/" + p.version.slice(1).split(",")[0]),
);
function notices(prefix, filenames) {
  const pkg = names.find((n) => n.startsWith(prefix + "/"));
  if (!pkg) throw Error("Missing runtime package " + prefix);
  const root = packages
    .map((p) => join(p, pkg.toLowerCase()))
    .find((p) => existsSync(p));
  if (!root) throw Error("Cannot locate " + pkg);
  return [
    pkg,
    ...filenames.map((n) => readFileSync(join(root, n), "utf8")),
  ].join("\n");
}
const licenses = [
  notices("Microsoft.Web.WebView2", ["LICENSE.txt", "NOTICE.txt"]),
  notices("Microsoft.NETCore.App.Runtime.win-x64", [
    "LICENSE.TXT",
    "THIRD-PARTY-NOTICES.TXT",
  ]),
  notices("Microsoft.WindowsDesktop.App.Runtime.win-x64", ["LICENSE"]),
];
mkdirSync("release/package", { recursive: true });
writeFileSync("release/package/Windows-Notices.txt", licenses.join("\n\n"));
for (const file of [
  "README.md",
  "RELEASE.md",
  "PRIVACY.md",
  "ROADMAP.md",
  "release/Paperkit.exe",
  "dist/index.html",
]) {
  copyFileSync(
    file,
    join(
      "release/package",
      file === "dist/index.html" ? "Paperkit.html" : file.split("/").at(-1),
    ),
  );
}
mkdirSync("release/package/docs", { recursive: true });
copyFileSync("docs/editor.png", "release/package/docs/editor.png");
copyFileSync("docs/redact.png", "release/package/docs/redact.png");
copyFileSync("docs/convert.png", "release/package/docs/convert.png");
copyFileSync(
  "docs/Bergamot-LICENSE.txt",
  "release/package/docs/Bergamot-LICENSE.txt",
);
copyFileSync("docs/language.png", "release/package/docs/language.png");
copyFileSync("docs/home.png","release/package/docs/home.png");
