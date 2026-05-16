import { copyFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

const targets = [
  ["node_modules/turndown/lib/turndown.browser.umd.js", "vendor/turndown.js"],
  [
    "node_modules/turndown-plugin-gfm/dist/turndown-plugin-gfm.js",
    "vendor/turndown-plugin-gfm.js",
  ],
  ["node_modules/@mozilla/readability/Readability.js", "vendor/Readability.js"],
];

mkdirSync("vendor", { recursive: true });
for (const [from, to] of targets) {
  mkdirSync(dirname(to), { recursive: true });
  copyFileSync(from, to);
  console.log(`vendored ${to}`);
}
