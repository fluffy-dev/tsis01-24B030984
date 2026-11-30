# Exact initial prompt (implementation)

Sent on 2026-11-30 to Claude Code CLI 2.1.332, model claude-opus-5-5, with `claude -p --permission-mode acceptEdits --allowedTools "Read,Write,Edit,Glob,Grep"` from the repository root. Requirements and design files listed in the prompt were already committed. The full exchange is in `ai/exchange-02.md`; the files it wrote are copied unchanged to `docs/evidence/first-output/`.

````text
Now build the first version of my personal site. Requirements and design are already in the repo, read them first:
- docs/requirements.csv (FR-01..FR-14, NFR-01..NFR-08, US/AC)
- docs/01_requirements.md (scope, exclusions)
- docs/03_design.md (file layout, language switching steps, decisions D-01..D-03)
- docs/02_content_privacy.md (what may be public)

Write these files under src/ exactly as in the design:
src/index.html, src/privacy.html, src/404.html, src/css/style.css, src/js/app.js, src/content/en.json, src/content/ru.json, src/content/kk.json, src/img/avatar.svg, src/.htaccess

Rules (the course checks these with a browser script):
- language buttons on every page: <button data-testid="lang-kk">KK</button>, lang-ru, lang-en; mobile menu button data-testid="menu" with aria-expanded/aria-controls. Language buttons stay visible on mobile, outside the menu.
- switching changes <html lang> to kk/ru/en, document.title and meta description, without reload. Order of choice: ?lang= then localStorage "lang" then navigator.languages then en. Save to localStorage, update URL with history.replaceState.
- main page blocks: <section data-section="intro|education|subjects|activities|projects|plans|contact|privacy">.
- meta charset utf-8, viewport, meaningful title, alt on every img, no horizontal scroll at 375px, no http:// anywhere, no CDNs, no web fonts, no inline scripts or inline event handlers (I want a strict CSP: script-src 'self').
- all visible text including nav, buttons, form labels, validation messages, footer, title and meta description comes from content/<lang>.json, same keys in all three. Use data-i18n="a.b" for single strings; arrays (education timeline, subjects, activities, projects) are rendered by app.js with createElement + textContent, never innerHTML.
- contact form: name (2-80 chars), topic (3-120), message (10-2000). Own JS validation (novalidate on the form), error text next to the field in the current language, aria-invalid + aria-describedby. When valid, build mailto:<contact.email>?subject=...&body=... with encodeURIComponent and open it. Also show the address as text next to the form.
- look: dark, minimal, a bit like karpathy.ai but not a copy. One accent colour, monospace for small labels, system fonts only, CSS custom properties for colours and spacing, education as a vertical timeline, small fade-in animation that is off with prefers-reduced-motion. Visible focus, skip link, contrast at least 4.5:1.
- .htaccess for InfinityFree Apache: force https (301), ErrorDocument 404 /404.html, Options -Indexes, headers CSP (default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; form-action 'self' mailto:; base-uri 'self'), X-Content-Type-Options nosniff, Referrer-Policy strict-origin-when-cross-origin, X-Frame-Options DENY. Wrap headers in <IfModule mod_headers.c>.

Content. Don't invent anything about me. Where a personal fact is needed, write a token [[FACT:KEY]] using exactly these keys (same token in all three JSON files; I will fill them myself later):
MAJOR, YEAR, KBTU_YEARS, SCHOOL_NAME, SCHOOL_CITY, SCHOOL_YEARS, INTRO_SUMMARY, SUBJECT_1_NAME, SUBJECT_1_DESC ... SUBJECT_5_NAME, SUBJECT_5_DESC, INTERESTS, ACHIEVEMENT_1, ACHIEVEMENT_2, ACTIVITY_1, ACTIVITY_2, PLANS_SHORT, PLANS_LONG, CONTACT_EMAIL
Things you can write as real text: my name Rauan Assetov (Асетов Рауан / Әсетов Рауан? use "Rauan Assetov" in en, "Рауан Асетов" in ru and kk), university KBTU (Kazakh-British Technical University / Казахстанско-Британский технический университет / Қазақстан-Британ техникалық университеті), my GitHub https://github.com/fluffy-dev, and these public repos of mine as projects (keep descriptions short and only what is written here):
- aura (JavaScript): fast typing practice site. https://github.com/fluffy-dev/aura
- RaftProject (Python): Raft consensus design on FastAPI. https://github.com/fluffy-dev/RaftProject
- UnifiedStudentPortal (Java): OOP course project 2026. https://github.com/fluffy-dev/UnifiedStudentPortal
- SoftwareEngineeringAssignment6 (JavaScript): the same lab equipment loan feature built with code (Node.js) and low-code (Node-RED), compared with one test suite. https://github.com/fluffy-dev/SoftwareEngineeringAssignment6
Privacy text: no cookies, no analytics, no third-party requests, only the chosen language is stored in localStorage, the form only opens the visitor's own mail app, no grades/phone/address published.

Kazakh must be correct literary Kazakh (ә ғ қ ң ө ұ ү һ і), Russian natural, English plain. Keep the code small and readable, no build step, no dependencies. When done, list the files you created and anything you were unsure about.
````
