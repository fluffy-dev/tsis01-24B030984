# TSIS #01 personal website

## Student

Rauan Assetov · 24B030984 · KBTU · Software Engineering course, TSIS #01

## Links

- Website: https://rauan-assetov-kbtu.xo.je/ (InfinityFree, HTTPS)
- Repository: https://github.com/fluffy-dev/tsis01-24B030984
- Release: tag `v1.0`
- AI tool: Claude Code CLI (model claude-opus-5-5), exchanges in [`ai/`](ai/)

## Scope

A static personal site in Kazakh, Russian and English: introduction, education (KBTU and previous school), completed subjects, activities, projects, plans, contact form and privacy statement. No login, no backend, no cookies, no third-party requests. Requirements: [`docs/01_requirements.md`](docs/01_requirements.md) and [`docs/requirements.csv`](docs/requirements.csv).

## How to run

Node.js 22+ (tested with 24.22.2). The site itself has no dependencies; `npm ci` installs only `playwright-core` for the tests.

```sh
npm ci
npm start            # http://127.0.0.1:8080/
npm test             # browser checks in Chromium and WebKit (AC-01..AC-15 and extra checks)
npm run facts        # lists personal-fact placeholders that are still empty
BASE_URL=https://rauan-assetov-kbtu.xo.je/ npm test   # same checks against the hosted site
npm run live -- https://rauan-assetov-kbtu.xo.je/      # hosting checks (redirect, certificate, headers, cookies)
sh tools/build-pdf.sh                # rebuild submission/01_Report.pdf and 03_AI_Evidence.pdf
node tools/screens.mjs               # screenshots kk/ru/en, desktop and 375 px -> docs/evidence/screens/
npm i --no-save pptxgenjs@4 && node tools/build-slides.cjs   # submission/05_presentation.pptx
```

Opening `src/index.html` straight from disk does not work: the text is fetched from `content/*.json`, which browsers block on `file://`.

Deploy: upload the contents of `src/` (including `.htaccess`) to `htdocs/` on InfinityFree. Steps in [`docs/06_deployment.md`](docs/06_deployment.md).

## Repository map

| Path | What |
| --- | --- |
| `src/` | the website exactly as uploaded to `htdocs` |
| `src/content/{kk,ru,en}.json` | all text of the site |
| `src/js/app.js` | language switching, list rendering, menu, contact form |
| `tests/check.mjs` | automated browser checks (`npm test`) |
| `tests/serve.mjs` | local static server |
| `tests/facts.mjs` | placeholder check |
| `tools/` | diagram rendering, screenshots, PDF build |
| `docs/01..08_*.md` | report sources (T1-T8) |
| `docs/requirements.csv`, `docs/tests.csv` | requirements and test log |
| `docs/diagrams/` | Mermaid sources, rendered diagrams, wireframes |
| `docs/evidence/` | initial prompt, first AI output, test output, screenshots |
| `ai/` | saved AI exchanges, verbatim |
| `submission/` | the five files for the submission form |

> This repository is public. Never commit passwords, tokens, test logins or private data.
> Every hosting platform and public URL used in this project must work over HTTPS.
