# The Chandran Lab website

Every page of www.chandranlab.org is a file in this folder. Change a file on the `main` branch and GitHub rebuilds and publishes the site in a few minutes.

You can edit in the browser: open a file on GitHub, click the pencil, edit, then **Commit changes**. The **Actions** tab shows a green tick when the change is live, or a red cross with the reason if something is wrong (the old version stays up).

## Common changes

| To change | Edit |
| --- | --- |
| The dark bar at the top, menu, footer, email | `src/_data/site.yml` |
| Lab members | `src/_data/people.yml` |
| A page (home, research, team, positions...) | `src/pages/` |
| A paper | `src/publications/` |
| A news post | `src/news/` |
| An event, with or without photos | `src/events/` |
| Photo albums without an event | `src/photos/` |
| The list of albums on the team page | `src/_data/photo_albums.yml` |
| Videos in the news page carousel | `src/_data/news_videos.yml` |

Photos go in `src/assets/images/`, PDFs in `src/files/` (`src/files/paper.pdf` is served at `/s/paper.pdf`). Resize photos to about 2000 pixels wide before uploading; small versions are made automatically.

### Add a paper

Put its picture in `src/assets/images/publications/`, then make `src/publications/smith2027.md`. The file name becomes the address: `/smith2027`.

```md
---
title: The full title of the paper
date: 2027-01-15
summary: Smith et al, <em>Nature</em> 2027
topics: ['2027']
research_page: true
thumbnail: publications/smith2027.webp
page_title: Smith | Nature | 2027
---
## The full title of the paper

### Smith A, Jones B, Chandran K

[doi: 10.1000/example](https://doi.org/10.1000/example) | [PDF](/s/smith2027.pdf)

### ABSTRACT

The abstract goes here.
```

It then appears by itself in the publications list, the research page (`research_page: true`) and the search. To send people straight to another page or site, leave the text out and add `link: https://...`.

For a new year, copy a year's section in `src/pages/publications.html` and change the year in the heading and in `tag='2026'`.

### Add a news post

Make `src/news/2027-01-20-short-name.md`. Add `featured: true` to show it under "Featured news", where the newest three appear.

```md
---
title: Headline
date: 2027-01-20
featured: true
thumbnail: news/photo.webp
---
Text of the post. **Bold**, *italics* and [links](https://example.org) work.

{% image 'news/photo.webp', caption='Who is in the photo' %}
```

### Add an event or album

Make `src/events/halloween-2027.md`. It shows up in the home page carousel and on the events page.

```md
---
title: Chandran Lab celebrates Halloween!
date: 2027-10-29
thumbnail: events/halloween-2027-1.webp
page_title: Halloween 2027
banner: events/halloween-2027-1.webp
galleries:
  photos:
    - image: events/halloween-2027-1.webp
    - image: events/halloween-2027-2.webp
---
{% gallery galleries.photos, columns=3, lightbox=true %}
```

For an event without its own page, leave out everything after `thumbnail` and add `link: /some-page`.
To make the picture open larger instead of following the link, add `enlarge: events/big-picture.webp`. The title still follows the link.

### Add or remove a lab member

Copy a block in `src/_data/people.yml`, or delete one. The page follows the order of the list.

## Building blocks

These work in any page. Look at existing pages for more examples.

| Write | Get |
| --- | --- |
| `{% image 'folder/photo.webp', caption='Text' %}` | A photo |
| `{% image 'folder/photo.webp', float='left', cols=4 %}` | A photo with text beside it, 4 of 12 columns wide |
| `{% gallery galleries.photos, columns=3, lightbox=true %}` | A photo grid |
| `{% youtube 'VIDEO_ID' %}` | A video |
| `{% feed 'publications', tag='2026', thumb=13, photos='small' %}` | A list of papers |
| `{% altmetric '10.1000/example' %}` | The Altmetric badge |
| `{% line %}` and `{% spacer %}` | A line, empty space |

In a page that uses these blocks around text, wrap the text in `{% text %}` ... `{% endtext %}`.

## Settings worth knowing

**Fonts.** The original font, Proxima Nova, came with Squarespace and can't be copied. The site uses Metropolis, a free look-alike. With an Adobe Fonts account, make a web project containing Proxima Nova and Adobe Garamond Pro, allow the site's domain, and put its ID in `adobe_fonts_id` in `src/_data/site.yml`.

**Forms.** GitHub can't receive form messages, so the contact form uses [Formspree](https://formspree.io). Its address goes in `form_address` in `src/_data/site.yml`. While that is empty, the form opens the visitor's own email program. The old plasmid form (`/resources`) is not linked from anywhere and is hidden from search engines, pending a new process.

**Hiding a page from search engines.** Add `noindex: true` at the top of the page. This also leaves it out of the sitemap.

**Size.** GitHub Pages allows 1 GB, and the site is about 0.6 GB. Put new recordings on YouTube or a podcast host rather than here, and link to them.

**Titles in search results.** Papers and news posts use their own `title`. To show a different title in the browser tab and in search results, add `tab_title: ...` to the page. For the text under the link, papers use their abstract and news posts their first paragraph; to write your own, add `search_description: ...` (up to about 155 characters). Neither one shows on the page. The sitemap (`/sitemap.xml`) and `/robots.txt` are made automatically.

## Working on your own computer

Needs [Node.js](https://nodejs.org) 22 or newer.

```sh
npm install      # once
npm start        # preview at http://localhost:8080, updates as you edit
npm run build    # make the finished site in _site/
npm run check    # look for broken links in the finished site
```

Links that were already broken on the old site are listed in `scripts/known-broken-links.txt`.

## Publishing for the first time

1. In the GitHub repository, open **Settings > Pages** and set **Source** to **GitHub Actions**.
2. Run **Actions > Publish website > Run workflow**, or push a change.
3. To use www.chandranlab.org, enter it as the custom domain in **Settings > Pages**, then point the domain's `www` record (CNAME) at `YOUR-ACCOUNT.github.io`. Do this last: it takes the Squarespace site off that address.
