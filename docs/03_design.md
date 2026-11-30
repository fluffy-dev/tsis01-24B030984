# Design

## Sitemap and wireframes

Sources are in [`docs/diagrams/`](diagrams/). Mermaid files are rendered with `node tools/render-diagrams.mjs` into `docs/diagrams/rendered/`.

- Sitemap: [`sitemap.mmd`](diagrams/sitemap.mmd)
- Desktop wireframe: [`wireframe-desktop.svg`](diagrams/wireframe-desktop.svg)
- Mobile wireframe (375 px): [`wireframe-mobile.svg`](diagrams/wireframe-mobile.svg)

![Sitemap](diagrams/rendered/sitemap.png)

![Desktop wireframe](diagrams/wireframe-desktop.svg)

![Mobile wireframe](diagrams/wireframe-mobile.svg)

## UML diagrams

- Sequence diagram, page load and language switch: [`sequence-language.mmd`](diagrams/sequence-language.mmd)
- Component diagram: [`components.mmd`](diagrams/components.mmd)

![Sequence: language switch](diagrams/rendered/sequence-language.png)

![Components](diagrams/rendered/components.png)

## Architecture and page structure

A static site, served as plain files by Apache on InfinityFree. No server code and no build step.

```
src/
  index.html        main page, eight <section data-section="..."> blocks
  privacy.html      full privacy statement
  404.html          not found page (ErrorDocument in .htaccess)
  .htaccess         HTTPS redirect, security headers, 404, no directory listing
  css/style.css     all styles, colours and spacing as custom properties
  js/app.js         language switching, rendering of lists, menu, contact form
  content/kk.json   all Kazakh text
  content/ru.json   all Russian text
  content/en.json   all English text
  img/avatar.svg    initials avatar
```

The HTML holds structure only. Elements that show text carry `data-i18n="key.path"`. Lists (subjects, activities, projects, education timeline) are arrays in the JSON and are rendered by `app.js` with `document.createElement` and `textContent`.

Page structure: skip link, `<header>` (name, navigation, language buttons, menu button), `<main>` with the blocks in order intro, education, subjects, activities, projects, plans, contact, privacy, then `<footer>`.

## Navigation

- Desktop: a single row of anchor links in the header. The header is sticky, so every block is one click away.
- Mobile (below 760 px): links collapse behind a menu button (`data-testid="menu"`, `aria-expanded`, `aria-controls`). The language buttons stay visible outside the menu, so switching language never needs two taps.
- The menu closes after a link is chosen or on Esc.
- `privacy.html` and `404.html` have the same header with a link back to the main page.

## Language switching

1. On load `app.js` picks the language: `?lang=` in the URL, then `localStorage["lang"]`, then `navigator.languages` (first of kk/ru/en), then `en`.
2. It fetches `content/<lang>.json` (only the active language) and keeps loaded files in memory.
3. It sets `<html lang>`, `document.title`, the meta description, the text of every `[data-i18n]` element, `aria-label`s from `data-i18n-aria`, `alt` texts from `data-i18n-alt`, renders the lists (`data-list` + `data-render`) and sets `aria-pressed` on the active button.
4. Only an explicit choice (a button click or a valid `?lang=`) is saved to `localStorage` and written to the URL with `history.replaceState`. A language guessed from the browser is used but not saved.
5. If the fetch fails, the current text stays and a short status message is shown.

Every page uses the same script, so the choice made on the main page is used on the privacy page too.

## Storage

- Only `localStorage["lang"]` (two letters). No cookies, no server storage, no database.
- The contact form keeps nothing. It builds a `mailto:` URL and hands it to the visitor's mail app.

## Design decisions and trade-offs

### D-01: Client-side switching with JSON files instead of three copies of every page

| Option | For | Against |
| --- | --- | --- |
| Three static copies (`/kk/`, `/ru/`, `/en/`) | Works without JavaScript, good for search engines | Every layout change must be made three times; structure can drift between languages |
| PHP includes on InfinityFree | One template, server picks the language | Cannot run the site locally without PHP; slower on the free plan; harder to test |
| **One HTML page + JSON per language (chosen)** | One structure for all languages, text separate from markup, `npm test` can compare keys, easy to review translations side by side | Needs JavaScript; for a moment before the JSON loads the page shows the static English labels |

Mitigation for the trade-off: a `<noscript>` note, short static English text in the HTML, and the JSON is small (under 15 KB).

### D-02: `mailto:` form instead of a server-side form or a form service

| Option | For | Against |
| --- | --- | --- |
| PHP `mail()` | Message goes straight to my inbox | Disabled on the InfinityFree free plan |
| Third-party form service (Formspree and similar) | Real delivery | Sends visitor data to a third party, needs an account and a key, breaks NFR-04 |
| **Validated form that opens `mailto:` (chosen)** | No data stored or sent by my site, no secrets, nothing to maintain | Does nothing for visitors without a mail app; I cannot see if a message was sent |

Mitigation: the public address is also shown as text, and the limitation is written in `submission.json` and `04_Demo.txt`.

### D-03: No framework, no web fonts

Plain CSS with custom properties and system font stacks (`ui-monospace`, `system-ui`). Trade-off: less ready-made styling than Bootstrap or Tailwind, but no third-party requests, a page under 200 KB, and nothing to license or update.

## Reused components

No third-party code, fonts, icons or images are shipped on the site. Tools used only for development (tests, diagrams, slides) are listed with their licenses in [`LICENSES.md`](../LICENSES.md).
