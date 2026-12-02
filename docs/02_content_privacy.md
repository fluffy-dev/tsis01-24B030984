# Content, privacy and ethics

## Content inventory (kk, ru, en)

All visible text is stored in `src/content/kk.json`, `src/content/ru.json` and `src/content/en.json`. The three files have the same keys; `npm test` fails if a key is missing in one of them. Kazakh, Russian and English texts were written by me with help from Claude and then read and corrected by me.

| Block (`data-section`) | Content | kk | ru | en | Source / owner |
| --- | --- | --- | --- | --- | --- |
| page metadata | `<title>`, meta description | yes | yes | yes | me |
| navigation, buttons, skip link, footer | labels | yes | yes | yes | me |
| intro | name, one-line role, short summary, initials avatar (SVG) | yes | yes | yes | me; avatar drawn by me in SVG |
| education | KBTU, my major and year, previous high school (name and city only) | yes | yes | yes | me |
| subjects | completed subjects with a short description | yes | yes | yes | me, checked against the course descriptions |
| activities | interests, achievements, extracurricular activities | yes | yes | yes | me |
| projects | project cards with public GitHub links | yes | yes | yes | me; my own public repos, plus my merged commits in benoitc/gunicorn (PR #3663, released in 27.0.1) |
| plans | study and career plans | yes | yes | yes | me |
| contact | form labels, validation messages, public profile links | yes | yes | yes | me |
| privacy | short statement on the main page, full statement on `privacy.html` | yes | yes | yes | me |
| 404 page | message and link home | yes | yes | yes | me |
| icons | small inline SVG icons (menu, arrow) | n/a | n/a | n/a | drawn by me, no third-party icon set |

No photos, certificates, logos of other organisations or third-party images are used. The KBTU name appears as text only.

## Public / private / omitted

| Personal detail | Class | Where |
| --- | --- | --- |
| Full name | public | intro, title |
| University (KBTU), major, year of study | public | education |
| Previous high school (name, city) | public | education |
| Completed subjects (names and descriptions) | public | subjects |
| Interests, achievements, activities | public, only what I am fine to show | activities |
| GitHub profile `fluffy-dev` | public | projects, contact |
| LinkedIn profile `rauanassetov` | public | contact |
| Work experience (roles, companies, dates, short results), copied from my public LinkedIn profile | public | intro, activities |
| Contact address `asetovrauan0@gmail.com` (already public on my GitHub profile) | public | contact block and form target |
| Student ID | public only in the repository name and submission files, because the course requires it; not shown on the site | repo |
| Other personal e-mail addresses | private | not on the site |
| Grades, GPA, transcripts | omitted | - |
| Phone number, home address, date of birth | omitted | - |
| Photos of me, family or friends | omitted | - |
| ID documents, certificates as scans | omitted | - |
| Hosting, GitHub and e-mail passwords | private, never in the repo | password manager |

## Permissions

The site contains no information or photos about other people. Team projects are described by my own part only, without naming teammates. If a teammate is named later, I ask them first and record it here.

## Risk assessment: oversharing, copyright, false claims, bias, account security

| Risk | Example | Control |
| --- | --- | --- |
| Oversharing | Listing grades, phone or the exact school class; a photo with a visible address | Classification table above; grep for phone and address patterns before each push; no photos at all |
| Copyright | Copying text or layout from the reference sites; using an icon pack without a license | Own text and CSS; own SVG icons; every reused component is listed in `LICENSES.md` |
| False claims | AI writes "won olympiad", "fluent in five languages", "3rd-year" without checking | Every personal fact is entered by me; AI text with claims is checked line by line (see `ai/exchange-01.md`, problems found) |
| Bias in generated text | AI makes the text sound boastful in English and stiff or wrong in Kazakh; gendered or stereotyped phrasing | I read all three versions; Kazakh text uses neutral literary forms; no superlatives about myself |
| Account security | Losing the InfinityFree or GitHub account, leaked FTP password in a commit | 2FA on GitHub; unique passwords in a password manager; FTP credentials never stored in the repo; `.gitignore` blocks `.env` and FTP config files |
| Spam | Public address gets spam | The address is not in the HTML source (it is loaded from the content file); it is the same address that is already public on my GitHub profile, so the site adds no new exposure |

## Contact method

The contact block has a form with three fields (name, topic, message). On submit the script checks the fields and opens a prepared `mailto:` link to my public contact address, so the message is sent from the visitor's own mail app. The site itself stores and sends nothing. Next to the form there are links to my public profiles (GitHub and, if I add it, LinkedIn). No phone number and no messenger with my phone number.
