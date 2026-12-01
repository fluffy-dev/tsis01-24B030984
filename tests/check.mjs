// Browser checks for the site (npm test). Runs every check in Chromium and WebKit (NFR-08).
// Usage: node tests/check.mjs [chromium|webkit]     BASE_URL=https://... node tests/check.mjs
// Output: one line per check "PASS|FAIL <browser> <name> [details]", a summary,
// docs/evidence/check-<browser>.txt (check-live-<browser>.txt with BASE_URL), exit code 1 if any check failed.
// Check names start with the acceptance criterion id (AC-01..AC-15); extra checks start with "X-".
//
// Pages: most checks use at(), one reused tab per viewport. The language is always in the URL
// (?lang=xx), so a language saved by an earlier check cannot change the result. Checks about a
// first visit, the saved language, the browser locale or network traffic use fresh(): a new
// browser context with empty storage and cache.
//
// mailto: (AC-12, AC-13): app.js does `location.href = 'mailto:...'`. That is not a network
// request, so page.route() and 'request' never see it. The Navigation API does: an init script
// records every 'navigate' event and cancels non-http(s) ones, so no mail app starts. If the API
// is missing, the form checks fail with a clear message instead of passing silently.
import { chromium, webkit } from 'playwright-core';
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const SRC = join(ROOT, 'src');
const EVIDENCE = join(ROOT, 'docs/evidence');
const LANGS = ['kk', 'ru', 'en'];
const SECTIONS = ['intro', 'education', 'subjects', 'activities', 'projects', 'plans', 'contact', 'privacy'];
const DESKTOP = { width: 1280, height: 800 };
const MOBILE = { width: 375, height: 667 };
const VIEWPORTS = [['1280x800', DESKTOP], ['375x667', MOBILE]];
const MAX_WEIGHT = 200 * 1024;
const MISSING = 'no-such-page/deeper/missing.html'; // must return the 404 page at any depth
const CHROMIUM_ARGS = ['--no-first-run', '--no-default-browser-check', '--use-mock-keychain', '--password-store=basic', '--disable-features=Translate'];
const BROWSERS = {
  chromium: () => chromium.launch({ headless: true, args: CHROMIUM_ARGS }),
  webkit: () => webkit.launch({ headless: true }),
};

// ---------- small helpers ----------

class CheckError extends Error {}
function ok(cond, msg) { if (!cond) throw new CheckError(msg); }
const get = (obj, key) => key.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
const short = (s, n = 60) => (s.length > n ? `${s.slice(0, n)}...` : s);
const leaves = (obj, prefix = '') => (obj !== null && typeof obj === 'object'
  ? Object.entries(obj).flatMap(([k, v]) => leaves(v, prefix ? `${prefix}.${k}` : k))
  : [[prefix, obj]]); // [['a.b.0', value], ...]
const walk = (dir) => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]));

// ---------- test environment ----------

const server = process.env.BASE_URL ? null : await serve(0);
const BASE = process.env.BASE_URL ? process.env.BASE_URL.replace(/\/?$/, '/') : `http://127.0.0.1:${server.address().port}/`;
const ORIGIN = new URL(BASE).origin;
const isForeign = (u) => /^(https?|wss?):/.test(u) && new URL(u).origin !== ORIGIN;
const url = (path = '', params = {}) => {
  const u = new URL(path, BASE);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  return u.href;
};
const PAGES = { index: '', privacy: 'privacy.html', notfound: MISSING };
let fetchText = async (path) => (await fetch(url(path))).text();
// InfinityFree answers plain HTTP clients with a JavaScript bot check (__test cookie),
// so on the live site raw files are read through a headless browser that has passed it.
let fetcher = null;
if (process.env.BASE_URL) {
  fetcher = await chromium.launch({ headless: true, args: CHROMIUM_ARGS });
  const ctx = await fetcher.newContext();
  await (await ctx.newPage()).goto(BASE, { waitUntil: 'networkidle' });
  fetchText = async (path) => (await ctx.request.get(url(path))).text();
}
const DICT = {};
for (const l of LANGS) DICT[l] = JSON.parse(await fetchText(`content/${l}.json`));

// Init script: records each navigation the page starts, cancels non-http(s) ones (mailto:).
function navigationSpy() {
  window.__navs = [];
  window.__hasNavApi = !!window.navigation;
  window.navigation?.addEventListener('navigate', (e) => {
    window.__navs.push(e.destination.url);
    if (!/^https?:/.test(e.destination.url)) e.preventDefault();
  });
}

const allForeign = new Set(); // third-party requests seen during the whole run

async function session(browser, { viewport = DESKTOP, locale = 'en-US' } = {}) {
  const ctx = await browser.newContext({ viewport, locale, reducedMotion: 'reduce' });
  await ctx.addInitScript(navigationSpy);
  const net = { requests: [], responses: [], errors: [] };
  ctx.on('request', (r) => { net.requests.push(r.url()); if (isForeign(r.url())) allForeign.add(r.url()); });
  ctx.on('response', (r) => net.responses.push(r));
  const page = await ctx.newPage();
  page.setDefaultTimeout(10000);
  page.on('pageerror', (e) => net.errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { // the deliberate 404 document is logged as a failed resource by some engines
    if (m.type() === 'error' && !(m.location().url || '').includes('no-such-page')) net.errors.push(`console: ${m.text()}`);
  });
  return { ctx, page, net };
}

// Ready = app.js applied `lang`: <html lang>, the page title from the JSON and all lists rendered.
async function ready(page, lang) {
  await page.waitForFunction(({ lang, meta }) => {
    const p = document.body && document.body.dataset.page;
    return document.documentElement.lang === lang && meta[p] && document.title === meta[p].title
      && [...document.querySelectorAll('[data-list]')].every((l) => l.children.length > 0);
  }, { lang, meta: DICT[lang].meta });
}
async function goto(page, href, lang = 'en') {
  const res = await page.goto(href, { waitUntil: 'load' });
  await ready(page, lang);
  return res;
}
async function clickLang(page, lang) {
  await page.click(`[data-testid="lang-${lang}"]`);
  await ready(page, lang);
}

// Compares every translated element on the page with the dictionary.
async function expectTexts(page, lang) {
  const bad = await page.evaluate((dict) => {
    const get = (k) => k.split('.').reduce((o, p) => (o == null ? undefined : o[p]), dict);
    const strings = (v) => (typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(strings) : []);
    const bad = [];
    const cmp = (what, key, actual) => { if (actual !== get(key)) bad.push(`${what} ${key}="${String(actual).slice(0, 30)}"`); };
    for (const el of document.querySelectorAll('[data-i18n]')) cmp('text', el.dataset.i18n, el.textContent);
    for (const el of document.querySelectorAll('[data-i18n-aria]')) cmp('aria', el.dataset.i18nAria, el.getAttribute('aria-label'));
    for (const el of document.querySelectorAll('[data-i18n-alt]')) cmp('alt', el.dataset.i18nAlt, el.getAttribute('alt'));
    const page = document.body.dataset.page;
    cmp('title', `meta.${page}.title`, document.title);
    cmp('description', `meta.${page}.description`, document.querySelector('meta[name="description"]').content);
    for (const list of document.querySelectorAll('[data-list]')) {
      const hrefs = [...list.querySelectorAll('a[href]')].map((a) => a.getAttribute('href'));
      for (const s of strings(get(list.dataset.list))) {
        const found = /^https?:\/\//.test(s) ? hrefs.includes(s) : list.textContent.includes(s);
        if (!found) bad.push(`list ${list.dataset.list} misses "${s.slice(0, 30)}"`);
      }
    }
    return bad;
  }, DICT[lang]);
  ok(bad.length === 0, `${bad.length} mismatches: ${bad.slice(0, 3).join('; ')}`);
}

// mobile menu
const expanded = (page) => page.getAttribute('[data-testid="menu"]', 'aria-expanded');
async function openMenu(page) {
  await page.click('[data-testid="menu"]');
  ok(await expanded(page) === 'true', 'aria-expanded not true after opening');
  ok(await page.locator('#site-nav').isVisible(), 'navigation not visible after opening');
}
async function expectClosed(page, how) {
  ok(await expanded(page) === 'false', `aria-expanded not false after ${how}`);
  ok(!(await page.locator('#site-nav').isVisible()), `navigation still visible after ${how}`);
}

// Resolves once window.scrollY has not changed for 5 animation frames (the anchor jump is over).
const scrollSettled = (page) => page.evaluate(() => new Promise((done) => {
  let last = NaN;
  let same = 0;
  const tick = () => {
    same = window.scrollY === last ? same + 1 : 0;
    last = window.scrollY;
    if (same >= 5) done(); else requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}));

// contact form: navs() lists the navigations recorded by navigationSpy
const navs = (page) => page.evaluate(() => ({ api: window.__hasNavApi, list: window.__navs.slice() }));
async function submitForm(page, values = {}) { // returns the number of navigations before the submit
  for (const [field, value] of Object.entries(values)) await page.fill(`#f-${field}`, value);
  const before = (await navs(page)).list.length;
  await page.click('#contact-form [type="submit"]');
  return before;
}
async function expectNoMail(page, before) {
  await page.waitForTimeout(200); // proving that something does NOT happen: there is no event to wait for
  const n = await navs(page);
  ok(n.api, 'Navigation API missing, cannot watch for mailto:');
  ok(n.list.length === before, `navigation started: ${n.list.slice(before).join(', ')}`);
}

// ---------- checks ----------

function defineChecks(browser) {
  const checks = [];
  const check = (name, fn) => checks.push({ name, fn });

  const tabs = new Map(); // viewport -> session, reused by all at() checks
  const at = async (path, lang = 'en', viewport = DESKTOP) => {
    if (!tabs.has(viewport)) tabs.set(viewport, session(browser, { viewport }));
    const s = await tabs.get(viewport);
    for (const list of Object.values(s.net)) list.length = 0; // each check sees only its own traffic
    return { ...s, res: await goto(s.page, url(path, { lang }), lang) };
  };
  const fresh = async (opts, fn) => {
    const s = await session(browser, opts);
    try { return await fn(s); } finally { await s.ctx.close(); }
  };
  checks.close = async () => { for (const s of tabs.values()) await (await s).ctx.close(); };

  // --- AC-01 intro visible without scrolling (first visit) ---
  for (const [label, viewport] of VIEWPORTS) {
    check(`AC-01 intro with name in h1 visible without scrolling at ${label}`, () => fresh({ viewport }, async ({ page }) => {
      await goto(page, url());
      const h1 = page.locator('[data-section="intro"] h1');
      ok(await h1.count() === 1, 'intro block has no h1');
      ok((await h1.textContent()) === DICT.en.intro.name, `h1 is "${await h1.textContent()}"`);
      const box = await h1.boundingBox();
      const scrollY = await page.evaluate(() => window.scrollY);
      ok(scrollY === 0, `page is scrolled to ${scrollY}`);
      ok(box && box.y >= 0 && box.y + box.height <= viewport.height && await h1.isVisible(), `h1 box ${JSON.stringify(box)} not visible in viewport`);
      return `h1 at y=${Math.round(box.y)}..${Math.round(box.y + box.height)}`;
    }));
  }

  // --- AC-02 switching to Kazakh (FR-04: the same for RU and EN) ---
  for (const [lang, start] of [['kk', 'en'], ['ru', 'en'], ['en', 'kk']]) {
    check(`${lang === 'kk' ? 'AC-02' : 'X-FR-04'} ${lang} switch from ${start}: html lang, title and every translated element from ${lang}.json`, async () => {
      const { page } = await at('', start);
      const path = new URL(page.url()).pathname;
      await page.evaluate(() => { window.__sameDocument = true; }); // gone if the page reloads
      await clickLang(page, lang); // waits for html lang and title
      if (lang !== 'en') ok(DICT[lang].meta.index.title !== DICT.en.meta.index.title, 'title same as English');
      await expectTexts(page, lang);
      ok(await page.evaluate(() => window.__sameDocument === true), 'page reloaded');
      ok(new URL(page.url()).pathname === path, 'URL path changed');
      return `${await page.locator('[data-i18n]').count()} elements, no reload`;
    });
  }

  check('AC-03 after KK only the KK button has aria-pressed=true', async () => {
    const { page } = await at('', 'en');
    await clickLang(page, 'kk');
    const pressed = (await page.$$eval('[data-lang]', (bs) => bs.map((b) => `${b.dataset.lang}=${b.getAttribute('aria-pressed')}`))).join(',');
    ok(pressed === 'kk=true,ru=false,en=false', pressed);
    return pressed;
  });

  // --- AC-04, AC-05 saved choice (storage must start empty) ---
  check('AC-04 RU chosen on main page: privacy page opens in Russian', () => fresh({}, async ({ page }) => {
    await goto(page, url());
    await clickLang(page, 'ru');
    await goto(page, url('privacy.html'), 'ru'); // plain URL, no ?lang
    await expectTexts(page, 'ru');
    return 'html lang=ru';
  }));
  check('AC-04 RU chosen on main page: reload and plain main URL stay Russian', () => fresh({}, async ({ page }) => {
    await goto(page, url());
    await clickLang(page, 'ru');
    await page.reload({ waitUntil: 'load' });
    await ready(page, 'ru');
    await goto(page, url(), 'ru');
    const saved = await page.evaluate(() => localStorage.getItem('lang'));
    ok(saved === 'ru', `localStorage lang=${saved}`);
    return 'reload and / both ru';
  }));
  check('AC-05 saved RU, link with ?lang=en opens English', () => fresh({}, async ({ page }) => {
    await goto(page, url());
    await clickLang(page, 'ru');
    await goto(page, url('', { lang: 'en' }), 'en');
    await goto(page, url('privacy.html', { lang: 'en' }), 'en');
    await expectTexts(page, 'en');
    return 'index and privacy in en';
  }));

  // --- AC-06 (NFR-01 for the other pages) 375 px: no horizontal scroll, menu button visible ---
  for (const [pageName, path] of Object.entries(PAGES)) {
    check(`${pageName === 'index' ? 'AC-06' : 'X-NFR-01'} ${pageName} at 375px in kk/ru/en: no horizontal scroll, menu button visible`, async () => {
      const out = [];
      for (const lang of LANGS) {
        const { page } = await at(path, lang, MOBILE);
        const m = await page.evaluate(() => ({ sw: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth), iw: window.innerWidth }));
        ok(m.sw <= m.iw, `${lang}: scrollWidth ${m.sw} > innerWidth ${m.iw}`);
        ok(await page.locator('[data-testid="menu"]').isVisible(), `${lang}: menu button not visible`);
        out.push(`${lang} ${m.sw}<=${m.iw}`);
      }
      return out.join(', ');
    });
  }

  // --- AC-07 mobile menu closes after a link and after Esc ---
  check('AC-07 open menu, tap a link: menu closes, aria-expanded=false', async () => {
    const { page } = await at('', 'en', MOBILE);
    await openMenu(page);
    await page.click('#site-nav a[href="#projects"]');
    await expectClosed(page, 'link');
    ok(new URL(page.url()).hash === '#projects', `hash is "${new URL(page.url()).hash}"`);
    return 'closed, went to #projects';
  });
  check('AC-07 open menu, press Esc: menu closes, aria-expanded=false, focus on menu button', async () => {
    const { page } = await at('', 'en', MOBILE);
    await openMenu(page);
    await page.keyboard.press('Escape');
    await expectClosed(page, 'Esc');
    ok(await page.evaluate(() => document.activeElement?.dataset.testid) === 'menu', 'focus not on the menu button');
    return 'closed';
  });

  // --- AC-08 education, AC-09 subjects ---
  check('AC-08 education names KBTU, major and school in kk/ru/en, no grades or documents', async () => {
    for (const lang of LANGS) {
      const { page } = await at('', lang);
      const block = page.locator('[data-section="education"]');
      const items = await block.locator('li').evaluateAll((lis) => lis.map((li) => ({
        name: li.querySelector('h3')?.textContent.trim() || '', detail: li.querySelector('h3 + p')?.textContent.trim() || '' })));
      const json = DICT[lang].education.items;
      ok(items.length >= 2 && items.length === json.length, `${lang}: ${items.length} entries (need university and school)`);
      ok(/KBTU|ҚБТУ|КБТУ/.test(items[0].name), `${lang}: first entry "${items[0].name}" does not name KBTU`);
      ok(items[0].detail === json[0].detail && items[0].detail.length > 0, `${lang}: university detail (major) missing`);
      ok(items[1].name.length > 0 && items[1].name === json[1].name, `${lang}: school name missing`);
      const grades = (await block.textContent()).match(/\bGPA\b|\bgrades?\b|оценк|балл|бағалар|transcript|аттестат|диплом\s*№/i);
      ok(!grades, `${lang}: looks like grades/documents: "${grades?.[0]}"`);
      ok(await block.locator('a, img').count() === 0, `${lang}: education block contains links or images`);
    }
    return 'university + school entries in all languages';
  });
  check('AC-09 every subject has a name and a description in kk/ru/en', async () => {
    for (const lang of LANGS) {
      const { page } = await at('', lang);
      const shown = await page.$$eval('[data-section="subjects"] [data-list] > li', (lis) => lis.map((li) => [li.querySelector('h3')?.textContent || '', li.querySelector('p')?.textContent || '']));
      const json = DICT[lang].subjects.items;
      ok(shown.length > 0 && shown.length === json.length, `${lang}: ${shown.length} subjects shown, ${json.length} in json`);
      shown.forEach(([name, desc], i) => {
        ok(name.trim() && desc.trim(), `${lang}: subject ${i + 1} has empty name or description`);
        ok(name === json[i].name && desc === json[i].desc, `${lang}: subject ${i + 1} differs from ${lang}.json`);
      });
    }
    return `${DICT.en.subjects.items.length} subjects x 3 languages`;
  });

  // --- AC-10 external links, AC-11 link check ---
  check('AC-10 external links: https, target=_blank, rel=noopener noreferrer (all pages)', async () => {
    let n = 0;
    for (const path of Object.values(PAGES)) {
      const { page } = await at(path);
      const where = path || '/';
      for (const a of await page.$$eval('a', (as) => as.map((a) => ({ href: a.getAttribute('href'), abs: a.href, target: a.target, rel: a.rel.split(/\s+/), text: a.textContent.trim() })))) {
        const external = a.href && /^[a-z]+:/i.test(a.href) && !a.href.startsWith('mailto:') && new URL(a.abs).origin !== ORIGIN;
        if (!external && a.target !== '_blank') continue;
        n++;
        ok(a.href && a.href.startsWith('https://'), `${where}: "${short(a.text, 30)}" href=${a.href} is not https`);
        ok(a.target === '_blank', `${where}: ${a.href} has no target=_blank`);
        ok(a.rel.includes('noopener') && a.rel.includes('noreferrer'), `${where}: ${a.href} rel="${a.rel.join(' ')}"`);
      }
    }
    const cards = DICT.en.projects.items.length;
    const { page } = await at('');
    ok(await page.locator('[data-section="projects"] .card a[href^="https://"]').count() === cards, 'not every project card has an https link');
    return `${n} external links, ${cards} project cards`;
  });
  check('AC-11 every internal link, image, script, style and JSON file returns 200', async () => {
    const found = new Set();
    let s;
    for (const path of Object.values(PAGES)) {
      for (const lang of LANGS) {
        s = await at(path, lang);
        for (const u of await s.page.$$eval('a[href], link[href], script[src], img[src]', (es) => es.map((e) => e.href || e.src))) found.add(u);
        for (const r of s.net.responses) found.add(r.url()); // also fetch()ed JSON files
      }
    }
    const internal = [...new Set([...found].filter((u) => /^https?:/.test(u) && !isForeign(u) && !u.includes('no-such-page')).map((u) => u.split('#')[0]))];
    const bad = [];
    for (const u of internal) {
      const res = await s.ctx.request.get(u, { maxRedirects: 5 });
      if (res.status() !== 200) bad.push(`${res.status()} ${u.replace(ORIGIN, '')}`);
    }
    ok(bad.length === 0, bad.join(', '));
    return `${internal.length} URLs`;
  });

  // --- AC-12 form validation, FR-12 errors follow the language ---
  for (const lang of LANGS) {
    check(`AC-12 empty form in ${lang}: 3 errors from ${lang}.json, no mail link opens`, async () => {
      const { page } = await at('', lang);
      const before = page.url();
      const n0 = await submitForm(page);
      for (const f of ['name', 'topic', 'message']) {
        const err = page.locator(`#f-${f}-error`);
        ok(await err.isVisible(), `${f}: error not visible`);
        ok(await err.textContent() === DICT[lang].contact.errors[f], `${f}: error "${await err.textContent()}" is not contact.errors.${f}`);
        ok(await page.getAttribute(`#contact-form [name="${f}"]`, 'aria-invalid') === 'true', `${f}: aria-invalid not set`);
      }
      await expectNoMail(page, n0);
      ok(page.url() === before, `URL changed to ${page.url()}`);
      ok(await page.evaluate(() => document.activeElement?.name) === 'name', 'focus not on the first invalid field');
      return '3 errors, no navigation';
    });
  }
  check('AC-12 too short name only: only the name error, no mail link opens', async () => {
    const { page } = await at('', 'en');
    const n0 = await submitForm(page, { name: ' A ', topic: 'Hello', message: '0123456789' });
    ok(await page.locator('#f-name-error').isVisible(), 'name error not visible');
    ok(!(await page.locator('#f-topic-error').isVisible()) && !(await page.locator('#f-message-error').isVisible()), 'error shown for a valid field');
    await expectNoMail(page, n0);
    return 'name error only';
  });
  check('X-FR-12 form errors follow a language switch', async () => {
    const { page } = await at('', 'en');
    await submitForm(page);
    await clickLang(page, 'kk');
    const text = await page.textContent('#f-topic-error');
    ok(text === DICT.kk.contact.errors.topic, `topic error "${text}" after switching to kk`);
    return 'errors in kk';
  });

  // --- AC-13 valid form → mailto: ---
  const samples = {
    en: { name: 'Ann Lee', topic: 'Hi & bye? 100% + more', message: 'Hello Rauan,\nline two: a=b&c=d #tag' },
    ru: { name: 'Анна Ли', topic: 'Вопрос о проекте', message: 'Здравствуйте! Тест: ё, ә, ү, «кавычки».' },
  };
  for (const [lang, v] of Object.entries(samples)) {
    check(`AC-13 valid form in ${lang}: mailto: link with encoded subject and body`, async () => {
      const { page } = await at('', lang);
      const n0 = await submitForm(page, v);
      await page.waitForFunction((n) => window.__navs.length > n, n0, { timeout: 3000 }).catch(() => {});
      const n = await navs(page);
      ok(n.api, 'Navigation API missing, cannot catch the mailto: navigation');
      const href = n.list.slice(n0).find((u) => u.startsWith('mailto:'));
      ok(href, `no mailto: navigation (saw: ${n.list.slice(n0).join(', ') || 'nothing'})`);
      const [addr, query = ''] = href.slice('mailto:'.length).split('?');
      const c = DICT[lang].contact;
      ok(decodeURIComponent(addr) === c.email, `address "${addr}" is not contact.email`);
      const params = Object.fromEntries(query.split('&').map((p) => p.split('=')));
      ok(Object.keys(params).sort().join() === 'body,subject', `query parts: ${Object.keys(params).join()}`);
      for (const [k, raw] of Object.entries(params)) ok(/^[A-Za-z0-9\-_.!~*'()%]*$/.test(raw), `${k} is not URI-encoded: ${short(raw)}`);
      const subject = decodeURIComponent(params.subject);
      ok(subject === v.topic, `subject "${subject}"`);
      // app.js sends CRLF line breaks (RFC 6068), the typed text has "\n": compare line breaks loosely
      const body = decodeURIComponent(params.body);
      const expected = `${c.mailFrom}: ${v.name}\n\n${v.message}`;
      ok(body.replace(/\r\n/g, '\n') === expected, `body ${JSON.stringify(short(body))} != ${JSON.stringify(short(expected))}`);
      ok(await page.locator('#contact-status').isVisible(), 'no status message after sending');
      ok(await page.textContent('#contact-status') === c.opened, 'status message is not contact.opened');
      ok(page.url().startsWith(ORIGIN), 'page left the site');
      return short(href, 70);
    });
  }

  // --- AC-14 privacy link from every page in the current language ---
  const privacyLinks = { index: '[data-section="privacy"] a[href$="privacy.html"]', privacy: '#site-nav a[href$="privacy.html"]', notfound: 'footer a[href$="privacy.html"]' };
  for (const [pageName, sel] of Object.entries(privacyLinks)) {
    check(`AC-14 privacy link from ${pageName} after choosing RU shows the statement in Russian`, async () => {
      const { page } = await at(PAGES[pageName], 'en');
      await clickLang(page, 'ru');
      await Promise.all([page.waitForEvent('load'), page.click(sel)]);
      await ready(page, 'ru');
      ok(await page.evaluate(() => document.body.dataset.page) === 'privacy', `opened ${page.url()}`);
      const points = await page.$$eval('[data-list="privacy.points"] li', (lis) => lis.map((li) => li.textContent));
      ok(points.join('|') === DICT.ru.privacy.points.join('|'), 'privacy points differ from ru.json');
      await expectTexts(page, 'ru');
      return `${points.length} points in ru`;
    });
  }

  // --- AC-15 no third-party requests (empty cache, so every file is really requested) ---
  check('AC-15 main page, language switches and other pages make no third-party requests', () => fresh({}, async ({ page, net }) => {
    await goto(page, url());
    for (const lang of LANGS) await clickLang(page, lang);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await goto(page, url('privacy.html'));
    await goto(page, url(MISSING));
    await page.waitForLoadState('networkidle'); // late requests count too
    const foreign = net.requests.filter(isForeign);
    ok(foreign.length === 0, foreign.join(', '));
    return `${net.requests.length} requests, all to ${ORIGIN}`;
  }));

  // --- X- guide rules on every page ---
  for (const [pageName, path] of Object.entries(PAGES)) {
    check(`X-guide ${pageName}: lang-kk/ru/en buttons change html lang`, async () => {
      const { page } = await at(path);
      for (const lang of LANGS) {
        ok(await page.locator(`[data-testid="lang-${lang}"]`).count() === 1, `no lang-${lang} button`);
        await clickLang(page, lang);
      }
      return 'kk, ru, en';
    });
    check(`X-guide ${pageName}: meta charset utf-8, viewport meta, non-empty title, one h1`, async () => {
      ok(/^[\s\S]{0,1024}<meta charset="utf-8">/i.test(await fetchText(path)), 'no <meta charset="utf-8"> in the first 1024 bytes');
      const { page } = await at(path);
      ok(await page.evaluate(() => document.characterSet) === 'UTF-8', 'document.characterSet is not UTF-8');
      const vp = await page.getAttribute('meta[name="viewport"]', 'content');
      ok(vp && vp.includes('width=device-width'), `viewport meta "${vp}"`);
      ok((await page.title()).trim().length > 0, 'empty title');
      ok(await page.locator('h1').count() === 1, `${await page.locator('h1').count()} h1 elements`);
      return `title "${await page.title()}"`;
    });
    check(`X-guide ${pageName}: every img has alt`, async () => {
      const { page } = await at(path);
      const imgs = await page.$$eval('img', (is) => is.map((i) => ({ src: i.getAttribute('src'), alt: i.getAttribute('alt') })));
      const missing = imgs.filter((i) => i.alt === null);
      ok(missing.length === 0, `no alt: ${missing.map((i) => i.src).join(', ')}`);
      return `${imgs.length} img`;
    });
    check(`X-guide ${pageName}: menu button data-testid="menu" visible at 375px`, async () => {
      const { page } = await at(path, 'en', MOBILE);
      ok(await page.locator('[data-testid="menu"]').isVisible(), 'menu button not visible');
      return 'visible';
    });
    check(`X-${pageName}: no JavaScript errors in kk/ru/en`, async () => {
      const { page, net } = await at(path);
      for (const lang of LANGS) await clickLang(page, lang);
      ok(net.errors.length === 0, net.errors.slice(0, 3).join('; '));
      return 'none';
    });
  }
  check('X-guide index: all 8 data-section blocks present', async () => {
    const { page } = await at('');
    const have = await page.$$eval('[data-section]', (es) => es.map((e) => e.dataset.section));
    const navTargets = await page.$$eval('#site-nav a', (as) => as.map((a) => a.getAttribute('href')));
    const missing = SECTIONS.filter((s) => !have.includes(s));
    const unreachable = SECTIONS.filter((s) => !navTargets.includes(`#${s}`));
    ok(missing.length === 0, `missing: ${missing.join(', ')}`);
    ok(unreachable.length === 0, `not in navigation: ${unreachable.join(', ')}`);
    return SECTIONS.join(', ');
  });

  // --- X-NFR-03 every block one click away: the anchor jump must not hide the h2 under the sticky
  // header. Starts in kk from the URL, then switches to ru and en with the buttons, because the
  // header height changes with the language and the next jump must use the new height.
  check('X-NFR-03 anchor jump keeps the h2 below the sticky header', async () => {
    const out = [];
    for (const [label, viewport] of VIEWPORTS) {
      const { page } = await at('', 'kk', viewport);
      let minGap = Infinity;
      for (const lang of LANGS) {
        if (lang !== 'kk') await clickLang(page, lang);
        for (const id of ['education', 'projects', 'contact']) {
          if (viewport === MOBILE) await openMenu(page);
          await page.click(`#site-nav a[href="#${id}"]`);
          await page.waitForFunction((id) => location.hash === `#${id}`, id);
          await scrollSettled(page);
          const { h2, header } = await page.evaluate((id) => ({
            h2: document.querySelector(`#${id} h2`).getBoundingClientRect().top,
            header: document.querySelector('.site-header').getBoundingClientRect().bottom,
          }), id);
          ok(h2 >= header, `${label} ${lang} #${id}: h2 top ${h2.toFixed(1)} < header bottom ${header.toFixed(1)}`);
          minGap = Math.min(minGap, h2 - header);
        }
      }
      out.push(`${label} min gap ${Math.round(minGap)}px`);
    }
    return `3 sections x kk/ru/en, ${out.join(', ')}`;
  });

  // --- X-FR-05 language from the browser locale ---
  check('X-FR-05 browser language ru-RU opens Russian and is not saved', () => fresh({ locale: 'ru-RU' }, async ({ page }) => {
    await goto(page, url(), 'ru');
    const saved = await page.evaluate(() => localStorage.getItem('lang'));
    ok(saved === null, `guessed language was saved: ${saved}`);
    ok(!new URL(page.url()).searchParams.has('lang'), 'guessed language added to the URL');
    return 'ru, nothing saved';
  }));
  check('X-FR-05 unsupported browser language de-DE falls back to English', () => fresh({ locale: 'de-DE' }, async ({ page }) => {
    await goto(page, url(), 'en');
    return 'en';
  }));

  check('X-FR-14 unknown URL returns status 404 with the 404 page and its files', async () => {
    const { page, res } = await at(MISSING);
    ok(res.status() === 404, `status ${res.status()}`);
    ok(await page.evaluate(() => document.body.dataset.page) === 'notfound', 'not the 404 page');
    ok(await page.evaluate(() => getComputedStyle(document.body).backgroundColor) !== 'rgba(0, 0, 0, 0)', 'style.css not applied');
    ok(await page.locator('main a[href="/"]').count() === 1, 'no link back to the main page');
    return 'status 404, styled, link home';
  });

  check('X-NFR-06 main page with all its files (3 languages) is under 200 KB', () => fresh({}, async ({ page, net }) => {
    await goto(page, url());
    for (const lang of LANGS) await clickLang(page, lang);
    let total = 0;
    for (const r of net.responses) total += await r.body().then((b) => b.length).catch(() => Number(r.headers()['content-length'] || 0));
    ok(total < MAX_WEIGHT, `${(total / 1024).toFixed(1)} KB`);
    return `${(total / 1024).toFixed(1)} KB in ${net.responses.length} responses`;
  }));

  // --- X- static checks (same in both browsers, kept per browser so each evidence file is complete) ---
  check('X-NFR-07 kk.json, ru.json and en.json have exactly the same keys', async () => {
    const keys = Object.fromEntries(LANGS.map((l) => [l, leaves(DICT[l]).map(([k]) => k)]));
    for (const a of LANGS) for (const b of LANGS) {
      const extra = keys[a].filter((k) => !keys[b].includes(k));
      ok(extra.length === 0, `${a} has, ${b} lacks: ${extra.slice(0, 4).join(', ')}`);
    }
    for (const l of LANGS) {
      const empty = leaves(DICT[l]).filter(([, v]) => typeof v !== 'string' || v.trim() === '').map(([k]) => k);
      ok(empty.length === 0, `${l}: empty or non-string values: ${empty.slice(0, 4).join(', ')}`);
    }
    return `${keys.en.length} keys each`;
  });
  check('X-NFR-07 every data-i18n / data-list key in the HTML and app.js exists in all JSON files', async () => {
    const used = new Map(); // key -> expected type
    for (const path of Object.values(PAGES)) {
      const html = await fetchText(path);
      for (const m of html.matchAll(/data-i18n(?:-aria|-alt)?="([^"]+)"/g)) used.set(m[1], 'string');
      for (const m of html.matchAll(/data-list="([^"]+)"/g)) used.set(m[1], 'array');
    }
    for (const m of (await fetchText('js/app.js')).matchAll(/'([a-z]+(?:\.[a-zA-Z]+)+)'/g)) used.set(m[1], 'string');
    for (const f of ['name', 'topic', 'message']) used.set(`contact.errors.${f}`, 'string');
    for (const p of Object.keys(PAGES)) { used.set(`meta.${p}.title`, 'string'); used.set(`meta.${p}.description`, 'string'); }
    const missing = LANGS.flatMap((l) => [...used].filter(([k, type]) => {
      const v = get(DICT[l], k);
      return type === 'array' ? !Array.isArray(v) : typeof v !== 'string';
    }).map(([k]) => `${l}:${k}`));
    ok(missing.length === 0, missing.slice(0, 6).join(', '));
    return `${used.size} keys`;
  });
  check('X-no "http://" in src/ files (except the SVG xmlns namespace)', async () => {
    const files = walk(SRC);
    const hits = files.filter((f) => readFileSync(f, 'utf8').replaceAll('xmlns="http://www.w3.org/2000/svg"', '').includes('http://'));
    ok(hits.length === 0, hits.map((f) => relative(ROOT, f)).join(', '));
    return `${files.length} files scanned`;
  });
  // must stay the last check: it sums up the requests of all checks above
  check('X-AC-15 no third-party request during the whole run', async () => {
    ok(allForeign.size === 0, [...allForeign].slice(0, 5).join(', '));
    return 'none';
  });

  return checks;
}

// ---------- runner ----------

async function runBrowser(name) {
  const lines = [];
  const log = (s) => { lines.push(s); console.log(s); };
  let browser;
  try {
    browser = await BROWSERS[name]();
  } catch (e) {
    log(`FAIL ${name} X-launch ${e.message.split('\n')[0]}`);
    return { lines, failed: 1 };
  }
  lines.push(`# npm test: ${name} ${browser.version()}, ${BASE}, ${new Date().toISOString()}`);
  const checks = defineChecks(browser);
  let failed = 0;
  for (const { name: checkName, fn } of checks) {
    try {
      const details = await fn();
      log(`PASS ${name} ${checkName}${details ? ` [${details}]` : ''}`);
    } catch (e) {
      failed++;
      log(`FAIL ${name} ${checkName} [${e instanceof CheckError ? e.message : `${e.name}: ${e.message.split('\n')[0]}`}]`);
    }
  }
  await checks.close();
  await browser.close();
  const facts = new Set(LANGS.flatMap((l) => leaves(DICT[l]).flatMap(([, s]) => String(s).match(/\[\[FACT:[A-Z0-9_]+\]\]/g) || [])));
  if (facts.size) log(`note ${name}: ${facts.size} [[FACT:...]] placeholders still in the content (expected until release, see npm run facts)`);
  log(`${failed ? 'FAIL' : 'PASS'} ${name}: ${checks.length - failed} passed, ${failed} failed, ${checks.length} checks`);
  return { lines, failed };
}

const names = process.argv[2] ? [process.argv[2]] : Object.keys(BROWSERS);
let totalFailed = 0;
mkdirSync(EVIDENCE, { recursive: true });
for (const name of names) {
  if (!BROWSERS[name]) { console.error(`unknown browser ${name}`); process.exitCode = 2; break; }
  allForeign.clear();
  const { lines, failed } = await runBrowser(name);
  totalFailed += failed;
  // live runs get their own file so the local evidence is kept
  writeFileSync(join(EVIDENCE, `check-${process.env.BASE_URL ? 'live-' : ''}${name}.txt`), `${lines.join('\n')}\n`);
}
server?.close();
await fetcher?.close();
console.log(totalFailed ? `\n${totalFailed} check(s) failed` : '\nall checks passed');
if (totalFailed) process.exitCode = 1;
