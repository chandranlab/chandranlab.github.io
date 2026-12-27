// The page address is the file name: research.html -> /research
export default {
  layout: "layouts/page.njk",
  body_class: "collection-type-page",
  eleventyComputed: {
    permalink: (data) => (data.path === "/" ? "/index.html" : `${data.path ?? `/${data.page.fileSlug}`}.html`),
  },
};
