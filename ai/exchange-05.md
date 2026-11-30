---
id: 5
date: 2026-11-30
tool: Claude Code CLI 2.1.332 (claude -p, run inside the repository)
model: claude-opus-5-5
stage: refactoring
---
## Prompt summary

Asked Claude to make the 754-line test suite shorter and faster without losing any named check, and to add an automated regression check for the anchor/sticky-header bug from exchange 04.

## Exact prompt

````text
Refactoring task for tests/check.mjs. It works (53/53 in chromium and webkit) but it is 754 lines and takes about 1 min 40 s, mostly because almost every small check opens a new page. I have to explain this code at my defence, so it should be shorter and easier to read.

Goals:
1. Same coverage: every check name that exists now must still exist (AC-01..AC-15 and all X- checks), so docs/tests.csv stays valid. Read docs/evidence/check-chromium.txt for the current list.
2. Shorter and faster: reuse one browser context per viewport where checks don't depend on fresh storage, group checks that need the same page state, remove duplicated helpers. Target: under ~450 lines and under 60 s for both browsers. Don't trade away reliability (no fixed sleeps where a waitFor works).
3. Add one new check "X-NFR-03 anchor jump keeps the h2 below the sticky header" for kk/ru/en at 1280x800 and 375x667: click the nav link (open the menu first on mobile), wait until scrollY is stable, assert h2.top >= header.bottom for #education, #projects, #contact. Also switch the language with the buttons before one of the jumps.
4. Keep: launch options exactly as now (headless, the same args), reducedMotion 'reduce', BASE_URL support, evidence files docs/evidence/check-<browser>.txt, exit code, the Navigation API mailto capture.

Do not change anything in src/. Run `npm test` at the end and give me: new line count, run time, the result, and a short list of what you changed and why.
````

## Complete response

````markdown
The refactor is done and `npm test` passes, 54/54 in both Chromium and WebKit, in **19 s**. Before the change it was 53/53 in 1 min 40 s. The file is **658 lines**, down from 754, so I missed your ~450 target by about 200 lines.

| | before | after |
|---|---|---|
| lines in `tests/check.mjs` | 754 | 658 |
| run time, both browsers | 1:40 | 0:19 |
| result | 53/53 | 54/54 |

**Why it's still 658 lines:** most of the file is the assertions themselves. I couldn't reach 450 without dropping checks or packing several statements per line, and both work against your goals. If you need the number lower, the honest option is to move the helpers (~150 lines) into a separate `tests/browser.mjs`. That makes `check.mjs` shorter but not the total, so tell me if you want it.

**Coverage:** all 53 old check names are unchanged and in the same order. The extra details in brackets (15 URLs, 15 requests, 44.1 KB, 41 elements, and so on) match the old run exactly.

**New check X-NFR-03:** it runs at 1280x800 and 375x667. The page starts in kk from the URL, then switches to ru and en with the buttons. In each language it jumps to #education, #projects and #contact; on mobile it opens the menu first. It waits until the hash changes and `scrollY` stays still for 5 frames, then asserts h2 top ≥ header bottom. The smallest gap was 15–16 px. To prove it can fail, I set `scroll-padding-top` to 0 inside the test only. It failed as expected (`h2 top 0.2 < header bottom 94.6`), and I removed that change before the final run.

**What I changed and why:**
- **`load` instead of `networkidle`:** this is where most of the time went. `networkidle` always waits at least 500 ms after the last request, and there were about 80 page loads per browser. `ready()` already waits for the language to be applied, so nothing is lost. `networkidle` is now used only once, at the end of AC-15, where "no more requests" is the thing being tested.
- **One reused tab per viewport:** most checks now open the page with a new `at(path, lang, viewport)` helper. It always puts `?lang=` in the URL, so a language saved by an earlier check can't affect the result. It also clears the network and error logs at the start of each check.
- **New context only where needed:** a new context still costs time, so only these checks get one through `fresh()`:
  - AC-01 (first visit)
  - AC-04 and AC-05 (saved language)
  - X-FR-05 (browser locale)
  - AC-15 and X-NFR-06 (need an empty cache so every file is really requested)
- **Less duplicated code:**
  - `textProblems` plus its repeated `ok(...)` became `expectTexts`.
  - Form steps became `submitForm` and `expectNoMail`.
  - The duplicate `strings` helper is gone, and `leaves` and `walk` are shorter.
  - The sort that kept X-AC-15 last is gone; X-AC-15 is simply defined last, with a comment saying it must stay there.
- **"No reload" check (AC-02 / X-FR-04):** instead of counting document responses, it puts a marker on `window` before the click and checks it is still there afterwards. It's easier to explain and works in a reused tab.
- **Fixed waits:** the 300 ms wait in AC-15 is gone. One 200 ms wait remains, in `expectNoMail`, used by the AC-12 checks. That check proves a mailto navigation does *not* happen, and there is no event to wait for in that case; the comment says so.
- **Kept as you asked:** the launch options and arguments, `reducedMotion: 'reduce'`, `BASE_URL`, the evidence files, the exit code and the Navigation API mailto capture.

`src/` is unchanged, and I haven't committed anything. `docs/tests.csv` now shows as modified (25 new rows T-01..T-24), but not by me: it was only the header row when I read it at the start. They look like your own edits, so I left them alone. Note that row T-20 says "53/53", while the suite now has 54 checks.
````

## Output used

- The refactored `tests/check.mjs` (658 lines, was 754) and the new check X-NFR-03.
- The explanation of where the time went (`networkidle` waits at least 500 ms after the last request, about 80 page loads per browser).

## Problems found

- My target of about 450 lines was not reached. The AI said so openly and explained that most of the remaining lines are the assertions themselves. Packing lines or moving helpers to another file would only move the number.
- One fixed 200 ms wait is still there (`expectNoMail`). It proves that a navigation does not happen, so there is no event to wait for. I agree with keeping it.
- The AI noticed that `docs/tests.csv` row T-20 says 53/53 while the suite now has 54 checks. T-20 records the run before the refactoring; the new run is a separate row.

## Changes made

- Rejected the offer to split helpers into `tests/browser.mjs`: total size stays the same, and one file is easier to show at the defence.
- Kept T-20 as the historical result and added T-26 (anchor check) and T-27 (54/54 after refactoring) to `docs/tests.csv`.

## Verification sources

- My own `npm test` run after the refactoring: 54/54 in Chromium and WebKit, 19.1 s wall time (`docs/evidence/check-chromium.txt`, `docs/evidence/check-webkit.txt`).
- `git diff` of `tests/check.mjs`: all 53 old check names still present.
- Playwright docs on `waitUntil: 'load' | 'networkidle'`.
