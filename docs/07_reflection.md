# Reflection (400-600 words)

Written on 2026-11-30 and updated on 2026-12-01, after the site went live at https://rauan-assetov-kbtu.xo.je/.

## From first prompt to launch

I did not start with code. My first prompt to Claude asked only for a requirements baseline, and I gave it the hosting limits, the required test hooks and my own idea of a single dark page with JSON files for the three languages. The draft was useful but too big. It also put a fact about me into an acceptance criterion that I never gave it. I cut the copy button and the duplicate English text, lowered targets I could not measure, and rewrote every criterion so a script could check it. This took longer than I expected, but later every test had a clear target.

The first implementation prompt pointed the agent at the committed requirements and design instead of describing the site again. The first version worked on the first open and already had the CSP-friendly structure I asked for: no inline scripts, text set through `textContent`. Still, it saved a language guessed from the browser as if the visitor had chosen it, and the footer link went to the wrong place. Both were small, but neither would have been caught by "it looks fine".

The biggest change between the first output and now is in testing. The suite the agent wrote passed at once, which made me suspicious, so I probed the page myself. At 320 px the header broke, and on a desktop in Russian the sticky header covered section headings after a jump. The suite did not test either case. After the fixes I asked for a refactoring that also added a regression check for the header problem. The run time went from 100 seconds to 19.

## What I verified

- `npm test` myself after every change: 54/54 checks in Chromium and WebKit.
- Lighthouse on mobile: accessibility 100, performance 90.
- Every finding of the agentic review against the code, with a browser probe where it was about behaviour. Two findings reproduced exactly, one only partly, and one I rejected because it would break another WCAG rule.
- All three JSON files have the same keys, and I read the Kazakh and Russian texts myself.
- Nothing in `src/` loads from another domain, and no `http://` URL is left.
- On the live site: HTTPS redirect, valid certificate, all five security headers and correct Kazakh letters.

## Remaining limitations

- The host puts its own JavaScript bot check with a `__test` cookie and `?i=1` in front of the site. Clients without JavaScript get an empty reply; my first live test run crashed on it, so the suite now reads files through a browser.
- My personal details were filled in on 2026-12-01 and AC-08 and AC-09 were re-run with the real text. The subject descriptions still need a final read against the course syllabi.
- The manual test with a classmate happened only on 2026-12-05, the day before the deadline, and I did not write down the phone model and browser. It found no defects, but it came too late to change anything.
- The contact form depends on the visitor having a mail app, and very long Cyrillic messages can be too long for some mail apps.
- Without JavaScript the page shows only short English labels.

## Next improvement

The same 54 checks now pass on the live site in Chromium and WebKit, so the next step is outside the code: a test with a classmate on a real phone. Then I would generate the HTML for each language at build time from the same JSON files. The site would work without JavaScript and search engines would see all three languages, while I would keep one source of text and the same tests.
