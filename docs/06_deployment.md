# Deployment and launch

## Hosting platforms (all must use HTTPS)

| Platform | Use | HTTPS |
| --- | --- | --- |
| InfinityFree (free plan) | hosts the static files from `src/` at `https://rauan-assetov-kbtu.xo.je/` | yes: valid certificate (subject `xo.je`, issuer YE2, valid to 2027-02-17, TLS 1.3); `http://` ends on `https://` |
| GitHub | public source repository `fluffy-dev/tsis01-24B030984` | yes |

No paid hosting or domain is used.

## Deployment steps (done on 2026-12-01)

1. Created an InfinityFree account and a hosting account with the free subdomain `rauan-assetov-kbtu.xo.je`. The control panel warns that a new domain can take up to 72 hours to resolve everywhere; for me it opened the same day.
2. Uploaded the **contents** of `src/` (10 files, including `.htaccess`) into `htdocs/` with `curl` over FTP with explicit TLS (`--ssl`), so the password never travelled in clear text. The FTP password is not stored in the repository or in any document.
3. `privacy.html` failed once with a curl transfer error; the second attempt worked. All 10 files were then listed in `htdocs/`.
4. Deleted the host's default `index2.html`.
5. Checked the site in a headless browser (below). Plain `curl` against the site gets an empty reply because of the host's bot protection, so every check uses a real browser engine.
6. On 2026-12-05: `git tag v1.0 && git push origin v1.0`; the SHA from `git rev-parse v1.0` goes into the form.

## Public URL

https://rauan-assetov-kbtu.xo.je/

## Release tag

`v1.0` was created on 2026-12-05 after the classmate test and the final review of the evidence.

## Launch date

2026-12-01

## Screenshots

Hosted site, desktop (1280 px) and mobile (375 px) in all three languages: `docs/evidence/live-screens/` (`desktop-kk.png`, `desktop-ru.png`, `desktop-en.png`, `mobile-kk.png`, `mobile-ru.png`, `mobile-en.png`).

![Live site, desktop, Kazakh](evidence/live-screens/desktop-kk-top.png)

![Live site, mobile, Russian](evidence/live-screens/mobile-ru.png)

## Checks on hosted site

Evidence: `docs/evidence/check-live-chromium.txt`, `docs/evidence/check-live-webkit.txt` (full suite with `BASE_URL`), `docs/evidence/live-checks.txt` (`npm run live -- https://rauan-assetov-kbtu.xo.je`).

| Check | kk | ru | en | Result |
| --- | --- | --- | --- | --- |
| `http://` ends on `https://`, certificate valid | n/a | n/a | n/a | PASS (chain: 200 bot check → 301 → 200 https) |
| All eight blocks, no missing files (every internal URL 200) | yes | yes | yes | PASS (AC-11, 15 URLs) |
| Language buttons switch text, title and `<html lang>` | yes | yes | yes | PASS (AC-02, X-FR-04) |
| Kazakh and Cyrillic letters display correctly (UTF-8) | yes | yes | n/a | PASS (`text/html; charset=UTF-8`, ә ғ қ ң ө ұ ү і found, no mojibake) |
| Privacy page and 404 page open, language kept | yes | yes | yes | PASS (AC-04, AC-14, X-FR-14 status 404) |
| Contact form shows errors and builds the `mailto:` link | yes | yes | yes | PASS (AC-12, AC-13) |
| 375 px: menu works, no horizontal scrolling | yes | yes | yes | PASS (AC-06, AC-07) |
| Security headers from `.htaccess` (CSP, nosniff, Referrer-Policy, X-Frame-Options, HSTS) | n/a | n/a | n/a | PASS, all five present |
| Cookies vs privacy text | yes | yes | yes | only `__test` (host bot check) is set; the privacy page discloses it in all three languages |
| `npm test` against the live URL, Chromium and WebKit | | | | PASS, 54/54 in each browser |

## Hosting limitations

- **Bot protection:** on the first visit InfinityFree serves a small JavaScript page (`/aes.js`) that sets a `__test` cookie (6 hours) and reloads the page with `?i=1` added to the URL. This happens before my `.htaccess`, so the very first `http://` response is that page with status 200, and the redirect to `https://` follows right after. Visitors with JavaScript do not notice it; clients without JavaScript (curl, simple link checkers, some crawlers) get an empty reply.
- **Cookie:** my site sets no cookies, but the host's `__test` cookie exists. The privacy statement says so (review finding F-01).
- **No `mail()`** on the free plan, so the contact form uses `mailto:` (D-02).
- **DNS:** a new InfinityFree domain may need up to 72 hours to resolve worldwide.
- **Uploads:** one FTP transfer failed and had to be repeated; after each upload I check the file list and run `npm test` with `BASE_URL`.
- **Rate limit:** on 2026-12-02, after I added the LinkedIn link and re-uploaded `index.html` and `content/*.json`, I ran the full suite twice in a row (Chromium, then WebKit). Chromium passed 54/54. WebKit passed 17 checks and then every page load got `429 Too Many Requests - Scanner activity detected` from the host; a separate probe confirmed the 429 after about 13 quick loads. The site was fine, the host blocked my IP for a while. Evidence: `docs/evidence/check-live-webkit-429-2026-12-02.txt`. Lesson: run live checks one browser at a time with pauses, not back to back.
- **HSTS** is sent with `max-age=86400` (1 day) on purpose; I raise it only after the certificate has renewed once without problems.
- Free accounts can be suspended for inactivity or high load; the GitHub repository is the backup of every file.
