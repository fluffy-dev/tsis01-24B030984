# Testing, security and quality

All executed tests are in [`tests.csv`](tests.csv) (T-01..T-39). Every acceptance criterion AC-01..AC-15 has at least one test. The traceability table AC → story → requirement → test → result is generated from the two CSV files into the report.

## Automated checks

| Tool | What it checks | Result (2026-11-30) | Evidence |
| --- | --- | --- | --- |
| `npm test` (`tests/check.mjs`, Playwright 1.63.0, headless) | AC-01..AC-15, guide rules on all three pages, 375 px overflow, links and files, third-party requests, `http://` scan, JSON key parity, form validation and `mailto:`, page weight, anchor offset | 54/54 PASS in Chromium 153 and 54/54 PASS in WebKit 26.6, 19 s | `docs/evidence/check-chromium.txt`, `docs/evidence/check-webkit.txt` |
| Lighthouse 12.8.2, mobile | accessibility, performance, best practices, SEO | 100 / 90 / 100 / 100 | `docs/evidence/lighthouse-local.txt` |
| Playwright probe (one-off) | language file answered with HTTP 500 | text kept, status message, no JS error, retry works | `docs/evidence/error-handling-probe.txt` |
| Playwright probe (one-off) | anchor jump under sticky header, header at 320 px | 2 defects found, fixed, re-tested | `ai/exchange-04.md` |
| `npm run facts` | personal data placeholders left | 0 | console |
| `BASE_URL=https://rauan-assetov-kbtu.xo.je/ npm test` (2026-12-01) | the whole suite against the hosted site | 54/54 PASS in Chromium and WebKit | `docs/evidence/check-live-chromium.txt`, `docs/evidence/check-live-webkit.txt` |
| `npm run live` (`tests/live.mjs`, 2026-12-01) | redirect, certificate, headers, UTF-8, cookies vs privacy text, 404 on the hosted site | 15/15 PASS | `docs/evidence/live-checks.txt` |

The suite was written with Claude (exchange 03), then refactored (exchange 05). I ran it myself after each change.

## Manual user testing

Status: **done on 2026-12-05.** The test was run with a classmate on their own phone and laptop against the hosted version, not my local server. I do not guide them; I only give the tasks and write down what happens.

Tasks for the tester:

1. Open the site and tell me who the owner is and what he studies (AC-01).
2. Switch the site to Kazakh, then Russian. Open the privacy page. Is the language kept? (AC-02, AC-04)
3. On the phone, find the Projects block through the menu and open one project (AC-07, AC-10).
4. Find which subjects I completed (AC-09).
5. Try to send me a message with an empty form, then with a filled form (AC-12, AC-13).
6. Say anything that was confusing, slow or looked broken.

| Date | Tester (first name only, with permission) | Device / browser | Task | Observation | Defect? | Fix |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-12-05 | a classmate from my group | own phone, hosted site (model and browser not written down) | tasks 1–6 | did all six tasks without help; language switch, menu, projects and the form errors worked; nothing confusing reported | no | — |

## Defects and corrections

| ID | Found by | Defect | Fix | Re-test |
| --- | --- | --- | --- | --- |
| D-01 | my review of the first AI output (exchange 02) | language guessed from the browser was saved forever in `localStorage` and the URL | save only an explicit choice (`setLang(l, remember)`) | X-FR-05 check "browser language ru-RU opens Russian and is not saved": PASS |
| D-02 | my review of the first AI output | footer GitHub link pointed to my profile, not to the source of the site | link to the repository | AC-10 / AC-11 checks: PASS |
| D-03 | AI side finding in exchange 03 | `mailto:` body used LF instead of CRLF (RFC 6068) | normalise line breaks to CRLF | T-14: PASS |
| D-04 | my Playwright probe | headings hidden under the sticky header after an anchor jump (RU, desktop) | `scroll-padding-top` from the measured header height | T-19, T-26: PASS |
| D-05 | my Playwright probe | header wrapped at 320 px, menu button on a second row | `.brand { flex: 1 1 0 }`, smaller gap, 44 px buttons | T-19: PASS |
| D-06 | test bug in the first AI test run | AC-13 check expected `\r\n` from a textarea | test fixed | T-14: PASS |

Defects from the agentic review are in [`05_ai_review.md`](05_ai_review.md).

## HTTPS, input validation, secrets, authentication, failure handling, backup

- **HTTPS:** `.htaccess` redirects every `http://` request to `https://` (301). On the hosted site `http://` ends on `https://` with a valid certificate (`docs/evidence/live-checks.txt`). All links in `src/` are relative or `https://`; the test suite fails on any other `http://` string (the SVG namespace is the only allowed one).
- **Security headers:** CSP `default-src 'self'; script-src 'self'; ...; frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, directory listing off. All five headers are present on the hosted site (`docs/evidence/live-checks.txt`).
- **Input validation:** the only input is the contact form. Length limits per field, errors in the current language, `aria-invalid` + `aria-describedby`. Values are only passed to `encodeURIComponent` for the `mailto:` URL, never inserted into the page. All content goes into the DOM with `textContent`.
- **Secrets:** the site has none. No API keys, no form service, no login. Hosting and FTP credentials stay in my password manager; `.gitignore` blocks `.env` and FTP config files. Before each push I search the history: `git log -p | grep -iE "password|token|ftp"`.
- **Authentication:** not used (`has_auth: false`). Nothing private is on the site, so there is nothing to protect behind a login.
- **Failure handling:** if a language file cannot be loaded, the current text stays and a status message is shown (T-23). Without JavaScript a `<noscript>` note explains why the text is in English only. Unknown URLs get the custom 404 page with the language buttons.
- **Backup:** the GitHub repository holds every file of the site and the docs; the hosted copy can be restored from `src/` in a few minutes. The `v1.0` tag marks the release.

## Tests still to run

| Test | When |
| --- | --- |
| Manual user test with a classmate (table above) | done 2026-12-05 |
| Check on a real phone (not only the 375 px emulation) | done 2026-12-05, with the classmate test |
