# SEO and organic discovery

**Status:** Living · **Owner:** the Pages deployment · **Canonical site:** <https://joseamaya.github.io/edades-del-peru/>

The game is a single-page Vite app deployed as a GitHub Pages project site. Its SEO surface is
deliberately small: one canonical game URL, one static content page, real social links and no
invented URLs.

## Canonical URL

`https://joseamaya.github.io/edades-del-peru/` is the one canonical URL. It appears in:

- `index.html`: `<link rel="canonical">`, `og:url` and the JSON-LD `url`.
- `public/acerca/index.html`: its own canonical (`…/acerca/`) and the game's URL in the JSON-LD.
- `public/sitemap.xml`.
- `public/robots.txt` (`Sitemap:` line).

If the site ever moves to a custom domain, update all four places together. `tests/seo.test.ts` fails
when they disagree.

## Metadata

`index.html` owns the title, description, Open Graph, Twitter Cards, robots meta and the
`VideoGame` JSON-LD. `public/acerca/index.html` repeats the pattern for the content page. Do not add a
second copy of a tag: the test rejects duplicate `name`/`property` keys.

The title and description are the player-facing Spanish copy:

- Title: `Edades del Perú | Videojuego RTS de historia peruana`
- Description: `Explora las civilizaciones del antiguo Perú en Edades del Perú, un videojuego de estrategia en tiempo real inspirado en Caral, Chavín, Moche, Wari y el Imperio inca.`

The meta description is longer than the usual SERP snippet; Google may truncate it, but the first
sentence carries the message.

## Crawlable content

The landing lives in `index.html` as static HTML. `src/main.ts` only cycles the scenes and adds the
button handler, so the H1, the description, the campaigns and the links exist before the game bundle
loads. `tests/home-scene.test.ts` keeps its static campaign list equal to the game's data. The `<noscript>` block points to the content page. `/acerca/` is a self-contained static page
under `public/`, copied verbatim by Vite.

`public/acerca/index.html` is not processed by Vite: use relative paths (`../media/…`,
`../favicon.svg`), never `import.meta.env` or root-absolute `/edades-del-peru/` paths.

## Sitemap and robots

`public/sitemap.xml` lists the game and `/acerca/`. `public/robots.txt` allows everything and points
to the sitemap.

GitHub Pages serves them under the project path, but Google only reads `robots.txt` from the host
root (`https://joseamaya.github.io/robots.txt`), not from a project subpath. The file is still useful
for other crawlers and tools; submit the sitemap directly in Google Search Console and Bing
Webmaster Tools. Changing the host-root robots file would require the separate
`joseamaya.github.io` repository, outside this project.

## Open Graph image

`public/og/edades-del-peru.jpg` is a 1200×630 card generated from a real capture. Regenerate it with:

```bash
yarn seo:og
```

The source is `docs/media/hero.jpg` (a Moche coastal base). If that capture is replaced, rerun the
script and review the crop. The URL in the metadata is absolute because social scrapers do not
resolve relative image paths.

## Official links

Only verified URLs are linked:

| Channel | URL | Where |
| --- | --- | --- |
| Game | <https://joseamaya.github.io/edades-del-peru/> | Canonical, landing, about page |
| GitHub | <https://github.com/joseamaya/edades-del-peru> | Landing, about page |
| TikTok | <https://www.tiktok.com/@edadesdelperu.juego> | Landing, about page |

The TikTok handle comes from the project's diffusion notes
(`video/notas/difusion-tiktok.md`); confirm it is still the official account before a release.

Pending, do not invent: **itch.io** (the store page is not published; `docs/itch-description.md` is
only a draft), **YouTube** and **Instagram** (no official URLs exist in the repository). When itch.io
is published, add the real URL to the landing CTA, the about page and this table.

## Adding a news or article page

A static page is enough: create `public/novedades/<slug>/index.html` with its own canonical, title,
description, Open Graph tags and a link back to the game, then add the URL to `public/sitemap.xml`
and link it from the about page. Only publish a post with real, documented content; do not create
keyword-only pages. The architecture does not need a router or a build step for this.

## Known duplication

The canonical URL and the OG/Twitter block appear in both static pages. The build has no HTML
templating, so this is deliberate: `tests/seo.test.ts` is the drift guard that keeps canonical,
`og:url`, the sitemap and the robots directive in agreement. If a third static page appears, extract a
small generator instead of copying the block again.

The landing CSS is split on purpose: the panel lives in `index.html` so it paints without JavaScript,
while the age/ember animation is injected by `src/main.ts` because its timing derives from
`LANDING_AGE_SECONDS`.

## Validation

- `yarn test tests/seo.test.ts` checks the metadata, canonical consistency, sitemap/robots, OG image
  dimensions, the about page and its internal links.
- `yarn build` runs `scripts/check-dist.mjs`, which requires `favicon.svg`, `robots.txt`,
  `sitemap.xml`, the OG image and `acerca/index.html` in `dist/`.
- After deploying, validate the card with the social platforms' validators and submit the sitemap in
  Search Console. Ranking changes cannot be claimed without Search Console or analytics data.
