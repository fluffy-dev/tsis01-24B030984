---
id: 1
date: 2026-11-30
tool: Claude Code CLI 2.1.332 (claude -p, run inside the repository)
model: claude-opus-5-5
stage: planning
---
## Prompt summary

Asked for a requirements baseline before any code: audience, scope, FR/NFR with IDs, user stories with Given/When/Then, risks and a two-iteration backlog. Gave the assignment constraints, the hosting limits and my own technical plan as context.

## Exact prompt

````text
I'm a 3rd-year KBTU student doing TSIS #01 for the Software Engineering course. The task: build and publish my own personal website through a documented vibe-coding workflow (requirements -> design -> code -> tests -> launch). Before any code I need a requirements baseline. Help me plan it.

Context and hard constraints (from the assignment + submission guide):
- Static personal site, hosted on InfinityFree free plan (Apache, PHP available but no mail(), free subdomain, SSL from the control panel). No paid hosting or domain.
- Three languages are mandatory: Kazakh, Russian, English. Visitor must switch language from every main page. <html lang> must change to kk/ru/en. Buttons need data-testid="lang-kk|lang-ru|lang-en"; mobile menu button data-testid="menu".
- Content blocks marked with data-section = intro, education, subjects, activities, projects, plans, contact, privacy.
- Required content: short intro, education (KBTU, major, previous high school), completed subjects with accurate descriptions, hobbies/achievements/extracurricular, projects with safe links, future plans, contact + short privacy statement.
- utf-8, viewport meta, meaningful title, alt text on every image, no horizontal scroll at 375px, everything over HTTPS, no broken links, no http:// assets.
- Public GitHub repo, so no secrets, no phone, home address, grades or documents. Login is optional and I don't plan one.
- Grading wants: >= 8 functional requirements, >= 6 non-functional (responsiveness, usability, accessibility, privacy, security, performance, maintainability), >= 6 user stories with Given/When/Then acceptance criteria, stable IDs FR-01 / NFR-01 / US-01 / AC-01, a small prioritized backlog with at least 2 iterations.

My own plan: one-page site plus a separate privacy page, plain HTML/CSS/JS, no framework, content kept in JSON files per language so text is separate from markup. Dark, minimal look, kind of like karpathy.ai. Contact through a small form that opens the visitor's mail client (mailto), because there is no mail on free hosting. No photos of me.

Please give me:
1. target audience and their goals (short)
2. scope, constraints, exclusions
3. a draft list of FR and NFR with IDs and priority (high/medium/low)
4. 6-8 user stories with Given/When/Then AC
5. risks with mitigation
6. a backlog split into iteration 1 (MVP) and iteration 2
Keep it compact, plain text or markdown tables. Don't write any code yet. Don't create files, just answer.
````

## Complete response

````markdown
# TSIS #01: Requirements baseline (draft v0.1)

## 1. Target audience and goals

| Audience | Goal on the site |
|---|---|
| Course instructor / grader | Check required sections, three languages, test hooks and HTTPS fast |
| Recruiters / internship mentors | See who you are, your skills and projects in under a minute, and contact you |
| KBTU classmates / teammates | Find your projects and interests and get in touch |
| Kazakh-, Russian- and English-speaking visitors | Read everything in their own language |

## 2. Scope, constraints, exclusions

**In scope**
- One main page (`index.html`) with all sections, plus a separate `privacy.html`.
- Language switching between kk, ru and en. Text lives in `content/{kk,ru,en}.json`.
- A contact form that builds a `mailto:` link, and a 404 page.
- Deployment to an InfinityFree subdomain with SSL. Public GitHub repo with docs and tests.

**Constraints**
- Plain HTML, CSS and JS with no framework and no build step required.
- Free InfinityFree plan: no `mail()`, no paid domain, Apache with `.htaccess` available.
- HTTPS only, with no `http://` assets. UTF-8, viewport meta, a meaningful title, alt text on every image.
- The required `data-section` and `data-testid` hooks.
- Public repo, so no secrets or personal documents.

**Exclusions**
- Login or accounts, a backend, a database, server-side form handling.
- Photos of you, phone number, home address, grades, documents.
- Analytics, cookies, third-party trackers, CMS, blog, comments.
- Paid domain or hosting.

**Recommendations that affect the requirements**
- **Keep the privacy statement in two places.** Put a short version on the main page with `data-section="privacy"` and the full text on `privacy.html`. Graders may look for all eight `data-section` values on the main page.
- **Put the English text directly in the HTML too.** If the page only fills in from JSON, it shows up empty when JS fails, for crawlers, and when you open it from `file://`.
- **Use the dark, minimal look as inspiration only.** Don't copy karpathy.ai's layout one to one.

## 3. Requirements

### Functional

| ID | Requirement | Priority |
|---|---|---|
| FR-01 | The main page has sections marked `data-section` = intro, education, subjects, activities, projects, plans, contact, privacy, reachable from the navigation by anchor links | High |
| FR-02 | A separate privacy page has the full privacy statement and a link back to the main page | High |
| FR-03 | Every page (main, privacy, 404) has language buttons `data-testid="lang-kk"`, `"lang-ru"` and `"lang-en"` | High |
| FR-04 | Choosing a language updates all visible text, `<html lang>`, `<title>` and the meta description without reloading the page | High |
| FR-05 | The chosen language stays the same across pages and reloads. The starting language is picked in this order: `?lang=` in the URL, then the saved choice in localStorage, then the browser language, then en | High |
| FR-06 | Text is loaded from one JSON file per language, all with the same keys. English is also in the HTML as a fallback | High |
| FR-07 | Education shows KBTU, your major and year of study, and your previous high school (name and city only) | High |
| FR-08 | Subjects lists completed courses, each with a name and an accurate 1–2 sentence description | High |
| FR-09 | Activities lists hobbies, achievements and extracurricular work | High |
| FR-10 | Projects shows cards with title, description, tech stack and HTTPS links. External links open in a new tab with `rel="noopener noreferrer"` | High |
| FR-11 | Plans describes your short- and mid-term goals | High |
| FR-12 | The contact form (name, topic, message) checks its fields, then opens the visitor's mail client through an encoded `mailto:` link. Nothing is sent to a server | High |
| FR-13 | Your contact email is also shown as plain text with a "copy" button, for visitors who have no mail client set up | Medium |
| FR-14 | On small screens, a menu button `data-testid="menu"` opens and closes the navigation, sets `aria-expanded`, and closes after a link is chosen or Esc is pressed | High |
| FR-15 | A custom 404 page (Apache `ErrorDocument`) links back home and has the language switch | Low |
| FR-16 | The current language is marked in the switch (`aria-pressed` plus a visual style) | Medium |

### Non-functional

| ID | Category | Requirement (measurable) | Priority |
|---|---|---|---|
| NFR-01 | Responsiveness | Layout works from 320 to 1920 px. At 375 px there is no horizontal scroll (`scrollWidth <= clientWidth`). Tap targets are at least 44×44 px | High |
| NFR-02 | Accessibility | WCAG 2.1 AA: text contrast at least 4.5:1 on the dark theme, semantic landmarks, one `h1`, alt on every `img`, labelled form fields, visible focus, everything usable by keyboard, a skip link. Lighthouse Accessibility ≥ 95 | High |
| NFR-03 | Usability | Any section is at most 2 clicks or taps from the top. Changing language takes 1 click from any page | Medium |
| NFR-04 | Privacy | The only personal data published is your name, university information and contact email. No cookies, analytics or third-party fonts or CDNs. The privacy statement exists in all 3 languages | High |
| NFR-05 | Security | HTTPS only, with a 301 redirect from http to https in `.htaccess`. No mixed content. Headers: CSP without inline scripts, `X-Content-Type-Options`, `Referrer-Policy`. Directory listing off. JSON text is inserted with `textContent`, not `innerHTML`. No secrets in the repo | High |
| NFR-06 | Performance | Total page weight under 300 KB. Lighthouse Performance ≥ 90 on mobile. LCP under 2.5 s. Only the active language's JSON is loaded | Medium |
| NFR-07 | Maintainability | Text is changed only in JSON files. An automated test checks that all three JSON files have the same keys. Colours and spacing are CSS custom properties. The README covers structure, how to run locally and how to deploy | Medium |
| NFR-08 | Compatibility | Works in the latest 2 versions of Chrome, Firefox, Safari and Edge, and on iOS Safari and Android Chrome | Medium |
| NFR-09 | Standards | The W3C validator reports 0 errors. Pages are UTF-8, have a viewport meta, and have a meaningful title in each language | Medium |
| NFR-10 | Reliability | A link checker reports 0 broken links and 0 `http://` references | High |
| NFR-11 | Localisation quality | All three languages are complete with no mixed-language strings. The Kazakh text is checked by a native speaker | Medium |

## 4. User stories and acceptance criteria

**US-01** As a recruiter, I want a short intro at the top so that I understand who you are within seconds.
- AC-01: Given I open the site on any device, when the page loads, then the `intro` section with your name, role (3rd-year SWE student at KBTU) and a 1–2 sentence summary is visible without scrolling.
- AC-02: Given JS is disabled, when the page loads, then the intro is still shown in English.

**US-02** As a Kazakh-speaking visitor, I want to switch the site to Kazakh so that I can read it in my language.
- AC-03: Given the page is in English, when I click `lang-kk`, then all text in every section is in Kazakh, `<html lang="kk">` is set and the `<title>` is in Kazakh.
- AC-04: Given I have switched to Kazakh, when I look at the switch, then `lang-kk` is marked as active (`aria-pressed="true"`).

**US-03** As a visitor, I want my chosen language to stay the same so that I don't have to pick it again on every page.
- AC-05: Given I chose Russian on the main page, when I open the privacy page or reload, then it opens in Russian with `<html lang="ru">`.
- AC-06: Given I open a link with `?lang=en`, when the page loads, then it is shown in English whatever I chose before.

**US-04** As a mobile visitor, I want a compact menu so that I can move between sections on a small screen.
- AC-07: Given the viewport is 375 px wide, when the page loads, then there is no horizontal scroll and the `menu` button is visible.
- AC-08: Given the menu is open, when I tap a section link or press Esc, then the menu closes, `aria-expanded="false"` is set and the page scrolls to that section.

**US-05** As the instructor, I want to see education and completed subjects so that I can check the required content.
- AC-09: Given I open the `education` section, when I read it, then it names KBTU, your major and your previous high school, and shows no grades or documents.
- AC-10: Given I open the `subjects` section, when I read it, then each completed subject has a name and a short description in the current language.

**US-06** As a visitor, I want to open your projects safely so that I can look at your work.
- AC-11: Given I am on the `projects` section, when I click a project link, then it opens an `https://` URL in a new tab with `rel="noopener noreferrer"`.
- AC-12: Given the link checker runs on the site, when it finishes, then it reports 0 broken links.

**US-07** As a visitor, I want to write to you from the site so that I can contact you without copying details by hand.
- AC-13: Given I filled in name, topic and message, when I press Send, then my mail client opens with your address, the subject and the body filled in.
- AC-14: Given a required field is empty, when I press Send, then nothing opens and a message is shown next to that field in the current language.
- AC-15: Given I have no mail client, when I press "copy", then your email address is copied and a confirmation is shown.

**US-08** As a privacy-conscious visitor, I want to know what data the site handles so that I can trust it.
- AC-16: Given I am on any page, when I follow the privacy link, then I see a statement in the current language saying there are no cookies, no analytics and no server-side collection, and that the form only opens my own mail client.
- AC-17: Given I inspect network requests, when the page loads, then there are no requests to third-party domains.

## 5. Risks and mitigation

| ID | Risk | Mitigation |
|---|---|---|
| R-01 | InfinityFree has an anti-bot check that needs JS and a cookie. curl, link checkers or a cloud grader may get a challenge page instead of your site | Run tests in a real headless browser. Also test against a local server. Check early that the live URL opens in a clean browser. Keep screenshots as evidence and tell the instructor if needed |
| R-02 | Text from JSON is missing when JS fails, and fetching JSON breaks when you open files directly from disk | Put English in the HTML as a fallback (FR-06). Always develop with a local HTTP server |
| R-03 | A non-English visitor briefly sees English before their language loads | Load a small external script in `<head>` that sets `lang` and hides the content until the text is in place |
| R-04 | The SSL certificate is late, or the site loads some `http://` assets | Request SSL on day 1. Add the https redirect. Search the repo for `http://` and run a mixed-content check in tests |
| R-05 | `mailto:` does nothing for visitors who use webmail only | Show the email as text with a copy button (FR-13) and mention this limit on the page |
| R-06 | A public email address attracts spam | Use a separate or university address only for this site |
| R-07 | Private data leaks through the repo, git history or commit author email | Make a no-private-data checklist and review before each push. Use the GitHub noreply address for commits. Never commit `.env` or FTP credentials |
| R-08 | Wrong subject descriptions or poor Kazakh and Russian text, especially if AI-generated | Check descriptions against the KBTU syllabus. Have a native speaker review the Kazakh. Mark translations as reviewed in the README |
| R-09 | InfinityFree suspends the account, goes down, or changes the subdomain | Keep the repo as the source of truth. Document the deploy steps (FTP). Check the live site 48 hours before the deadline |
| R-10 | The design is too close to karpathy.ai, or the scope grows (animations, blog) | Use it only as a style reference. Stick to the backlog and move extras to "later" |

## 6. Backlog

**Iteration 1: MVP (deployed, three languages, all sections)**

| ID | Item | Covers | Priority |
|---|---|---|---|
| B-01 | Repo skeleton, README, folder layout, local dev server | NFR-07 | High |
| B-02 | Semantic `index.html` with all 8 `data-section` blocks and English text in the HTML | FR-01, FR-06 | High |
| B-03 | Fill in the content: intro, education, subjects, activities, projects, plans | FR-07 to FR-11 | High |
| B-04 | `kk/ru/en.json` and the language switcher: `<html lang>`, title, localStorage | FR-03 to FR-05 | High |
| B-05 | Dark responsive CSS and mobile menu with `data-testid="menu"` | FR-14, NFR-01 | High |
| B-06 | `privacy.html` with the switcher, plus the short privacy block on the main page | FR-02, NFR-04 | High |
| B-07 | Contact section with a plain email link (temporary) | FR-13 | High |
| B-08 | Deploy to InfinityFree, SSL, https redirect in `.htaccess` | NFR-05 | High |
| B-09 | First automated tests: test IDs, `html lang` switching, no scroll at 375 px, all sections present | AC-03, AC-05, AC-07 | High |

**Iteration 2: quality and polish**

| ID | Item | Covers | Priority |
|---|---|---|---|
| B-10 | `mailto:` form with field checks and a copy button | FR-12, FR-13 | High |
| B-11 | Security headers (CSP and others), directory listing off, `textContent` rendering | NFR-05 | High |
| B-12 | Accessibility pass: contrast, focus, skip link, `aria-pressed`, Lighthouse ≥ 95 | NFR-02, FR-16 | High |
| B-13 | Link checker and `http://` check, W3C validation | NFR-09, NFR-10 | High |
| B-14 | Test that the JSON files have the same keys, `?lang=` support, no flash of the wrong language | FR-05, NFR-07, R-03 | Medium |
| B-15 | Native review of the Kazakh and Russian text and a check of the subject descriptions | NFR-11, R-08 | Medium |
| B-16 | Performance pass: page weight, caching headers, Lighthouse ≥ 90 | NFR-06 | Medium |
| B-17 | Custom 404 page | FR-15 | Low |
| B-18 | Cross-browser and real-phone check, final docs and screenshots | NFR-08 | Medium |

**Open decisions to settle before design:**
- Which email address to publish.
- Whether the site needs any images at all (an icon or project screenshots still need alt text).
- Which test tool to use. Playwright fits best because of R-01.
````

## Output used

- Audience table, most of the scope, constraints and exclusions.
- FR list as a base for FR-01..FR-14 in `docs/requirements.csv` (renumbered, wording shortened).
- User stories US-01..US-08 and the Given/When/Then pattern; I rewrote several AC so my test script can check them.
- Risks R-01 (InfinityFree anti-bot page), R-02, R-04, R-05, R-07, R-08 became RISK-01..RISK-06.
- Two-iteration backlog idea.

## Problems found

- The draft assumes facts about me ("3rd-year SWE student") inside an AC. Personal facts must come from me.
- English text duplicated in HTML and `en.json` would give two sources of truth.
- Some targets (Lighthouse 95, W3C 0 errors, native-speaker review as a hard NFR) are things I cannot guarantee or check every time.
- The "copy e-mail" button and a separate "standards" NFR are extra scope for a small static site.

## Changes made

- Kept one source of text (JSON). HTML keeps only short static fallbacks and a `<noscript>` note.
- Removed the copy button, merged standards/reliability into link checks, set Lighthouse accessibility to 90 and page weight to 200 KB.
- Rewrote AC so each one maps to a concrete check (see `docs/tests.csv`).
- Summary of all changes: `docs/01_requirements.md`, section "What I changed in the AI draft".

## Verification sources

- Lesson 14 TSIS #01 slides (tasks T1-T8, required content) and the TSIS #01 Submission Guide (markers, file formats).
- InfinityFree knowledge base on disabled `mail()` and the browser check page (checked when planning deployment).
