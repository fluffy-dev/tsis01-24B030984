# Requirements baseline

Full list with IDs: [`requirements.csv`](requirements.csv) (14 FR, 8 NFR, 8 US, 15 AC).
I wrote the first draft together with Claude ([exchange 01](../ai/exchange-01.md)) and then cut and changed it myself. What I changed is listed at the end of this file.

## Target audience

| Who | What they want from the site |
| --- | --- |
| Course teacher | Check the required blocks, three languages, HTTPS and the evidence quickly |
| Internship recruiters and mentors | See who I am, what I studied and what I built in under a minute, then contact me |
| KBTU classmates | Find my projects and interests and write to me |
| Kazakh, Russian and English speaking visitors | Read the same content in their language |

## User goals

1. Understand who I am from the first screen (US-01).
2. Read the site in Kazakh, Russian or English and keep that choice (US-02, US-03).
3. Use the site on a phone (US-04).
4. Check my education and completed subjects (US-05).
5. Open my projects (US-06).
6. Contact me without seeing data I do not want to publish (US-07, US-08).

## Scope

- One main page `src/index.html` with all eight blocks, a privacy page `src/privacy.html` and a `404.html`.
- Language switching between kk, ru and en on the client. All text lives in `src/content/{kk,ru,en}.json`.
- A contact form that checks its fields and opens a `mailto:` link.
- Deployment to a free InfinityFree subdomain over HTTPS.
- A public GitHub repository with docs, diagrams, tests and AI evidence.

## Constraints

- InfinityFree free plan: Apache with `.htaccess`, PHP exists but `mail()` is disabled, no paid domain or hosting.
- Plain HTML, CSS and JavaScript. No framework and no build step for the site itself.
- Required test hooks from the submission guide: `data-testid="lang-kk|lang-ru|lang-en"`, `data-testid="menu"`, `data-section="..."`, `<html lang>` updated on switch.
- UTF-8, viewport meta, meaningful title, alt text, no horizontal scroll at 375 px, HTTPS only, no `http://` assets.
- Public repository: no secrets, phone number, home address, grades or documents.
- Deadline: 6 December 2026, 23:59 (UTC+5).

## Risks

| ID | Risk | What I do about it |
| --- | --- | --- |
| RISK-01 | InfinityFree shows an anti-bot JavaScript page to scripts, so curl-based checks can fail on the live site | Automated tests run in a real browser (Playwright). I check the live URL in a clean browser and keep screenshots |
| RISK-02 | JSON is not loaded when the page is opened from `file://` or the fetch fails | Always test through a local HTTP server. The page shows a `<noscript>` note and keeps the static English text from the HTML if loading fails |
| RISK-03 | The SSL certificate is issued late | Request SSL on the first day of deployment, force HTTPS in `.htaccess` |
| RISK-04 | `mailto:` does nothing for visitors without a mail app | The address is also shown as text next to the form |
| RISK-05 | Private data leaks through the repo or git history | Privacy checklist in `02_content_privacy.md`, grep for private data before every push |
| RISK-06 | Wrong subject descriptions or weak Kazakh text from AI | I check descriptions against the course syllabus and read every translation myself |
| RISK-07 | Design too close to the reference sites | References are used only for structure ideas. Colours, layout and text are mine |
| RISK-08 | Scope creep (blog, animations, login) | Anything outside the backlog goes to "later" |

## Exclusions

- Login, accounts, database, server-side form handling.
- Photos of me or other people, phone number, home address, grades, certificates, ID documents.
- Cookies, analytics, trackers, third-party fonts and CDNs.
- Blog, comments, CMS.
- Paid domain or hosting.

## Backlog and iterations

### Iteration 1: working three-language site

| ID | Item | Covers | Priority | Status |
| --- | --- | --- | --- | --- |
| B-01 | Repo layout, README, AGENTS.md, local server | NFR-07 | high | done |
| B-02 | Semantic `index.html` with all eight `data-section` blocks | FR-01 | high | done |
| B-03 | `kk/ru/en.json` and the language switcher (`<html lang>`, title, localStorage, `?lang=`) | FR-03..FR-06 | high | done |
| B-04 | Content blocks: intro, education, subjects, activities, projects, plans | FR-07..FR-11 | high | done, personal facts filled in last |
| B-05 | Dark responsive CSS and mobile menu | FR-13, NFR-01 | high | done |
| B-06 | Privacy page and short privacy block on the main page | FR-02, NFR-04 | high | done |
| B-07 | First automated browser checks | AC-01..AC-11 | high | done |

### Iteration 2: quality

| ID | Item | Covers | Priority | Status |
| --- | --- | --- | --- | --- |
| B-08 | Contact form with validation in three languages and `mailto:` | FR-12 | high | done |
| B-09 | `.htaccess`: HTTPS redirect, security headers, 404 page | NFR-05, FR-14 | high | done |
| B-10 | Accessibility pass: skip link, focus, contrast, `aria-pressed` | NFR-02 | high | done |
| B-11 | Link check, third-party request check, key parity test, WebKit run | AC-11, AC-15, NFR-07, NFR-08 | medium | done |
| B-12 | Agentic code review and fixes | all | medium | done |
| B-13 | Deployment to InfinityFree, tests on the live site | NFR-05 | high | done (2026-12-01) |
| B-14 | Manual test with a classmate | NFR-03 | medium | done (2026-12-05) |

Changes after teacher checkpoints are recorded in [`08_checkpoints.md`](08_checkpoints.md).

## What I changed in the AI draft

- Rejected the idea to keep the full English text in the HTML and in `en.json` at the same time. Two copies of the same text drift apart. The HTML keeps short static English labels only, and a `<noscript>` note.
- Dropped the "copy e-mail" button. The address is visible next to the form, so a button adds code without much value.
- Lowered the Lighthouse accessibility target from 95 to 90 and the page weight target to 200 KB, because those are the numbers I can actually measure and hold.
- Merged the AI's separate "standards" and "reliability" NFRs into the link and markup checks of the test script.
- The AI wrote "3rd-year SWE student" into an acceptance criterion. My year and major come from my own data, not from the draft.
