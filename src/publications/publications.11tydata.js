// Defaults for every paper. The page address is the file name: tse2026.html -> /tse2026
export default {
  layout: "layouts/page.njk",
  feedName: "publications",
  banner: "publications/fullsizerender-2-copy.webp",
  body_class: "collection-type-page",
  eleventyComputed: {
    permalink: (data) => (data.link ? false : `${data.path ?? `/${data.page.fileSlug}`}.html`),
  },
};
