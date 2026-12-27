// The building blocks used inside pages: {% image %}, {% gallery %}, {% feed %} ...
// Each function returns HTML. README.md shows how to use them.

export const esc = (s) =>
  String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** /tse2026.html -> /tse2026, /news/index.html -> /news */
export const cleanUrl = (url) => (url || "").replace(/\/index\.html$|\.html$/, "").replace(/(.)\/$/, "$1") || "/";

/** Where a feed item points: its own page, or the outside link in its front matter */
export const address = (item) => {
  const { data, url } = item;
  if (item.page?.inputPath?.includes("/src/news/") || !data.link) return cleanUrl(url);
  return data.link;
};

const split = (args) => {
  const last = args.at(-1);
  if (last && typeof last === "object" && last.__keywords) return [args.slice(0, -1), last];
  return [args, {}];
};
/** Where to place a cropped photo so its focus point ("0.5,0.33") sits as close to the middle as it can.
 *  `photo` and `frame` are width divided by height. */
const focus = (f, photo, frame) => {
  if (!f) return null;
  const spare = [photo / frame, frame / photo]; // photo size compared with the frame, once it covers it
  return f.split(",").map((n, i) => {
    const size = Math.max(1, spare[i]);
    const at = size > 1.001 ? (size * n - 0.5) / (size - 1) : 0.5;
    return `${Math.round(Math.min(1, Math.max(0, at)) * 1000) / 10}%`;
  }).join(" ");
};
// Codes such as &nbsp; and &amp; become ordinary characters
const codes = { nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“" };
const decode = (s) =>
  s.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (all, dec, hex, name) =>
    dec || hex ? String.fromCodePoint(dec ? Number(dec) : parseInt(hex, 16)) : (codes[name] ?? all));
/** Text without HTML tags or codes, for titles, descriptions and search */
export const plain = (html) => decode(String(html ?? "").replace(/(\s*<br\s*\/?>\s*)+$/g, "").replace(/<br\s*\/?>/g, ", ").replace(/<[^>]+>/g, ""));

function block(kind, { cols, float, id, tint, lineHeight, cls = "" } = {}, html) {
  const c = ["sqs-block", `${kind}-block`, `sqs-block-${kind}`, cols && `col-${cols}`, float && `float float-${float}`, tint && `tint-${tint}`, cls];
  return `<div class="${c.filter(Boolean).join(" ")}"${id ? ` id="${id}"` : ""}${lineHeight ? ` style="--line-height:${lineHeight}px"` : ""}><div class="sqs-block-content">${html}</div></div>`;
}

const section = (html) =>
  `<div class="sqs-layout sqs-grid-12 columns-12"><div class="row"><div class="col-12">${html}</div></div></div>`;

/** Wrap page content in the site grid. Plain Markdown gets a text block around it. */
export function wrapPost(content) {
  const body = String(content);
  if (!body.trim()) return "";
  const parts = body.split("<!--divider-->");
  // Pages made only of <div class="row"> sections already have their columns laid out
  const ownRows = (p) => {
    let depth = 0;
    for (const [tag] of p.matchAll(/<div\b[^>]*>|<\/div>/g)) {
      if (tag === "</div>") depth--;
      else if (depth++ === 0 && tag !== '<div class="row">') return false;
    }
    return p.includes('<div class="row">');
  };
  return parts.map((p) => ownRows(p) ? `<div class="sqs-layout sqs-grid-12 columns-12">${p}</div>` : section(p.includes("sqs-block") ? p : block("html", {}, `<div class="sqs-html-content">${p}</div>`))).join("\n");
}

export const divider = () => "<!--divider-->";
export const line = (_, ...a) => block("horizontalrule", split(a)[1], "<hr>");
/** Empty space. `ratio` makes it grow with the page: ratio=10 adds 10% of the width. */
export const spacer = (_, ...a) => {
  const [, o] = split(a);
  return block("spacer", { ...o, cls: o.ratio ? "" : "sized vsize-1" }, o.ratio ? `<div style="padding-bottom:${o.ratio}%">&nbsp;</div>` : "&nbsp;");
};
export const text = (content, o = {}) => block("html", o, `<div class="sqs-html-content">${content}</div>`);

export function image(_, ...args) {
  const [[src], o] = split(args);
  const known = o.width && o.height;
  const ratio = o.ratio ?? (known ? (o.height / o.width) * 100 : null);
  const pos = o.focus && ratio && known ? focus(o.focus, o.width / o.height, 100 / ratio) : null;
  const img = `<img src="/assets/images/${src}" alt="${esc(plain(o.alt))}" loading="lazy"${pos ? ` style="object-position:${pos}"` : ""}>`;
  const frame = ratio
    ? `<div class="photo-frame${o.rounded ? " rounded" : ""}" style="padding-bottom:${Math.round(ratio * 1000) / 1000}%">${img}</div>`
    : `<div class="photo-natural">${img}</div>`;
  const linked = o.link ? `<a href="${esc(o.link)}"${o.newtab ? ' target="_blank" rel="noopener"' : ""}>${frame}</a>` : frame;
  const caption = o.caption === " " ? '<figcaption class="image-caption-wrapper"></figcaption>' : o.caption
    ? `<figcaption class="image-caption-wrapper"><div class="image-caption">${/^<p/.test(o.caption) ? o.caption : `<p>${o.caption}</p>`}</div></figcaption>`
    : "";
  return block("image", o, `<div class="image-block-outer-wrapper layout-caption-${caption ? "below" : "hidden"} design-layout-inline"><figure class="sqs-block-image-figure intrinsic"${o.width && !o.stretch ? ` style="max-width:${o.width}px"` : ""}>${linked}${caption}</figure></div>`);
}

/** A photo grid. `photos` is a list of {image, title, link, focus}, or the people list. */
export function gallery({ thumb, shape }, ...args) {
  const [[photos], o] = split(args);
  if (!Array.isArray(photos)) throw new Error("gallery: no list of photos was given");
  const cols = o.columns ?? 3;
  const gap = o.gap ?? 7;
  const slides = photos.map((p) => {
    const file = p.image ?? p.photo;
    const title = p.title ?? (p.name ? [p.name, p.role, p.extra].filter(Boolean).join("<br>") + (p.orcid ? `<span class="slide-orcid"><br>ORCID: ${p.orcid}</span>` : "") : "");
    const pos = p.focus ? focus(p.focus, shape(file), o.shape === "standard-vertical" ? 2 / 3 : 1) : null;
    const img = `<img src="${thumb(file, cols > 4 ? 400 : cols > 2 ? 640 : 1000)}" alt="${esc(plain(title))}" loading="lazy"${pos ? ` style="object-position:${pos}"` : ""}>`;
    const inner = o.lightbox
      ? `<a class="image-slide-anchor" data-lightbox href="/assets/images/${file}" data-title="${esc(plain(title))}">${img}</a>`
      : p.link
        ? `<a class="image-slide-anchor" href="${esc(p.link)}"${/^\//.test(p.link) ? "" : ' target="_blank" rel="noopener"'}>${img}</a>`
        : `<span class="image-slide-anchor">${img}</span>`;
    return `<div class="slide sqs-gallery-design-grid-slide"><div class="margin-wrapper">${inner}${o.titles && title ? `<div class="image-slide-title">${title}</div>` : ""}</div></div>`;
  });
  return block("gallery", o, `<div class="sqs-gallery-container sqs-gallery-block-grid sqs-gallery-aspect-ratio-${o.shape ?? "square"} sqs-gallery-thumbnails-per-row-${cols} clear" style="--gap:${gap}px"><div class="sqs-gallery sqs-gallery-design-grid">${slides.join("")}</div></div>`);
}

const player = (id, start) => `https://www.youtube-nocookie.com/embed/${id}?rel=0${start ? `&start=${start}` : ""}`;

export function youtube(_, ...args) {
  const [[id, titleArg], o] = split(args);
  const title = esc(o.title ?? titleArg ?? "YouTube video");
  const src = player(id, o.start);
  const inner = o.poster
    ? `<button class="video-poster" type="button" data-video="${esc(src)}&autoplay=1" aria-label="Play video"><img src="/assets/images/${o.poster}" alt="" loading="lazy"><span class="video-play"></span></button>`
    : `<iframe src="${esc(src)}" title="${title}" loading="lazy" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
  const caption = o.caption ? `<div class="video-caption-wrapper"><div class="video-caption">${/^<p/.test(o.caption) ? o.caption : `<p>${o.caption}</p>`}</div></div>` : "";
  return block("video", o, `<div class="video-frame" style="padding-bottom:${o.ratio ?? 56.25}%">${inner}</div>${caption}`);
}

/** The video carousel at the top of the news page. */
export function videos({ thumb }, ...args) {
  const [[list], o] = split(args);
  const slides = list.map((v, i) =>
    `<div class="show-slide${i ? "" : " is-active"}"><button class="video-poster" type="button" data-video="${esc(player(v.youtube, v.start))}&autoplay=1" aria-label="Play: ${esc(v.title)}"><img src="/assets/images/${v.image}" alt="" loading="${i ? "lazy" : "eager"}"><span class="video-play"></span></button>${v.title ? `<div class="show-title">${esc(v.title)}</div>` : ""}</div>`);
  const strip = list.map((v, i) =>
    `<button type="button" class="${i ? "" : "is-active"}" aria-label="Show: ${esc(v.title)}"><img src="${thumb(v.image, 300)}" alt="" loading="lazy"><span class="video-play"></span></button>`);
  return block("gallery", o, `<div class="slideshow" data-slideshow><div class="show-stage">${slides.join("")}<button type="button" class="show-prev" aria-label="Previous video"></button><button type="button" class="show-next" aria-label="Next video"></button></div><div class="show-strip"><div class="show-strip-track">${strip.join("")}</div></div></div>`);
}

export function audio(_, ...args) {
  const [[src], o] = split(args);
  return block("audio", o, `<div class="audio-player"><div class="audio-title">${esc(o.title)}</div><audio controls preload="none" src="${esc(src)}"></audio></div>`);
}

export function altmetric(_, ...args) {
  const [[id], o] = split(args);
  const kind = /^10\./.test(id) ? "doi" : /^\d+$/.test(id) ? "pmid" : "arxiv-id";
  return block("code", o, `<div class="altmetric-embed" style="text-align:right" data-badge-type="donut" data-badge-popover="right" data-hide-less-than="${o.min ?? 1}" data-${kind}="${esc(id)}"></div>`);
}

export const search = (_, ...a) =>
  block("search", split(a)[1], `<div class="sqs-search-ui-text-input" data-search><input type="search" class="search-input" placeholder="Search for publications" aria-label="Search publications" autocomplete="off"><div class="search-results" hidden></div></div>`);

export function map(_, ...args) {
  const [, o] = split(args);
  const q = o.lat ? `${o.lat},${o.lng}` : encodeURIComponent(o.address);
  return block("map", { ...o, cls: "sized vsize-12" }, `<iframe class="map-frame" title="Map: ${esc(o.address)}" loading="lazy" src="https://maps.google.com/maps?q=${q}&amp;z=${o.zoom ?? 12}&amp;output=embed"></iframe>`);
}

/** Months with posts: {% months 'news' %} is a drop-down, {% months 'publications' %} a plain list. */
export function months({ collections }, ...args) {
  const [[name = "news"], o] = split(args);
  const folder = name === "news" ? "news" : "blog";
  const label = (key) => new Date(`${key}-15T00:00:00Z`).toLocaleDateString("en-US", { year: "numeric", month: "long", timeZone: "UTC" });
  const items = collections[`${name}Months`].map(({ key, posts }) =>
    `<li class="archive-group"><a href="/${folder}/month/${key}" class="archive-group-name-link">${label(key)}${name === "news" ? ` <span class="archive-group-count">${posts.length}</span>` : ""}</a></li>`);
  const list = `<ul class="archive-group-list">${items.join("")}</ul>`;
  if (name !== "news") return block("archive", o, `<div class="archive-block-wrapper archive-block-setting-layout-list">${list}</div>`);
  return block("archive", o, `<details class="archive-block-wrapper archive-block-setting-layout-dropdown"><summary class="archive-dropdown-toggle-label"><span class="archive-dropdown-toggle-title">Browse by date</span><span class="archive-dropdown-toggle-icon" aria-hidden="true"></span></summary>${list}</details>`);
}

/** A list, grid or carousel of publications, news or events, newest first. */
export function feed({ thumb, shape, collections }, ...args) {
  const [[name], o] = split(args);
  let items = collections[name];
  if (!items) throw new Error(`feed: unknown list "${name}" (use publications, news or events)`);
  if (o.tag === "researchpage") items = items.filter((i) => i.data.research_page);
  else if (o.tag) items = items.filter((i) => (i.data.topics ?? []).map(String).includes(String(o.tag)));
  if (o.category) items = items.filter((i) => (i.data.categories ?? []).includes(o.category));
  if (o.featured) items = items.filter((i) => i.data.featured);
  if (o.limit) items = items.slice(0, o.limit);

  const layout = o.layout ?? "list";
  const above = o.metaPosition === "above-title";
  const width = layout === "list" ? (o.crop === "none" ? 500 : 300) : 640;
  const html = items.map((item) => {
    const d = item.data;
    const url = esc(address(item));
    const date = `<div class="summary-metadata"><time class="summary-metadata-item summary-metadata-item--date" datetime="${item.date.toISOString().slice(0, 10)}">${item.date.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" })}</time></div>`;
    // "enlarge" in the page settings: clicking the picture opens a bigger one instead of the page
    const picLink = d.enlarge
      ? `href="/assets/images/${esc(d.enlarge)}" data-lightbox data-title="${esc(d.title)}" aria-label="Enlarge picture: ${esc(d.title)}"`
      : `href="${url}" tabindex="-1" aria-hidden="true"`;
    const pic = d.thumbnail
      ? `<div class="summary-thumbnail-outer-container"><a class="summary-thumbnail-container" ${picLink}><div class="summary-thumbnail${o.crop === "none" ? "" : " is-square"}"><img src="${thumb(d.thumbnail, width)}" alt="" loading="lazy"${o.photos ? ` style="--shape:${shape(d.thumbnail)}"` : o.crop === "none" ? ` style="aspect-ratio:${shape(d.thumbnail)}"` : ""}></div></a></div>`
      : "";
    const excerpt = o.excerpt !== "hide" && d.summary ? `<div class="summary-excerpt">${/^<p/.test(d.summary) ? d.summary : `<p>${d.summary}</p>`}</div>` : "";
    const more = above ? `<a href="${esc(d.read_more ?? address(item))}" class="summary-read-more-link">Read more &#8594;</a>` : "";
    return `<div class="summary-item${pic ? " summary-item-has-thumbnail" : ""}">${pic}<div class="summary-content">${above ? `<div class="summary-metadata-container summary-metadata-container--above-title">${date}</div>` : ""}<div class="summary-title"><a href="${url}" class="summary-title-link">${esc(d.title)}</a></div>${excerpt}${more}${above ? "" : `<div class="summary-metadata-container summary-metadata-container--below-content">${date}</div>`}</div></div>`;
  });
  const header = layout === "carousel"
    ? `<header class="summary-block-header"><div class="summary-heading">${o.heading ? `<span class="summary-header-text">${esc(o.heading)}</span>` : ""}</div><div class="summary-carousel-pager"><button type="button" class="pager-prev" aria-label="Previous" disabled></button><button type="button" class="pager-next" aria-label="Next"></button></div></header>`
    : "";
  const vars = [`--summary-text-align:${o.align ?? "left"}`, `--thumb:${o.thumb ?? 30}%`, `--columns:${o.columns ?? 3}`, layout === "autogrid" && `--gap:${o.gap ?? 23}px`, `--column-width:${o.width ?? 270}px`, o.excerpt === "hide" && "--summary-content-spacing:2px"];
  return block("summary-v2", { ...o, cls: `summary-block${o.photos ? " is-flush" : ""}` }, `<div class="feed feed-${layout}${o.photos ? ` photos-${o.photos}` : ""}${above ? " feed-dated-top" : ""}${o.excerpt === "hide" ? "" : " summary-block-setting-show-excerpt"} summary-block-wrapper summary-block-setting-text-size-medium summary-block-setting-design-${layout}" style="${vars.filter(Boolean).join(";")}"${layout === "carousel" ? " data-carousel" : ""}>${header}<div class="summary-item-list">${html.join("")}</div></div>`);
}
