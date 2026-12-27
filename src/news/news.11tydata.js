// Defaults for every news post.
export default {
  layout: "layouts/post.njk",
  feedName: "news",
  section: "/news",
  page_title: "news & media",
  banner: "news/word-cloud.webp",
  banner_focus: "0.51,0.58",
  body_class: "collection-type-blog view-item",
  eleventyComputed: {
    permalink: (data) => `${data.path ?? `/news/${data.page.fileSlug}`}.html`,
  },
};
