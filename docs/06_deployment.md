# Deployment and launch

Status on 2026-11-30: the site is finished and tested locally; it is **not uploaded yet**. The steps below are the plan. Evidence slots are filled after the upload.

## Hosting platforms (all must use HTTPS)

| Platform | Use | HTTPS |
| --- | --- | --- |
| InfinityFree (free plan) | hosts the static files from `src/` | yes, free SSL certificate issued in the control panel, HTTP is redirected by `.htaccess` |
| GitHub | public source repository `fluffy-dev/tsis01-24B030984` | yes |

No paid hosting or domain is used.

## Deployment steps

1. Create an InfinityFree account (2FA on, unique password in my password manager).
2. Create a hosting account with a free subdomain, for example `24b030984.free.nf` (final name: `[[FACT:SITE_URL]]`).
3. Control panel, SSL Certificates: request a free certificate for the subdomain, wait for the DNS check, install it.
4. Open the File Manager (or FTP with FileZilla, credentials only in FileZilla, never in the repo) and upload the **contents** of `src/` into `htdocs/`, including `.htaccess`. Delete the default `index2.html` that InfinityFree puts there.
5. Open `http://` and check that it redirects to `https://`.
6. Run the checks from "Checks on hosted site" in all three languages on desktop and on a phone.
7. `git tag v1.0 && git push origin v1.0`, write the SHA from `git rev-parse v1.0` into the form.

## Public URL

`https://[[FACT:SITE_URL]]/` (filled after step 2)

## Release tag

`v1.0` (created after the hosted checks pass). Commit SHA: filled from `git rev-parse v1.0`.

## Launch date

Not launched yet.

## Screenshots

Local screenshots of the release candidate (desktop and 375 px, all three languages) are in `docs/evidence/screens/`. Screenshots of the hosted site will be saved as `docs/evidence/live-*.png`.

## Checks on hosted site

| Check | kk | ru | en | Result |
| --- | --- | --- | --- | --- |
| `http://` redirects to `https://`, padlock shown | | | | |
| All eight blocks visible, no missing images or files (DevTools Network, no 404) | | | | |
| Language buttons switch text and `<html lang>` | | | | |
| Kazakh and Cyrillic letters display correctly (UTF-8) | | | | |
| Privacy page and 404 page open, language kept | | | | |
| Contact form shows errors and opens the mail app | | | | |
| Phone (375 px): menu works, no horizontal scrolling | | | | |
| `npm test` against the live URL (`BASE_URL=https://... npm test`) | | | | |

## Hosting limitations

- Free plan has no `mail()`, so the contact form uses `mailto:` (see D-02).
- InfinityFree shows a JavaScript browser check to some automated clients (curl, simple link checkers). Real browsers are not affected.
- Free accounts can be suspended for inactivity or high load; the GitHub repository is the backup of every file.
- Custom `.htaccess` headers depend on `mod_headers` being enabled on the free plan; this is checked on the live site.
