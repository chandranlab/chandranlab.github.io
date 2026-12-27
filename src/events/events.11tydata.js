// Defaults for every event. The page address is the file name: halloween-2026.html -> /halloween-2026
export default {
  layout: "layouts/page.njk",
  feedName: "events",
  body_class: "collection-type-page",
  eleventyComputed: {
    permalink: (data) => (data.link ? false : `${data.path ?? `/${data.page.fileSlug}`}.html`),
  },
};
