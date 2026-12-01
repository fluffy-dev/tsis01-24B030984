// Hosting checks that only make sense on the deployed site (06_deployment.md, "Checks on hosted site").
// Usage: node tests/live.mjs https://site/   -> prints a report; save it to docs/evidence/live-checks.txt
import { chromium } from 'playwright-core';

const BASE = (process.argv[2] || '').replace(/\/?$/, '/');
if (!BASE.startsWith('https://')) { console.error('usage: node tests/live.mjs https://site/'); process.exit(2); }
const host = new URL(BASE).host;
const out = [];
const log = (ok, name, detail = '') => out.push(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` [${detail}]` : ''}`);

const browser = await chromium.launch({ headless: true, args: ['--no-first-run', '--no-default-browser-check', '--use-mock-keychain', '--password-store=basic', '--disable-features=Translate'] });
const ctx = await browser.newContext({ reducedMotion: 'reduce' });
const page = await ctx.newPage();
const chain = [];
page.on('response', (r) => { if (r.request().isNavigationRequest()) chain.push(`${r.status()} ${r.url()}`); });

// 1. first visit over plain http: redirect to https, bot check, final page
await page.goto(`http://${host}/`, { waitUntil: 'networkidle' });
await page.waitForFunction(() => document.querySelector('[data-section="intro"]') && document.title.length > 0);
log(page.url().startsWith('https://'), 'http:// ends on https://', `navigation chain: ${chain.join(' -> ')}; final URL ${page.url()}`);
log(true, 'first-visit query added by the host', new URL(page.url()).searchParams.has('i') ? 'final URL has ?i=1 (InfinityFree bot check)' : 'no ?i=1');

// 2. certificate: the https navigation succeeded without ignoreHTTPSErrors
const main = await page.goto(BASE, { waitUntil: 'networkidle' });
const details = await main.securityDetails();
log(!!details, 'valid TLS certificate accepted by Chromium', details ? `issuer ${details.issuer}, subject ${details.subjectName}, valid to ${new Date(details.validTo * 1000).toISOString().slice(0, 10)}, ${details.protocol}` : 'no security details');

// 3. headers from .htaccess
const h = main.headers();
for (const k of ['content-security-policy', 'x-content-type-options', 'referrer-policy', 'x-frame-options', 'strict-transport-security'])
  log(!!h[k], `header ${k}`, h[k] || 'missing');
log(/charset=utf-8/i.test(h['content-type'] || ''), 'content-type declares UTF-8', h['content-type'] || 'missing');

// 4. cookies vs privacy text
const cookies = await ctx.cookies();
log(cookies.every((c) => c.name === '__test'), 'only the hosting cookie is set', cookies.map((c) => `${c.name} (domain ${c.domain}, expires ${c.expires > 0 ? new Date(c.expires * 1000).toISOString().slice(0, 10) : 'session'})`).join(', ') || 'no cookies');
for (const lang of ['kk', 'ru', 'en']) {
  await page.goto(`${BASE}privacy.html?lang=${lang}`, { waitUntil: 'networkidle' });
  await page.waitForFunction((l) => document.documentElement.lang === l, lang);
  const text = await page.locator('main').innerText();
  log(text.includes('__test'), `privacy page (${lang}) discloses the __test cookie`);
}

// 5. Kazakh and Cyrillic letters arrive intact (UTF-8 end to end)
await page.goto(`${BASE}?lang=kk`, { waitUntil: 'networkidle' });
await page.waitForFunction(() => document.documentElement.lang === 'kk');
const kk = await page.locator('main').innerText();
const letters = [...'әғқңөұүһі'].filter((c) => kk.toLowerCase().includes(c));
log(letters.length >= 7 && !kk.includes('�') && !/Ã|Ð/.test(kk), 'Kazakh letters render (no mojibake)', `found ${letters.join(' ')}`);

// 6. 404 for an unknown path
const nf = await page.goto(`${BASE}no-such-page-${Date.now()}`, { waitUntil: 'networkidle' });
log(nf.status() === 404 && (await page.locator('[data-testid="lang-kk"]').count()) === 1, 'unknown URL gives the custom 404 page', `status ${nf.status()}`);

await browser.close();
console.log(`# live checks ${BASE} ${new Date().toISOString()} (Chromium headless)\n${out.join('\n')}`);
process.exitCode = out.some((l) => l.startsWith('FAIL')) ? 1 : 0;
