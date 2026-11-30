# Agent instructions

Instructions for AI coding agents (Claude Code) and for me when working on this repository.

## Scope

- Personal website of Rauan Assetov for the KBTU Software Engineering course, TSIS #01.
- Static files in `src/` only: `index.html`, `privacy.html`, `404.html`, `css/style.css`, `js/app.js`, `content/{kk,ru,en}.json`, `img/avatar.svg`, `.htaccess`.
- Hosting: InfinityFree free plan (Apache, `.htaccess`, no `mail()`), HTTPS only.
- Out of scope: login, backend code, database, analytics, cookies, CDNs, web fonts, frameworks, photos.

## Commands

```sh
npm ci                      # dev tools only (playwright-core), the site has no dependencies
npm start                   # serve src/ on http://127.0.0.1:8080/
npm test                    # browser checks in Chromium and WebKit, writes docs/evidence/check-*.txt
npm run facts               # list [[FACT:...]] placeholders that still need my real data
node tools/render-diagrams.mjs   # needs `npm i --no-save mermaid@11`
sh tools/build-pdf.sh       # builds submission/01_Report.pdf and 03_AI_Evidence.pdf
node tools/build-slides.cjs # builds submission/05_presentation.pptx (needs `npm i --no-save pptxgenjs@4`)
```

## Conventions

- Text lives only in `src/content/*.json`. Same keys in all three files. HTML uses `data-i18n="a.b"` (text), `data-i18n-aria="a.b"` (aria-label) and `data-i18n-alt="a.b"` (alt).
- Arrays are rendered from `data-list="a.b" data-render="name"`. A new kind of list needs a function `name` in `renderers` in `src/js/app.js`.
- Lists are rendered with `createElement` + `textContent`. No `innerHTML` with content, no inline scripts or `on*=` attributes (CSP is `script-src 'self'`).
- Required test hooks must stay: `data-testid="lang-kk|lang-ru|lang-en"`, `data-testid="menu"`, `data-section="intro|education|subjects|activities|projects|plans|contact|privacy"`.
- Colours and spacing are CSS custom properties in `:root`. System fonts only.
- Every `<img>` has `alt`. Every link is relative or `https://`. External links: `target="_blank" rel="noopener noreferrer"`.
- Personal facts are never invented by an agent. Unknown facts are written as `[[FACT:...]]` and filled by me.
- Never commit secrets, FTP or hosting credentials, `.env`, phone numbers, home address, grades or documents.
- Commit messages: short imperative summary of one logical change.
- Saved AI exchanges in `ai/` are verbatim. Local absolute paths are replaced by repo-relative paths.

## Acceptance criteria

A change is done when:

1. `npm test` passes in both browsers (all AC-01..AC-15 checks green).
2. `npm run facts` shows no placeholders before release.
3. No `http://` URLs in `src/` and no requests to other domains.
4. Kazakh, Russian and English texts are complete and were read by me.
5. The rule list in `docs/requirements.csv` still holds; new behaviour gets a requirement ID and a row in `docs/tests.csv`.

- Public repository: no secrets or private data.
- All hosting platforms, URLs and assets use HTTPS.
