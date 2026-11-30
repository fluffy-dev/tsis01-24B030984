# AI workflow and agentic review

## Context given to the agent

I used Claude Code CLI 2.1.332 with model claude-opus-5-5 for every exchange, always started from the repository root so the agent could read the files I named. Each prompt gave:

- the goal of the step and what "done" means;
- the requirement IDs and files to read (`docs/requirements.csv`, `docs/03_design.md`, `docs/02_content_privacy.md`, the relevant `src/` files);
- the repository map and the constraints (InfinityFree, no CDNs, CSP `script-src 'self'`, required `data-testid` / `data-section` hooks, headless browser options);
- what the agent must not do (invent personal facts, change `src/` during test work, edit files during the review);
- the expected output format.

Tool permissions were limited per step: no tools for planning, `Read/Write/Edit/Glob/Grep` for the first implementation, `node` and `npm test` added for testing, debugging and refactoring, and **only `Read/Glob/Grep`** for the review. All six exchanges are saved verbatim in `ai/exchange-01.md` .. `ai/exchange-06.md`.

| # | Stage | What the agent did | My verification |
| --- | --- | --- | --- |
| 01 | planning | requirements draft, risks, backlog | rewrote and cut it (`01_requirements.md`, last section) |
| 02 | implementation | first full version of `src/` | ran it, found D-01, D-02 |
| 03 | testing | `tests/check.mjs`, 53 checks | ran it myself, added T-01..T-16 |
| 04 | debugging | fixed two layout bugs I measured | re-measured with my probe (T-19) |
| 05 | refactoring | test suite 100 s to 19 s, new X-NFR-03 check | ran it, checked all check names kept |
| 06 | review | 11 findings, below | verified each one, table below |

## Review findings

The review (exchange 06) returned F-01..F-11. I checked every finding against the code and, where possible, with a browser probe before deciding.

| ID | Suggestion | Decision | Reason | Evidence (commit, file, test) |
| --- | --- | --- | --- | --- |
| R-01 | F-01: "no cookies" in the privacy text is probably false on InfinityFree because of its `__test` bot-protection cookie | accepted | Known behaviour of the free plan; my site cannot switch it off. The statement now says the site sets no cookies of its own and names the hosting cookie. To be confirmed in DevTools on the live site | e2fa3c5, `src/content/*.json`, NFR-04 in `requirements.csv`, live check in `06_deployment.md` |
| R-02 | F-02: form field borders have 1.44:1 contrast, WCAG 1.4.11 needs 3:1 | accepted | I computed the same ratio. New `--field-border: #6b7586` gives 4.09:1 on the page background | 89508e4, `src/css/style.css`, T-31 |
| R-03 | F-04: if no language file loads, the form opens `mailto:undefined` and errors are empty; an older failed request can show an error after a newer success | accepted | Reproduced: the probe captured `mailto:undefined?subject=Hello&body=undefined%3A...`. Added a guard in submit and the stale-request check | 76e81a0, `src/js/app.js`, T-28 FAIL, T-29 PASS, `docs/evidence/review-verification.txt` |
| R-04 | F-05: `?lang=de` saves the browser guess, against FR-05 | accepted | Reproduced: `localStorage.lang = "ru"` after opening `?lang=de`. Now only a valid `?lang=` counts as an explicit choice | 76e81a0, T-28, T-29 |
| R-05 | F-07: required fields are not marked | accepted | `aria-required="true"` and a short "All fields are required" note in kk/ru/en | 89508e4, `src/index.html`, `src/content/*.json` |
| R-06 | F-09: no HSTS; `data:` in `img-src` is unused | accepted | Added `Strict-Transport-Security` with a short max-age (1 day) because free certificates are renewed by hand; removed `data:` | c7eccc8, `src/.htaccess`; header to be checked on the live site |
| R-07 | F-11: AGENTS.md and design doc do not describe `data-i18n-alt`, `data-list`/`data-render`, and say a guessed language is saved | accepted | True, docs drifted from the code after D-01 | 2be3de0, `AGENTS.md`, `docs/03_design.md` |
| R-08 | F-03: with the mobile menu open, Tab moves focus under the open menu (WCAG 2.4.11); close the menu on `focusout` | corrected | The exact symptom did not reproduce: focus landed 9 px below the open menu. But the menu stayed open after focus left the header, covering most of the screen. I kept the `focusout` idea and attached it to the whole header, so focus moving from the nav to the language or menu buttons does not close it | 60e63e3, `src/js/app.js`, T-30, `docs/evidence/review-verification.txt` |
| R-09 | F-08: give the language buttons `aria-label`s "Қазақша", "Русский", "English" | rejected | Breaks WCAG 2.5.3 Label in Name: the visible label is "KK", a voice-control user says "click KK", which would no longer match. The buttons already carry `lang` and `aria-pressed`, and the group has a translated label | `src/index.html` lines 19-23 unchanged |
| R-10 | F-06: a 2000-character Cyrillic message makes a mailto URL of about 12 000 characters; some mail apps cut it | rejected | Real but rare; the mail apps I target (Gmail web, Apple Mail, Outlook web) accept long URLs, and an extra length check adds code for an edge case. Written down as a known limitation instead | `submission.json` known_limitations, `submission/04_Demo.txt` |
| R-11 | F-10: fetch language files relative to the script; render non-https project links as plain text | rejected | The site is always deployed at the root of `htdocs`, and `404.html` needs root paths anyway for deep URLs. Project URLs come only from my own JSON and the AC-10 test already fails on non-https links | `tests/check.mjs` AC-10, `docs/06_deployment.md` |

Summary: 7 accepted, 1 corrected, 3 rejected. After the fixes `npm test` passes 54/54 in Chromium and WebKit (T-31).

## Lessons about working with the agent

- Precise prompts with numbers (exchange 04) gave precise answers, and the agent corrected my own wrong assumptions (the bug was Russian-only on desktop, not Kazakh-only).
- The agent was honest about limits: it said when it could not run code (exchange 02) and when it missed my line-count target (exchange 05).
- Suggestions that sound like good accessibility practice can still conflict with another rule (F-08). Every finding needs a check against the source, not trust.
