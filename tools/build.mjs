/* Build script for UBG ULTRA.
   Usage: node tools/build.mjs [base-url]

   Produces:
   - assets/js/games.js          (regenerated from games.json, used by the offline version)
   - dist/ubg-ultra.html         (the whole site in ONE file, publishable anywhere)

   The single file inlines the CSS, JS, and game catalog. Game files and cloak
   icons load from [base-url] (default: the GitHub Pages site), so the single
   file works from any host — paste it into any static host, pastebin-to-html
   service, or open it locally. */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const BASE = (process.argv[2] || "https://realomlit.github.io/UBG-Ultra/").replace(/\/?$/, "/");

const read = (p) => readFileSync(join(root, p), "utf8");
const noScriptEnd = (js) => js.replace(/<\/script/gi, "<\\/script");

const games = JSON.parse(read("assets/js/games.json"));
writeFileSync(
  join(root, "assets/js/games.js"),
  "/* generated from games.json by tools/build.mjs */\nwindow.UBG_GAMES = " + JSON.stringify(games) + ";\n"
);

const css = read("assets/css/style.css");
const appJs = read("assets/js/app.js");

let html = read("index.html");
html = html.replace(
  /<link rel="stylesheet" href="assets\/css\/style.css">/,
  () => "<style>\n" + css + "\n</style>"
);
html = html.replace(
  /<link rel="icon" id="favicon" href="assets\/media\/favicon\/default.png">/,
  () => `<link rel="icon" id="favicon" href="${BASE}assets/media/favicon/default.png">`
);
html = html.replace(
  /<script src="assets\/js\/games.js"><\/script>\s*<script src="assets\/js\/app.js"><\/script>/,
  () => "<script>\nwindow.UBG_BASE = " + JSON.stringify(BASE) + ";\nwindow.UBG_GAMES = " +
    noScriptEnd(JSON.stringify(games)) + ";\n</script>\n<script>\n" + noScriptEnd(appJs) + "\n</script>"
);

mkdirSync(join(root, "dist"), { recursive: true });
writeFileSync(join(root, "dist/ubg-ultra.html"), html);
console.log(`Built dist/ubg-ultra.html (${games.length} games, base ${BASE})`);
