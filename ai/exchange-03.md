---
id: 3
date: 2026-11-30
tool: Claude Code CLI 2.1.332 (claude -p, run inside the repository)
model: claude-opus-5-5
stage: testing
---
## Prompt summary

Asked Claude to write the automated browser test suite: one named check per acceptance criterion AC-01..AC-15 plus the guide's automated rules, run in Chromium and WebKit, with fixed headless launch options and an optional BASE_URL for the live site.

## Exact prompt

````text
Next step: automated tests for my site. Write tests/check.mjs (run by `npm test`).

Context:
- Site: src/ (index.html, privacy.html, 404.html, js/app.js, content/{kk,ru,en}.json). Read app.js and index.html first.
- Acceptance criteria: docs/requirements.csv, rows AC-01..AC-15. Each AC must become at least one named check, and the name must start with the AC id (e.g. "AC-02 kk switch ..."). Extra checks without an AC are fine, prefix them with "X-".
- tests/serve.mjs already exports serve(port) -> Promise<http.Server> serving src/ (unknown paths return 404.html with status 404). Use it with port 0.
- playwright-core 1.63.0 is pinned in package.json. Use the cached Playwright browsers (no channel option). Run the whole suite in chromium AND webkit (NFR-08).
- IMPORTANT: every launch must be headless and use exactly these args (macOS pops up dialogs otherwise):
  headless: true, args: ['--no-first-run','--no-default-browser-check','--use-mock-keychain','--password-store=basic','--disable-features=Translate'] (webkit: headless: true, no args).
  Use reducedMotion: 'reduce' in contexts so the fade-in animation does not affect checks.
- Optional env BASE_URL: if set, test that URL instead of the local server (I'll use it later against the InfinityFree site).
- No other dependencies. Plain Node 24 ESM, small helper functions, no test framework.

What to check (besides the ACs):
- guide rules on index, privacy and 404: lang-kk/ru/en buttons, html lang changes, meta charset utf-8, viewport meta, non-empty title, every img has alt, all 8 data-section blocks on index, menu button data-testid="menu" visible at 375px
- no horizontal scroll at 375px in all three languages (scrollWidth <= innerWidth)
- every internal link/script/style/img/json returns 200 (collect from DOM + network), no request to another origin, no "http://" in src/ files except the SVG xmlns namespace
- the three JSON files have exactly the same keys (NFR-07), and every [data-i18n] key in the HTML exists in the JSON
- contact form: empty submit shows 3 errors in the current language (compare with contact.errors.* from the json) and does not navigate; valid input produces a mailto: href with encoded subject/body. Intercept the navigation instead of opening a mail app (e.g. override location assignment is impossible, so listen for the 'framenavigated'/request or stub via page.route / check what app.js does; choose something reliable and explain it).
- page weight of index (all responses) < 200 KB (NFR-06)

Output: print one line per check `PASS|FAIL <browser> <name> [details]`, a summary, exit code 1 on any failure, and write the same text to docs/evidence/check-<browser>.txt. Personal fact placeholders [[FACT:...]] are expected right now and must not fail the tests.

You may run `node tests/check.mjs` to try it. Don't change files in src/ — if you think the site is wrong, report it, I'll fix it myself. At the end tell me which checks failed and why.
````

## Complete response

````markdown
I've written `tests/check.mjs`, and `npm test` passes: 53 of 53 checks in Chromium 153 and 53 of 53 in WebKit 26.6, with exit code 0. A full run takes about 1 min 40 s. Nothing in `src/` was changed and nothing is committed yet. The new files are `tests/check.mjs`, `docs/evidence/check-chromium.txt` and `docs/evidence/check-webkit.txt`.

**What failed:** no check fails against your site. On the first run, AC-13 ("valid form in en") failed in both browsers, but the mistake was in my test: I expected line breaks in the message to come through as `\r\n`. A textarea gives them as `\n`, and app.js passes the text on unchanged. The check now ignores that difference.

There is one related detail you might want to fix. The mailto standard (RFC 6068) says line breaks in the body should be `%0D%0A`, but line breaks inside the message come out as `%0A`. Mail apps handle this fine, and AC-13 doesn't require it. If you want it to follow the standard, use `value('message').replace(/\r?\n/g, '\r\n')` in `app.js`.

**How the mailto link is caught:** `location` can't be replaced, and a `mailto:` navigation isn't a network request, so `page.route` and `framenavigated` never see it. Instead, a small script injected into each page listens to the browser's Navigation API `navigate` event. It records the destination URL and cancels anything that isn't http(s), so no mail app opens. I tried this in both browsers before relying on it. If a browser doesn't have the Navigation API, the form checks fail with that message rather than passing silently.

**What the checks cover:**
- **AC-01 to AC-15:** each has at least one check named with its ID. The form checks (AC-12) run in all three languages, plus one with only a too-short name. AC-13 runs in English with special characters (`& ? % + #`, a line break) and in Russian with Cyrillic and Kazakh letters.
- **Extra `X-` checks:**
  - the guide rules on all three pages
  - no horizontal scroll at 375 px on privacy and 404
  - JS errors
  - language picked from the browser setting and not saved
  - 404 status at a deep path
  - page weight: 42.8 KB
  - same keys in the three JSON files
  - every `data-i18n`, `data-list` and app.js key exists in the JSON
  - no `http://` in `src/`
  - no third-party request during the whole run

**Things to know:**
- **Placeholders:** the 25 `[[FACT:…]]` placeholders only produce a "note" line, never a failure.
- **AC-08 is a weak check for now:** while the content is still placeholders, it can only confirm that there are two entries (university and school), that the first names KBTU/ҚБТУ/КБТУ, that the texts match the JSON, and that no grade or document words or links appear.
- **Options:** `node tests/check.mjs webkit` runs a single browser. `BASE_URL=https://… npm test` tests the live site; the JSON and HTML key checks then read the deployed files, but the `http://` scan still reads your local `src/`.
- **Evidence files:** each starts with a header line showing the browser version, the URL tested and the time. The local server's random port appears in the URL, so the files change on every run.
- **`docs/tests.csv`:** I didn't fill it in; it still has only its header row.
````

## Output used

- `tests/check.mjs` (754 lines) as written by Claude, committed unchanged first. `npm test` runs 53 checks in Chromium 153 and 53 in WebKit 26.6.
- The Navigation API trick to catch the `mailto:` navigation without opening a mail app.
- Evidence files `docs/evidence/check-chromium.txt` and `docs/evidence/check-webkit.txt`.

## Problems found

- I ran `npm test` myself: 53/53 PASS in both browsers, 1 min 40 s in total. That is slow for a static site; most of the time goes to opening a new page for every small check.
- The file is long (754 lines) with repeated setup code. Refactoring is a separate step (exchange 05).
- AC-08 can only be checked weakly while my education data are placeholders. After the facts are filled it needs a re-run.
- The AI's own first run had a failing AC-13 check. The cause was in the test (it expected `\r\n` line breaks), not in the site.
- Side finding from the AI: line breaks in the mailto body are sent as `%0A`, RFC 6068 wants `%0D%0A`. Mail apps accept both, but it is a cheap fix.
- The checks only look at 375 px. My own probe at 320 px and an anchor-click probe on desktop found two layout problems the suite does not cover (see exchange 04).

## Changes made

- Applied the RFC 6068 suggestion in `src/js/app.js` (line breaks normalised to CRLF before encoding).
- Filled `docs/tests.csv` with the checks I actually ran, mapped to AC-01..AC-15.
- Kept `BASE_URL` support for the run against the hosted site after deployment.

## Verification sources

- My own run of `npm test` (output in `docs/evidence/check-chromium.txt`, `docs/evidence/check-webkit.txt`).
- RFC 6068, section 2 (line breaks in `body` must be `%0D%0A`).
- MDN: Navigation API `navigate` event and `NavigateEvent.intercept` / `preventDefault`.
- Playwright docs: `browserType.launch` options, `reducedMotion`.
