// Checks the built site: every internal link, image, file and #anchor must exist.
// Run "npm run build" first, then "npm run check".
import fs from "node:fs";
import path from "node:path";

const OUT = "_site";
const prefix = (process.env.PATH_PREFIX ?? "/").replace(/\/?$/, "/");
const pages = fs.readdirSync(OUT, { recursive: true }).filter((f) => f.endsWith(".html"));
const html = new Map(pages.map((f) => [f, fs.readFileSync(path.join(OUT, f), "utf8")]));
const ids = new Map();
const idsOf = (f) => {
  if (!ids.has(f)) ids.set(f, new Set([...html.get(f).matchAll(/\s(?:id|name)="([^"]+)"/g)].map((m) => m[1])));
  return ids.get(f);
};
const isFile = (f) => fs.existsSync(path.join(OUT, f)) && fs.statSync(path.join(OUT, f)).isFile();
const find = (p) => [p, `${p}.html`, path.join(p, "index.html")].find(isFile);
// Links that were already broken on the old Squarespace site. Fix one, then delete its line.
const known = new Set(fs.readFileSync("scripts/known-broken-links.txt", "utf8").split("\n").filter((l) => l && !l.startsWith("#")));
const unescape = (s) => s.replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"');

const problems = new Map();
const skipped = new Set();
let checked = 0;
for (const [file, text] of html) {
  const refs = [...text.matchAll(/\s(?:href|src|poster|content)="([^"]*)"/g)].map((m) => unescape(m[1]));
  for (const ref of refs) {
    if (!ref.startsWith("/") && !ref.startsWith("#")) continue;
    if (ref.startsWith("//")) continue;
    checked++;
    const plain = ref.startsWith(prefix) ? `/${ref.slice(prefix.length)}` : ref;
    const note = (why) => {
      if (known.has(plain)) return skipped.add(plain);
      problems.set(`${why}: ${plain}`, [...(problems.get(`${why}: ${plain}`) ?? []), file]);
    };
    const [address, anchor] = ref.split("#");
    let target = file;
    if (address) {
      if (!address.startsWith(prefix) && address !== prefix.slice(0, -1)) {
        note("outside the site's base path");
        continue;
      }
      target = find(decodeURIComponent(address.split("?")[0]).slice(prefix.length) || "index.html");
      if (!target) {
        note("missing");
        continue;
      }
    }
    if (anchor && target.endsWith(".html") && !idsOf(target).has(decodeURIComponent(anchor))) note("no such #anchor");
  }
}

console.log(`${pages.length} pages, ${checked} internal links checked, ${problems.size} new problems (${skipped.size} known, see scripts/known-broken-links.txt)`);
for (const [what, where] of problems) console.log(`  ${what}   (on ${where.length} page${where.length > 1 ? "s" : ""}, e.g. ${where[0]})`);
if (problems.size) process.exit(1);
