// Press texts that belong to a paper. Reached from "Read more" on the research page.
export default {
  layout: "layouts/post.njk",
  section: "/blog",
  page_title: "research",
  banner: "site/endocytic-trafficking-sketch-09-no-uvrag-arl8b-001.webp",
  body_class: "collection-type-blog view-item",
  eleventyComputed: {
    permalink: (data) => `${data.path}.html`,
  },
};
