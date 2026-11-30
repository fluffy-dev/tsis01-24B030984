---
id: 6
date: 2026-11-30
tool: Claude Code CLI 2.1.332 (claude -p, run inside the repository)
model: claude-opus-5-5
stage: review
---
## Prompt summary

Read-only agentic review (only Read/Glob/Grep allowed) of the whole site against the requirements and guide rules, security, WCAG 2.2 AA accessibility and maintainability, with a fixed finding format and confidence levels.

## Exact prompt

````text
Please do a code review of my personal site before release. Read-only: don't change any file, just report.

Review against:
1. Requirements: docs/requirements.csv (FR, NFR, AC) and the submission guide rules (language buttons with data-testid lang-kk/ru/en and menu, <html lang> changes on switch, data-section intro/education/subjects/activities/projects/plans/contact/privacy, utf-8, viewport, meaningful title, alt on images, no horizontal scroll at 375 px, HTTPS only, no broken links, no http:// assets).
2. Security: src/.htaccess (InfinityFree Apache), CSP, how content is inserted into the DOM, the mailto builder, anything that could leak private data. The repo is public.
3. Accessibility (WCAG 2.2 AA): landmarks, headings, focus, keyboard, form errors, language attributes, contrast in src/css/style.css.
4. Maintainability: src/js/app.js structure, content/*.json structure, README.md and AGENTS.md.

Files: src/index.html, src/privacy.html, src/404.html, src/js/app.js, src/css/style.css, src/content/{kk,ru,en}.json, src/.htaccess, README.md, AGENTS.md. Design notes: docs/03_design.md. Tests already passing: tests/check.mjs (don't review the tests in depth).
Note: [[FACT:...]] tokens are my personal data placeholders, I fill them before release. Don't report them as findings.

Output format: a numbered list F-01, F-02, ... Each finding: severity (high/medium/low), category (requirements/security/accessibility/maintainability), file:line, what is wrong, why it matters, concrete suggested fix. Only real problems you can point to in the code; say how confident you are. Then a short list of things that are fine and don't need changes.
````

## Complete response

````markdown
I found 11 issues. One is high severity: the privacy text probably isn't true once the site is on InfinityFree. The rest are medium or low. I read every file you listed; I didn't change anything and didn't run the tests. Placeholders are not reported.

## Findings

**F-01 · high · requirements/security · `src/content/en.json:130,134` (same lines in `ru.json` and `kk.json`)**
- **What's wrong:** The privacy text says "The site sets no cookies", and NFR-04 says the same. But InfinityFree's free plan runs its own anti-bot check in front of every site. On the first visit it serves a JavaScript check page (`aes.js`) that sets a `__test` cookie. Your `.htaccess` can't turn this off.
- **Why it matters:** On the hosted site, the privacy statement and NFR-04 would be false. AC-15 only passes locally, so the tests won't catch it.
- **Fix:** Open the hosted URL in a private window and check DevTools → Application → Cookies. If `__test` is there, reword the statement to "This site sets no cookies of its own; the hosting provider (InfinityFree) sets a technical `__test` cookie to block bots", in all three languages. Then adjust NFR-04 to match.
- **Confidence:** medium-high. This is known InfinityFree behaviour, not something in your code. Check it on the real site.

**F-02 · medium · accessibility (WCAG 1.4.11) · `src/css/style.css:6,264`**
- **What's wrong:** The input and textarea borders use `--border: #2a303b`. That is about 1.44:1 against `--bg` and about 1.3:1 against `--surface`. The field fill (`#161a21`) is only about 1.09:1 against the page.
- **Why it matters:** The edges of the form fields are nearly invisible, and WCAG asks for 3:1 for the shape of a form control. Lighthouse doesn't check this, so your score of 100 doesn't cover it.
- **Fix:** Add `--field-border: #6b7586` (about 3.9:1 on `--bg`) and use it for `.field input, .field textarea`. Keep `--border` for decorative lines.
- **Confidence:** high (I computed the ratios).

**F-03 · medium · accessibility (WCAG 2.4.11 Focus Not Obscured) · `src/js/app.js:160-174`, `src/css/style.css:163`**
- **What's wrong:** On mobile, the open menu makes the sticky header very tall. The menu only closes on a link click or Esc. If a keyboard user tabs past the last nav link, the next focusable element is scrolled to the *closed* header offset (`--header-h` is kept on purpose while the menu is open). So it lands under the open menu, where nobody can see it.
- **Fix:** In `initMenu`, close the menu when focus leaves it, without moving focus:
  `nav.parentElement.addEventListener('focusout', e => { if (isOpen() && !e.currentTarget.contains(e.relatedTarget)) setOpen(false); });`
  Alternatively, make `.nav.open` non-sticky.
- **Confidence:** medium. This follows from the code; I didn't test it at 375 px.

**F-04 · medium · requirements (FR-12) · `src/js/app.js:54-59,154,230-231`**
- **What's wrong:** If the first language file fails to load, `dict` stays `null`, and then:
  - the validation errors are empty, because `showStatus(error, key)` has no fallback, so the user sees only a red border;
  - the form still opens `mailto:undefined` with a body starting `undefined: …`;
  - `#contact-email` never gets an `href`;
  - an older failed request can also show the error after a newer one succeeded, because there is no `id !== request` check in the `catch`.
- **Fix:**
  - In `catch`, check `if (id !== request) return;` before showing the status.
  - In `submit`, check `if (!dict) { showStatus($('#contact-status'), 'ui.loadError', 'Could not load the language file.'); return; }`.
  - Pass English fallback texts to the error `showStatus` calls, or put the English texts in the HTML.
- **Confidence:** high.

**F-05 · low · requirements (FR-05) · `src/js/app.js:244`**
- **What's wrong:** `remember` is `has('lang')`, not "the `lang` parameter is valid". With `?lang=de`, `pickLang` falls back to a browser guess, and that guess is then saved to localStorage and written into the URL. The comment at line 50 says this must not happen.
- **Fix:** Use `const fromUrl = new URLSearchParams(location.search).get('lang'); setLang(pickLang(), LANGS.includes(fromUrl));`
- **Confidence:** high.

**F-06 · low · requirements (FR-12) · `src/js/app.js:7,230-232`**
- **What's wrong:** A message can be up to 2000 characters. Percent-encoded Cyrillic or Kazakh takes about 6 bytes per character, so the `mailto:` URL can reach about 12,000 characters. Some mail apps (Outlook desktop on Windows, some Android mail apps) cut or refuse URLs above about 2000 characters.
- **Fix:** Check the length of the encoded `href`. If it's over about 1800 characters, show a message asking the visitor to shorten the text or write to the address directly. Or lower the message limit (and update the three error texts).
- **Confidence:** medium. It depends on the mail app.

**F-07 · low · accessibility (WCAG 3.3.2) · `src/index.html:96-111`**
- **What's wrong:** All three fields are required, but the labels don't say so and there's no `aria-required`. Users only find out after pressing Send.
- **Fix:** Add `aria-required="true"` to each field. Add a short "All fields are required" line (new key, e.g. `contact.required`) above the form.
- **Confidence:** high.

**F-08 · low · accessibility · `src/index.html:20-22` (same in `privacy.html` and `404.html`)**
- **What's wrong:** The button names are "KK", "RU", "EN", so screen readers spell out letters. The `lang` attribute is good, but the name isn't the language's name.
- **Fix:** Add `aria-label="Қазақша"`, `"Русский"`, `"English"` to the buttons. Keep these static (not translated), so each language is always named in itself.
- **Confidence:** medium. This is a usability improvement, not a strict WCAG failure.

**F-09 · low · security · `src/.htaccess:19-24`**
- **What's wrong:** There's no `Strict-Transport-Security` header. After the first HTTPS visit, a later typed `http://` address still goes over plain HTTP before the redirect.
- **Fix:** Add `Header always set Strict-Transport-Security "max-age=31536000" env=HTTPS`. Start with a short max-age, because InfinityFree's free certificates have had renewal gaps. Optionally add `Permissions-Policy: camera=(), microphone=(), geolocation=()` and remove `data:` from `img-src` (nothing uses it).
- **Confidence:** high that the header is missing; low risk to add.

**F-10 · low · maintainability · `src/js/app.js:43` and `src/js/app.js:113`**
- **What's wrong:**
  - `fetch('/content/…')` starts from the site root, while `index.html` and `privacy.html` use relative paths. If the site is ever served from a subfolder (a preview or another host), every language load fails, and the result is F-04.
  - `externalLink` quietly drops a non-https URL but still renders a dead `<a target="_blank">` with "(opens in a new tab)".
- **Fix:**
  - Build the path from the script's location: capture `const base = new URL('..', document.currentScript.src);` at the top level of the IIFE (it is `null` inside async code), then `fetch(new URL(`content/${l}.json`, base))`.
  - For non-https URLs, render plain text (no `<a>`) and `console.warn` it.
- **Confidence:** high.

**F-11 · low · maintainability · `AGENTS.md:26`, `docs/03_design.md:58-60`**
- **What's wrong:** The docs and the code don't match:
  - AGENTS.md describes `data-i18n` and `data-i18n-aria`, but not `data-i18n-alt`, `data-list` or `data-render`, and doesn't say that adding a list means adding a renderer in `app.js`.
  - The design doc step 4 says the choice is always saved and put in the URL. In fact a language guessed from the browser is not saved (on purpose, `app.js:50`).
  - Step 3 doesn't mention `alt`.
- **Fix:** Add one line to AGENTS.md Conventions: "`data-i18n-alt` for `alt`; arrays use `data-list="key" data-render="name"`, with the renderer in `renderers` in `app.js`". Fix steps 3 and 4 in `03_design.md`.
- **Confidence:** high.

## Fine as is
- **Required hooks:**
  - `data-testid` lang-kk/ru/en and `menu` are on all three pages.
  - All eight `data-section` values are present on the main page.
  - `<html lang>`, the title and the meta description change on switch.
  - utf-8, viewport and meaningful titles are on every page.
- **Inserting content:** text goes in only through `textContent` / `createElement`. I found no `innerHTML`, no inline scripts and no `on*=` attributes, which matches `script-src 'self'`. Setting `--header-h` through the CSSOM is not blocked by `style-src 'self'`.
- **mailto builder:** the subject and body use `encodeURIComponent`, so no extra mail headers can be injected, and the CRLF handling follows RFC 6068.
- **`.htaccess`:** the HTTPS redirect is safe from loops behind a proxy. The CSP is tight, with `frame-ancestors 'none'`, `base-uri` and `form-action` set. nosniff, Referrer-Policy and X-Frame-Options are set, plus `-Indexes` and a custom 404. The 404 page correctly uses root paths.
- **Links:**
  - Every external link has `https`, `target="_blank"`, `rel="noopener noreferrer"` and a hidden "(opens in a new tab)".
  - I found no `http://` URLs. The only `http://` is the SVG namespace in `avatar.svg:1`, which is not a request. A plain grep for criterion 3 in AGENTS.md will flag it, though.
- **Accessibility basics:**
  - Landmarks: one h1 per page and a clean h2/h3 outline.
  - Skip link to `main tabindex=-1`, a visible `:focus-visible` ring, and labelled fields.
  - Errors are linked with `aria-describedby`, `aria-invalid` is set, and focus goes to the first invalid field.
  - `role="status"` messages, `aria-pressed`, and a menu with `aria-expanded`/`aria-controls` and Esc to close.
  - Reduced motion is respected, and the nav is still shown when JavaScript is off.
- **Text contrast** passes easily: muted text is about 8.3:1 on the page and 7.6:1 on cards; accent, error and button text are all above 4.5:1.
- **JSON files:** the three files have the same keys and the translations look complete. Per-page `meta` blocks fit the `data-page` design well.
- **No private data:** I found no secrets or private data in `src/`, README.md or AGENTS.md.
````

## Output used

Findings F-01, F-02, F-03 (changed fix), F-04, F-05, F-07, F-09, F-11. Every decision, with reason and evidence, is in `docs/05_ai_review.md`.

## Problems found

- F-03 claimed that keyboard focus lands under the open mobile menu. My probe did not reproduce that exact symptom (the next link was 9 px below the menu), but the menu did stay open after focus left it, which is the real problem.
- F-08 (replace KK/RU/EN with `aria-label`s) would break WCAG 2.5.3 Label in Name: voice control users say the visible text "KK".
- F-06 and F-10 are real but low value for my case (only modern mail apps tested; the site is always deployed at the root of `htdocs`, which `404.html` already needs).
- F-01 can only be confirmed on the live InfinityFree site. I changed the wording now so the statement stays true in both cases, and I will check the cookie after upload.

## Changes made

Separate commits per finding: 89508e4 (F-02, F-07), 60e63e3 (F-03), 76e81a0 (F-04, F-05), c7eccc8 (F-09), e2fa3c5 (F-01), 2be3de0 (F-11). After all fixes `npm test` passes 54/54 in Chromium and WebKit.

## Verification sources

- Own Playwright probes before and after each code fix: `docs/evidence/review-verification.txt` (T-28..T-30).
- Contrast ratios computed with the WCAG relative luminance formula: #2a303b on #0e1014 = 1.44:1, new #6b7586 = 4.09:1.
- WCAG 2.2: 1.4.11 Non-text Contrast, 2.4.11 Focus Not Obscured, 2.5.3 Label in Name, 3.3.2 Labels or Instructions.
- RFC 6068 (mailto), MDN `Strict-Transport-Security`, InfinityFree forum posts about the `__test` cookie and the `aes.js` browser check.
