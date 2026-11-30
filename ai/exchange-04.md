---
id: 4
date: 2026-11-30
tool: Claude Code CLI 2.1.332 (claude -p, run inside the repository)
model: claude-opus-5-5
stage: debugging
---
## Prompt summary

Reported two measured layout bugs (headings hidden under the sticky header after an anchor jump on desktop; header wrapping at 320 px) with exact steps and numbers, and asked for the root cause and the smallest fix.

## Exact prompt

````text
Two layout bugs in my site, found with a small Playwright probe (npm test passes, it does not cover these). Please find the cause in src/css/style.css (and index.html if needed), fix it with the smallest change, and explain the cause.

Bug 1: section headings hidden under the sticky header on desktop.
Steps: 1280x800, open /?lang=ru, click the nav link "Образование" (#education), wait 400 ms.
Measured: .site-header bottom = 116 px, #education h2 top = 112 px. Same for #projects and #contact. So the heading is under the header. At 375 px it is fine (header bottom 53, h2 top 112).
Expected: the h2 is fully visible below the header after an anchor jump, at any width, also in kk where nav labels are longer and the header may wrap to more lines.

Bug 2: at 320 px wide (NFR-01 says 320-1920 must work) in Kazakh, the header wraps: name + KK RU EN on the first row and the "Мәзір" menu button falls to a second row on the left. No horizontal scroll, but it looks broken and pushes the content down.
Expected: name, language buttons and menu button stay on one row at 320 px in all three languages; language buttons must stay visible (not inside the menu), tap targets at least 44x44 px is the goal but not below 40.

Constraints: no JS hacks for layout if CSS can do it, keep custom properties, don't touch content/*.json texts, don't break the required data-testid hooks. After the fix run `npm test` (headless only, it already uses the right launch args) and tell me the result. Also tell me how you'd verify bug 1 for a header whose height changes with the language.
````

## Complete response

````markdown
I fixed both bugs. `npm test` passes: **53/53 in Chromium and 53/53 in WebKit**, headless. Nothing is committed yet. `npm test` also rewrote `docs/evidence/check-*.txt`.

I measured before and after with a throwaway Playwright probe (since deleted). It covered widths 320, 375, 759, 760, 1000, 1280 and 1920, all three languages and both browsers.

## Bug 1: heading hidden under the sticky header

**Cause:** `main > section { scroll-margin-top: 7rem }` is a fixed 112 px, but the header's height isn't fixed. On desktop the nav sits in a 46rem bar and wraps when the labels are long. Two corrections to your report:
- **It's Russian that wraps on desktop, not Kazakh.** RU puts the nav on two rows (116 px header). KK and EN fit on one row (87 px). So the bug showed only in RU, at every width from 760 px up.
- **The 7rem number was a guess for one header height.** At 375 px it only "worked" because the header was 53 px, leaving about 60 px of gap.

**Fix:** CSS can't read the height of another element, so a fixed value always fails for some language or width. I kept the rule in CSS and made JS supply only the measurement:
- `style.css`: replaced the section `scroll-margin-top` with `html { scroll-padding-top: calc(var(--header-h, 7rem) + var(--s3)); }`. A bonus: `scroll-padding` also stops keyboard focus from scrolling under the header.
- `app.js`: a new `initHeaderOffset()`, about 10 lines. A `ResizeObserver` on `.site-header` writes its height into `--header-h`. It ignores changes while the mobile menu is open, because clicking a nav link closes the menu before the jump, so the jump needs the closed height. This doesn't break your CSP: setting a style through `style.setProperty` is allowed under `style-src 'self'`.

**After:** the h2 now sits 12–16 px below the header bottom everywhere. For example, at 1280 px in RU the header bottom is 124 px and the h2 top is 137 px. At 320 px it's 61 and 75.

## Bug 2: header wraps at 320 px

**Cause:** it wrapped in **all three languages**, not just KK. A flex row decides when to wrap using each item's full width. The name ("Rauan Assetov" in a monospace font) is about 125 px, and with the language buttons, the menu button and the gaps the row needs about 340 px. Only 288 px is available, so the menu button went to a new line.

**Fix** (`style.css`):
- `.brand { flex: 1 1 0; }` replaces `margin-right: auto`. The row now wraps based on the name's longest word, so the name breaks onto two lines inside its own box instead of pushing the menu button down. It still takes the free space, so desktop looks the same.
- `.bar` gap changed from `var(--s2) var(--s3)` to `var(--s2)`. That frees the room needed for full-size tap targets. Visually it changes nothing, because the name already fills the free space.
- New `--tap: 2.75rem` in `:root`, used as `min-width` and `min-height` for the language and menu buttons. **They are now 44×44** (they were 40×36).

**After:** at 320 px all three languages stay on one row, with a 61 px header, no horizontal scroll, and the language buttons still visible. One side effect: the desktop header is 8 px taller because the buttons are bigger.

## How I'd verify bug 1 when the header height depends on the language

Never compare against a constant. Measure in the same state the user sees:
1. For each language and each width (320, 375, 759, 760, 1280, 1920), load `?lang=xx`, then click the nav link. On mobile, open the menu first.
2. Wait until scrolling stops rather than a fixed 400 ms, since smooth scroll can take longer. For example, poll `scrollY` until two readings match.
3. Read `.site-header`'s bottom and the `h2`'s top **after** the jump, and assert `h2.top >= header.bottom`. Skip sections that can't reach the top because the page ends (e.g. `#privacy`).
4. Also switch language on the page via the KK/RU/EN buttons, not only via `?lang=`, then jump again. That proves the offset updates when the header changes height after load.
5. For a worst case, force a three-row nav (e.g. a 760 px viewport with larger text) and check the gap still holds.

This is new behaviour, so per AGENTS.md it would need a requirement ID and a row in `docs/tests.csv`. I didn't add the check to `tests/check.mjs` or the CSV, since you only asked for the fix. I can add both if you want.

One remaining gap: when you open the page directly with `/#education`, the browser may jump before `app.js` measures the header. In that case the 7rem fallback applies, which is enough for a one-row nav but not for the two-row RU desktop header.
````

## Output used

- CSS changes in `src/css/style.css`: `html { scroll-padding-top: calc(var(--header-h, 7rem) + var(--s3)) }`, `.brand { flex: 1 1 0 }`, smaller header gap, `--tap: 2.75rem` for 44x44 buttons.
- `initHeaderOffset()` in `src/js/app.js` (ResizeObserver writes the header height into `--header-h`).
- The verification method for a header whose height depends on the language.

## Problems found

- My bug report was partly wrong: the desktop overlap happens in Russian (two-row nav), not in all languages, and the 320 px wrap happens in all three languages, not only Kazakh. The AI measured it and corrected me.
- The fix adds JavaScript for a layout problem, which I asked to avoid. The AI explained that CSS cannot read another element's height; a fixed `scroll-margin-top` always fails for one language or width. I accepted this.
- Remaining gap named by the AI: a direct link like `/#education` can jump before the script measures the header, so the 7rem fallback is used.
- The fix was not covered by `npm test`.

## Changes made

- Kept the AI fix as is after my own re-measurement.
- Added a regression check for the anchor offset to the test suite in the refactoring step (exchange 05), using the method from this answer (wait until scrolling stops, compare h2 top with header bottom, in all three languages).
- Recorded the bug and the re-test in `docs/tests.csv` (T-17 FAIL, T-18 PASS).

## Verification sources

- My Playwright probe before the fix: header bottom 116 px, h2 top 112 px (RU, 1280x800). After the fix: 124 px and 140 px; at 375 px 61 px and 77 px. At 320 px the header stays on one row in kk/ru/en (screenshot checked).
- `npm test`: 53/53 in Chromium and WebKit after the fix.
- MDN: `scroll-padding-top`, `ResizeObserver`; WCAG 2.2 SC 2.4.11 Focus Not Obscured (why scroll-padding helps keyboard users too).
