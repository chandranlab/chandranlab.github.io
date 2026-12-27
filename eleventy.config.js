import { readdirSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { load as loadYaml } from "js-yaml";
import sharp from "sharp";
import { imageSize } from "image-size";
import { EleventyHtmlBasePlugin } from "@11ty/eleventy";
import * as blocks from "./lib/blocks.js";

const IMAGES = "src/assets/images";
const TIMEZONE = "UTC";

export default function (config) {
  // Changes whenever the styles or scripts change, so browsers never keep an old copy
  config.addGlobalData("assetVersion", () => {
    const hash = createHash("sha1");
    for (const dir of ["src/assets/css", "src/assets/js"])
      for (const f of readdirSync(dir).sort()) if (/\.(css|js)$/.test(f)) hash.update(readFileSync(`${dir}/${f}`));
    return hash.digest("hex").slice(0, 8);
  });

  config.addPlugin(EleventyHtmlBasePlugin);
  config.addDataExtension("yml", (text) => loadYaml(text));

  // Files copied to the site as they are
  config.addPassthroughCopy({ "src/assets": "assets" });
  config.addPassthroughCopy({ "src/files": "s" }); // PDFs keep their /s/... addresses
  config.addWatchTarget("lib/");

  // ---- Feeds: every file in these folders, newest first -------------------
  const newest = (a, b) => b.date - a.date;
  const folder = (glob) => (api) => api.getFilteredByGlob(glob).sort(newest);
  config.addCollection("news", folder("src/news/*.{html,md}"));
  config.addCollection("publications", folder("src/publications/*.{html,md}"));
  config.addCollection("events", folder("src/events/*.{html,md}"));

  // Posts grouped by month for the "Browse by date" lists
  const byMonth = (glob) => (api) => {
    const months = new Map();
    for (const post of api.getFilteredByGlob(glob).sort(newest)) {
      const key = post.date.toISOString().slice(0, 7);
      if (!months.has(key)) months.set(key, []);
      months.get(key).push(post);
    }
    return [...months].map(([key, posts]) => ({ key, posts }));
  };
  config.addCollection("newsMonths", byMonth("src/news/*.{html,md}"));
  config.addCollection("publicationsMonths", byMonth("src/publications/*.{html,md}"));

  // Publications grouped by topic for the /blog/tag/... pages
  config.addCollection("topics", (api) => {
    const topics = new Map();
    for (const paper of api.getFilteredByGlob("src/publications/*.{html,md}").sort(newest)) {
      for (const topic of paper.data.topics ?? []) {
        if (!topics.has(String(topic))) topics.set(String(topic), []);
        topics.get(String(topic)).push(paper);
      }
    }
    return [...topics].map(([name, papers]) => ({ name, papers }));
  });

  // Old addresses that should keep working
  config.addCollection("oldUrls", (api) =>
    api.getAll().flatMap((page) =>
      (page.data.old_urls ?? []).map((from) => ({
        from,
        to: page.data.link ?? blocks.cleanUrl(page.url),
      })),
    ),
  );

  // ---- Filters ------------------------------------------------------------
  config.addFilter("longDate", (d) =>
    new Date(d).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "2-digit", timeZone: TIMEZONE }),
  );
  config.addFilter("monthName", (key) =>
    new Date(`${key}-15T00:00:00Z`).toLocaleDateString("en-US", { year: "numeric", month: "long", timeZone: TIMEZONE }),
  );
  config.addFilter("isoDate", (d) => new Date(d).toISOString().slice(0, 10));
  config.addFilter("cleanUrl", blocks.cleanUrl);
  config.addFilter("address", blocks.address);
  config.addFilter("topicSlug", (t) => String(t).replace(/ /g, "+"));
  config.addFilter("wrapPost", blocks.wrapPost);
  config.addFilter("plainText", (s) => blocks.plain(s).replace(/\s+/g, " ").trim());
  // The sentence Google shows under a link when a page has no search_description:
  // the abstract of a paper, or the first real paragraph of a news post or event
  config.addFilter("autoDescription", (raw, lead) => {
    const body = String(raw ?? "").replace(/^---[\s\S]*?\n---\n/, "").replace(/\{%[\s\S]*?%\}/g, "\n");
    const abstract = body.split(/>\s*ABSTRACT\s*</i)[1];
    const clean = (s) => blocks.plain(s.replace(/<sup>[\s\S]*?<\/sup>/g, "")).replace(/\s+/g, " ").trim();
    const text = [...(abstract ? `<${abstract}` : body).matchAll(/<(p|h3)\b[^>]*>([\s\S]*?)<\/\1>/g)]
      .map((m) => clean(m[2]))
      .find((t) => t.length >= 70 && !/^\[|doi:| \| .* \| /i.test(t));
    if (!text) return "";
    const full = lead ? `${lead}: ${text}` : text;
    return full.length <= 158 ? full : `${full.slice(0, 157).replace(/\s+\S*$/, "").replace(/[\s,;:.–—-]+$/, "")}…`;
  });
  // Words the publication search looks through (title, authors, abstract)
  config.addFilter("searchText", (raw) =>
    String(raw).replace(/\{%[\s\S]*?%\}|<[^>]+>|&\w+;/g, " ").replace(/\s+/g, " ").trim().slice(0, 4000),
  );
  config.addFilter("shorten", (s, n) => {
    if (s.length <= n) return s;
    return s.slice(0, n + 1).replace(/\s+\S*$/, "") + " ...";
  });
  config.addFilter("neighbours", (posts, url) => {
    const i = posts.findIndex((p) => p.url === url);
    return { newer: posts[i - 1], older: posts[i + 1] };
  });

  // ---- Small versions of photos, made at build time -------------------------
  const wanted = new Map();
  const thumb = (src, width) => {
    const out = `${width}/${src}`;
    wanted.set(out, { src, width });
    return `/assets/thumbs/${out}`;
  };
  config.addFilter("thumb", thumb);

  // Width divided by height of a photo
  const shapes = new Map();
  const shape = (src) => {
    if (!shapes.has(src)) {
      const { width, height } = imageSize(fs.readFileSync(path.join(IMAGES, src)));
      shapes.set(src, Math.round((width / height) * 1000) / 1000);
    }
    return shapes.get(src);
  };
  // The banner's height changes with the title, so its position is worked out in the stylesheet
  config.addFilter("bannerStyle", (src, focus) => {
    const [x, y] = (focus ?? "0.5,0.5").split(",");
    return `--shape:${shape(src)};--x:${Math.round(x * 1000) / 1000};--y:${Math.round(y * 1000) / 1000}`;
  });

  config.on("eleventy.after", async ({ directories }) => {
    const jobs = [...wanted];
    const work = async () => {
      for (let job = jobs.pop(); job; job = jobs.pop()) {
        const [out, { src, width }] = job;
        const from = path.join(IMAGES, src);
        const cached = path.join(".cache/thumbs", out);
        const to = path.join(directories.output, "assets/thumbs", out);
        if (!fs.existsSync(from)) throw new Error(`Image not found: ${from}`);
        if (!fs.existsSync(cached) || fs.statSync(cached).mtimeMs < fs.statSync(from).mtimeMs) {
          fs.mkdirSync(path.dirname(cached), { recursive: true });
          await sharp(from, { animated: false }).rotate().resize({ width, withoutEnlargement: true }).toFile(cached);
        }
        fs.mkdirSync(path.dirname(to), { recursive: true });
        fs.copyFileSync(cached, to);
      }
    };
    await Promise.all([1, 2, 3, 4].map(work));
  });

  // ---- Building blocks used inside pages (see README) -----------------------
  for (const name of ["line", "spacer", "image", "gallery", "videos", "youtube", "audio", "altmetric", "search", "map", "divider"]) {
    config.addShortcode(name, (...args) => blocks[name]({ thumb, shape }, ...args));
  }
  config.addShortcode("feed", function (...args) {
    return blocks.feed({ thumb, shape, collections: this.ctx.collections }, ...args);
  });
  config.addShortcode("months", function (...args) {
    return blocks.months({ collections: this.ctx.collections }, ...args);
  });
  config.addPairedShortcode("text", blocks.text);

  return {
    dir: { input: "src", includes: "_includes", data: "_data", output: "_site" },
    templateFormats: ["html", "md", "njk"],
    htmlTemplateEngine: "njk",
    markdownTemplateEngine: "njk",
    pathPrefix: process.env.PATH_PREFIX || "/",
  };
}
