// Package only the documented distribution files. Never glob the publish directory.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { zipSync } from "fflate";
import metadata from "../package.json" with { type: "json" };
const { version } = metadata;
const name = "Paperkit-" + version;
const folder = join("release", "assets", "v" + version);
const files = [
  "Paperkit.exe",
  "Paperkit.html",
  "Windows-Notices.txt",
  "README.md",
  "ROADMAP.md",
  "PRIVACY.md",
  "RELEASE.md",
  "docs/home.png",
  "docs/editor.png",
  "docs/redact.png",
  "docs/convert.png",
  "docs/language.png",
  "docs/Bergamot-LICENSE.txt",
];
const read = (file) => readFileSync(join("release", "package", file));
if (
  !readFileSync("windows/Paperkit.csproj", "utf8").includes(
    "<Version>" + version + "</Version>",
  ) ||
  read("RELEASE.md").toString().split(/\r?\n/)[0] !== "# Paperkit " + version
) {
  throw Error("Release notes and executable versions must match package.json.");
}
if (
  process.env.GITHUB_REF_TYPE === "tag" &&
  process.env.GITHUB_REF_NAME !== "v" + version
)
  throw Error("Release tag differs from package version.");
const archive = Object.fromEntries(
  files.map((f) => [f, [read(f), { level: f.endsWith(".exe") ? 0 : 6 }]]),
);
mkdirSync(folder, { recursive: true });
const checks = [];
function asset(file, data) {
  writeFileSync(join(folder, file), data);
  checks.push(createHash("sha256").update(data).digest("hex") + "  " + file);
}
asset(name + "-Windows-x64.zip", zipSync(archive));
asset(name + ".html", read("Paperkit.html"));
writeFileSync(join(folder, "SHA256SUMS.txt"), checks.join("\n") + "\n");
copyFileSync("RELEASE.md", join(folder, "RELEASE.md"));
console.log(checks.join("\n"));
