# The openNutrition website

Plain hand-written HTML, CSS and a little vanilla JavaScript. No build step, no framework, no
external fonts, no CDN, no tracker. It works opened straight from the file system (`file://`) and
behind nginx.

Every page carries `<meta name="robots" content="noindex">` while openNutrition is a private beta.
Take it out only when the project goes public.

## Pages

| File | What it is |
| --- | --- |
| `index.html` | The product page: hero, logging, targets, how the numbers are calculated, vitamins, supplements, openGym, privacy, comparison, quick start, FAQ teaser |
| `docs.html` | Self-hosting docs with a contents column (sticky on wide screens, a drawer on phones) |
| `faq.html` | 24 questions in five groups, each one a `<details>` with its own `id` to link to |
| `brand.html` | Brand page: logo, versions, clear space, do and don't, colour, type, voice, openGym, downloads |
| `about.html`, `privacy.html` | Short text pages |
| `styles.css` | One stylesheet for every page. Colours are tokens on `:root`; dark is the default, light follows the system |
| `site.js` | Theme button, phone menu, copy buttons on code, the contents column and its scrollspy, reveal on scroll. Every page is complete without it |
| `brand/brand.css`, `brand/brand.js` | Only what the brand page needs (figures, swatches that copy their hex value) |
| `brand/kit/` | The downloadable logo files, copied from `../assets/logo/`, plus `opennutrition-brand-kit.zip` |
| `img/` | Screenshots as WebP, the favicon and touch icon, and openGym's own icon for the two "sister apps" figures |

## Editing

- The top bar and the footer are repeated in every HTML file. Change one, change all six. The only
  difference between pages is which nav link has `aria-current="page"`.
- Links between pages use the file name (`docs.html`), so they also work from `file://`.
- Theme: `styles.css` has the light tokens twice, once for `prefers-color-scheme: light` and once
  for `:root[data-theme="light"]`. Keep the two blocks the same. `?theme=light` or `?theme=dark`
  forces a theme for one view (handy for screenshots) and switches the scroll reveals off.
- Active states are green words only, never a filled block. Callouts (`.note`) are a thin straight
  line on the left, nothing else.
- Copy: plain English, short sentences, no em dashes, no superlatives, and nothing the repository
  does not back up. Numbers on the site (43 nutrients, about 14,800 foods, 600 tests, 6 languages)
  have to be checked against the code and the README when they change.
- Screenshots are real app screens inside a phone outline drawn in CSS (`.device`). Do not mock one
  up. New ones go into `img/` as WebP at 585 px wide.

## The logo files

Do not draw or edit the logo here. The source is `../assets/logo/build.mjs`; it writes every file
into `../assets/logo/` and the three icons in `img/`. After a logo change, copy the files again and
rebuild the zip:

```bash
cp ../assets/logo/opennutrition-mark*.svg ../assets/logo/opennutrition-wordmark* brand/kit/logo/
cp ../assets/logo/opennutrition-icon-* brand/kit/icons/
cd brand/kit && rm -f opennutrition-brand-kit.zip && zip -r -9 opennutrition-brand-kit.zip logo icons colors README.txt
```

(The zip in the repository was built with Python's `zipfile`, because `zip` was not installed on
the build machine. The result is the same, with the files under `opennutrition-brand-kit/`.)

`img/opengym-icon-512.png` is openGym's own icon, copied from the openGym website. Replace it with
a new copy if openGym's icon changes; never redraw it.

## Deploy

Copy this folder to the server's dist folder. That is the whole deploy.

```bash
rsync -a --delete website/ <server>:<dist folder>/
```

Optional nginx clean URLs, so `/docs`, `/faq`, `/brand`, `/about` and `/privacy` work too:

```nginx
location / { try_files $uri $uri.html $uri/ =404; }
```

There is no cache busting on `styles.css` and `site.js`. If a proxy or CDN in front caches them,
add a `?v=N` to the links in all six pages and bump it on every change, as opengym.ch does.
