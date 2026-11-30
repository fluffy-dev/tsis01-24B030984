// Browser checks for the site (npm test). Runs every check in Chromium and WebKit (NFR-08).
// Usage: node tests/check.mjs [chromium|webkit]     BASE_URL=https://... node tests/check.mjs
// Output: one line per check "PASS|FAIL <browser> <name> [details]", a summary,
// docs/evidence/check-<browser>.txt, exit code 1 if any check failed.
//
// Check names start with the acceptance criterion id from docs/requirements.csv (AC-01..AC-15).
// Extra checks without an AC start with "X-".
//
// How the mailto: link is caught (AC-12, AC-13): app.js does `location.href = 'mailto:...'`.
// `location` cannot be stubbed, and a mailto: navigation is not a network request, so page.route()
// and 'request'/'framenavigated' never see it. The Navigation API does: an init script listens to
// `navigation`'s 'navigate' event, records destination.url and calls preventDefault() for any
// non-http(s) URL, so no mail app is started. Chromium and WebKit 26 both support it; if it is
// missing, the form checks fail with a clear message instead of passing silently.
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

function leaves(obj, prefix = '', out = new Map()) {
  if (obj !== null && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) leaves(v, prefix ? `${prefix}.${k}` : k, out);
  } else out.set(prefix, obj);
  return out;
}
const strings = (v) => [...leaves(v).values()].filter((s) => typeof s === 'string');

function walk(dir, out = []) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}

// ---------- test environment ----------

const server = process.env.BASE_URL ? null : await serve(0);
const BASE = process.env.BASE_URL
  ? process.env.BASE_URL.replace(/\/?$/, '/')
  : `http://127.0.0.1:${server.address().port}/`;
const ORIGIN = new URL(BASE).origin;
const url = (path = '', params = {}) => {
  const u = new URL(path, BASE);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  return u.href;
};
const PAGES = { index: '', privacy: 'privacy.html', notfound: MISSING };

async function fetchText(path) {
  const res = await fetch(url(path));
  return { status: res.status, text: await res.text() };
}
const DICT = {};
for (const l of LANGS) DICT[l] = JSON.parse((await fetchText(`content/${l}.json`)).text);

// Records each navigation the page starts; cancels non-http(s) ones (mailto:) so no app opens.
function navigationSpy() {
  window.__navs = [];
  window.__hasNavApi = !!window.navigation;
  if (!window.navigation) return;
  navigation.addEventListener('navigate', (e) => {
    const u = e.destination.url;
    window.__navs.push(u);
    if (!/^https?:/.test(u)) e.preventDefault();
  });
}

const allForeign = new Set(); // third-party requests seen during the whole run

async function open(browser, { viewport = DESKTOP, locale = 'en-US' } = {}) {
  const ctx = await browser.newContext({ viewport, locale, reducedMotion: 'reduce' });
  await ctx.addInitScript(navigationSpy);
  const net = { requests: [], responses: [], errors: [] };
  ctx.on('request', (r) => {
    net.requests.push(r.url());
    if (/^(https?|wss?):/.test(r.url()) && new URL(r.url()).origin !== ORIGIN) allForeign.add(r.url());
  });
  ctx.on('response', (r) => net.responses.push(r));
  const page = await ctx.newPage();
  page.setDefaultTimeout(10000);
  page.on('pageerror', (e) => net.errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    // the deliberate 404 document is logged as a failed resource by some engines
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
  const res = await page.goto(href, { waitUntil: 'networkidle' });
  await ready(page, lang);
  return res;
}

async function clickLang(page, lang) {
  await page.click(`[data-testid="lang-${lang}"]`);
  await ready(page, lang);
}

// Compares every translated element on the page with the dictionary. Returns a list of problems.
function textProblems(page, lang) {
  return page.evaluate((dict) => {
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
}

const navs = (page) => page.evaluate(() => ({ api: window.__hasNavApi, list: window.__navs.slice() }));

// ---------- checks ----------

function defineChecks(browser) {
  const checks = [];
  const check = (name, fn) => checks.push({ name, fn });

  // --- AC-01 intro visible without scrolling ---
  for (const [label, viewport] of [['1280x800', DESKTOP], ['375x667', MOBILE]]) {
    check(`AC-01 intro with name in h1 visible without scrolling at ${label}`, async () => {
      const { ctx, page } = await open(browser, { viewport });
      try {
        await goto(page, url());
        const h1 = page.locator('[data-section="intro"] h1');
        ok(await h1.count() === 1, 'intro block has no h1');
        ok((await h1.textContent()) === DICT.en.intro.name, `h1 is "${await h1.textContent()}"`);
        const box = await h1.boundingBox();
        const scrollY = await page.evaluate(() => window.scrollY);
        ok(scrollY === 0, `page is scrolled to ${scrollY}`);
        ok(box && box.y >= 0 && box.y + box.height <= viewport.height, `h1 box ${JSON.stringify(box)} outside viewport`);
        ok(await h1.isVisible(), 'h1 not visible');
        return `h1 at y=${Math.round(box.y)}..${Math.round(box.y + box.height)}`;
      } finally { await ctx.close(); }
    });
  }

  // --- AC-02 switching to Kazakh (plus the same for RU/EN as extra checks) ---
  for (const [lang, start] of [['kk', 'en'], ['ru', 'en'], ['en', 'kk']]) {
    const id = lang === 'kk' ? 'AC-02' : 'X-FR-04';
    check(`${id} ${lang} switch from ${start}: html lang, title and every translated element from ${lang}.json`, async () => {
      const { ctx, page, net } = await open(browser);
      try {
        await goto(page, url('', { lang: start }), start);
        const before = page.url();
        await clickLang(page, lang);
        ok(await page.evaluate(() => document.documentElement.lang) === lang, 'html lang not changed');
        ok(await page.title() === DICT[lang].meta.index.title, `title "${await page.title()}"`);
        if (lang !== 'en') ok(DICT[lang].meta.index.title !== DICT.en.meta.index.title, 'title same as English');
        const bad = await textProblems(page, lang);
        ok(bad.length === 0, `${bad.length} mismatches: ${bad.slice(0, 3).join('; ')}`);
        const docs = net.responses.filter((r) => r.request().resourceType() === 'document');
        ok(docs.length === 1, `page reloaded (${docs.length} document loads)`);
        ok(new URL(page.url()).pathname === new URL(before).pathname, 'URL path changed');
        return `${await page.locator('[data-i18n]').count()} elements, no reload`;
      } finally { await ctx.close(); }
    });
  }

  // --- AC-03 aria-pressed ---
  check('AC-03 after KK only the KK button has aria-pressed=true', async () => {
    const { ctx, page } = await open(browser);
    try {
      await goto(page, url());
      await clickLang(page, 'kk');
      const pressed = await page.$$eval('[data-lang]', (bs) => bs.map((b) => `${b.dataset.lang}=${b.getAttribute('aria-pressed')}`));
      ok(pressed.join(',') === 'kk=true,ru=false,en=false', pressed.join(','));
      return pressed.join(',');
    } finally { await ctx.close(); }
  });

  // --- AC-04 choice kept across pages and reloads ---
  check('AC-04 RU chosen on main page: privacy page opens in Russian', async () => {
    const { ctx, page } = await open(browser);
    try {
      await goto(page, url());
      await clickLang(page, 'ru');
      await page.goto(url('privacy.html'), { waitUntil: 'networkidle' }); // plain URL, no ?lang
      await ready(page, 'ru');
      const bad = await textProblems(page, 'ru');
      ok(bad.length === 0, bad.slice(0, 3).join('; '));
      return `html lang=${await page.evaluate(() => document.documentElement.lang)}`;
    } finally { await ctx.close(); }
  });
  check('AC-04 RU chosen on main page: reload and plain main URL stay Russian', async () => {
    const { ctx, page } = await open(browser);
    try {
      await goto(page, url());
      await clickLang(page, 'ru');
      await page.reload({ waitUntil: 'networkidle' });
      await ready(page, 'ru');
      await goto(page, url(), 'ru');
      const saved = await page.evaluate(() => localStorage.getItem('lang'));
      ok(saved === 'ru', `localStorage lang=${saved}`);
      return 'reload and / both ru';
    } finally { await ctx.close(); }
  });

  // --- AC-05 ?lang= wins over the saved choice ---
  check('AC-05 saved RU, link with ?lang=en opens English', async () => {
    const { ctx, page } = await open(browser);
    try {
      await goto(page, url());
      await clickLang(page, 'ru');
      await goto(page, url('', { lang: 'en' }), 'en');
      await goto(page, url('privacy.html', { lang: 'en' }), 'en');
      const bad = await textProblems(page, 'en');
      ok(bad.length === 0, bad.slice(0, 3).join('; '));
      return 'index and privacy in en';
    } finally { await ctx.close(); }
  });

  // --- AC-06 375 px: no horizontal scroll, menu button visible (all pages, all languages) ---
  for (const [pageName, path] of Object.entries(PAGES)) {
    const id = pageName === 'index' ? 'AC-06' : 'X-NFR-01';
    check(`${id} ${pageName} at 375px in kk/ru/en: no horizontal scroll, menu button visible`, async () => {
      const { ctx, page } = await open(browser, { viewport: MOBILE });
      try {
        const out = [];
        for (const lang of LANGS) {
          await goto(page, url(path, { lang }), lang);
          const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, bw: document.body.scrollWidth, iw: window.innerWidth }));
          ok(m.sw <= m.iw && m.bw <= m.iw, `${lang}: scrollWidth ${Math.max(m.sw, m.bw)} > innerWidth ${m.iw}`);
          ok(await page.locator('[data-testid="menu"]').isVisible(), `${lang}: menu button not visible`);
          out.push(`${lang} ${Math.max(m.sw, m.bw)}<=${m.iw}`);
        }
        return out.join(', ');
      } finally { await ctx.close(); }
    });
  }

  // --- AC-07 mobile menu closes after a link and after Esc ---
  async function openMenu(page) {
    await page.click('[data-testid="menu"]');
    ok(await page.getAttribute('[data-testid="menu"]', 'aria-expanded') === 'true', 'aria-expanded not true after opening');
    ok(await page.locator('#site-nav').isVisible(), 'navigation not visible after opening');
  }
  async function expectClosed(page, how) {
    ok(await page.getAttribute('[data-testid="menu"]', 'aria-expanded') === 'false', `aria-expanded not false after ${how}`);
    ok(!(await page.locator('#site-nav').isVisible()), `navigation still visible after ${how}`);
  }
  check('AC-07 open menu, tap a link: menu closes, aria-expanded=false', async () => {
    const { ctx, page } = await open(browser, { viewport: MOBILE });
    try {
      await goto(page, url());
      await openMenu(page);
      await page.click('#site-nav a[href="#projects"]');
      await expectClosed(page, 'link');
      ok(new URL(page.url()).hash === '#projects', `hash is "${new URL(page.url()).hash}"`);
      return 'closed, went to #projects';
    } finally { await ctx.close(); }
  });
  check('AC-07 open menu, press Esc: menu closes, aria-expanded=false, focus on menu button', async () => {
    const { ctx, page } = await open(browser, { viewport: MOBILE });
    try {
      await goto(page, url());
      await openMenu(page);
      await page.keyboard.press('Escape');
      await expectClosed(page, 'Esc');
      ok(await page.evaluate(() => document.activeElement?.dataset.testid) === 'menu', 'focus not on the menu button');
      return 'closed';
    } finally { await ctx.close(); }
  });

  // --- AC-08 education ---
  check('AC-08 education names KBTU, major and school in kk/ru/en, no grades or documents', async () => {
    const { ctx, page } = await open(browser);
    try {
      for (const lang of LANGS) {
        await goto(page, url('', { lang }), lang);
        const items = await page.$$eval('[data-section="education"] li', (lis) => lis.map((li) => ({
          name: li.querySelector('h3')?.textContent.trim() || '', detail: li.querySelector('h3 + p')?.textContent.trim() || '',
        })));
        const json = DICT[lang].education.items;
        ok(items.length >= 2 && items.length === json.length, `${lang}: ${items.length} entries (need university and school)`);
        ok(/KBTU|ҚБТУ|КБТУ/.test(items[0].name), `${lang}: first entry "${items[0].name}" does not name KBTU`);
        ok(items[0].detail === json[0].detail && items[0].detail.length > 0, `${lang}: university detail (major) missing`);
        ok(items[1].name.length > 0 && items[1].name === json[1].name, `${lang}: school name missing`);
        const block = page.locator('[data-section="education"]');
        const text = await block.textContent();
        const grades = text.match(/\bGPA\b|\bgrades?\b|оценк|балл|бағалар|transcript|аттестат|диплом\s*№/i);
        ok(!grades, `${lang}: looks like grades/documents: "${grades?.[0]}"`);
        ok(await block.locator('a, img').count() === 0, `${lang}: education block contains links or images`);
      }
      return 'university + school entries in all languages';
    } finally { await ctx.close(); }
  });

  // --- AC-09 subjects ---
  check('AC-09 every subject has a name and a description in kk/ru/en', async () => {
    const { ctx, page } = await open(browser);
    try {
      for (const lang of LANGS) {
        await goto(page, url('', { lang }), lang);
        const shown = await page.$$eval('[data-section="subjects"] [data-list] > li', (lis) => lis.map((li) => [li.querySelector('h3')?.textContent || '', li.querySelector('p')?.textContent || '']));
        const json = DICT[lang].subjects.items;
        ok(shown.length > 0 && shown.length === json.length, `${lang}: ${shown.length} subjects shown, ${json.length} in json`);
        shown.forEach(([name, desc], i) => {
          ok(name.trim() && desc.trim(), `${lang}: subject ${i + 1} has empty name or description`);
          ok(name === json[i].name && desc === json[i].desc, `${lang}: subject ${i + 1} differs from ${lang}.json`);
        });
      }
      return `${DICT.en.subjects.items.length} subjects x 3 languages`;
    } finally { await ctx.close(); }
  });

  // --- AC-10 external links ---
  check('AC-10 external links: https, target=_blank, rel=noopener noreferrer (all pages)', async () => {
    const { ctx, page } = await open(browser);
    try {
      let n = 0;
      for (const path of Object.values(PAGES)) {
        await goto(page, url(path));
        const links = await page.$$eval('a', (as) => as.map((a) => ({ href: a.getAttribute('href'), abs: a.href, target: a.target, rel: a.rel, text: a.textContent.trim() })));
        for (const a of links) {
          const external = a.href && /^[a-z]+:/i.test(a.href) && !a.href.startsWith('mailto:') && new URL(a.abs).origin !== ORIGIN;
          if (!external && a.target !== '_blank') continue;
          n++;
          ok(a.href && a.href.startsWith('https://'), `${path || '/'}: "${short(a.text, 30)}" href=${a.href} is not https`);
          ok(a.target === '_blank', `${path || '/'}: ${a.href} has no target=_blank`);
          const rel = a.rel.split(/\s+/);
          ok(rel.includes('noopener') && rel.includes('noreferrer'), `${path || '/'}: ${a.href} rel="${a.rel}"`);
        }
      }
      const cards = DICT.en.projects.items.length;
      await goto(page, url());
      ok(await page.locator('[data-section="projects"] .card a[href^="https://"]').count() === cards, 'not every project card has an https link');
      return `${n} external links, ${cards} project cards`;
    } finally { await ctx.close(); }
  });

  // --- AC-11 link check ---
  check('AC-11 every internal link, image, script, style and JSON file returns 200', async () => {
    const { ctx, page, net } = await open(browser);
    try {
      const found = new Set();
      for (const path of Object.values(PAGES)) {
        for (const lang of LANGS) {
          await goto(page, url(path, { lang }), lang);
          for (const u of await page.$$eval('a[href], link[href], script[src], img[src]', (es) => es.map((e) => e.href || e.src))) found.add(u);
        }
      }
      for (const r of net.responses) found.add(r.url());
      const internal = [...found].filter((u) => /^https?:/.test(u) && new URL(u).origin === ORIGIN)
        .map((u) => { const x = new URL(u); x.hash = ''; return x.href; })
        .filter((u) => !u.includes('no-such-page'));
      const unique = [...new Set(internal)];
      const bad = [];
      for (const u of unique) {
        const res = await ctx.request.get(u, { maxRedirects: 5 });
        if (res.status() !== 200) bad.push(`${res.status()} ${u.replace(ORIGIN, '')}`);
      }
      ok(bad.length === 0, bad.join(', '));
      return `${unique.length} URLs`;
    } finally { await ctx.close(); }
  });

  // --- AC-12 form validation ---
  for (const lang of LANGS) {
    check(`AC-12 empty form in ${lang}: 3 errors from ${lang}.json, no mail link opens`, async () => {
      const { ctx, page } = await open(browser);
      try {
        await goto(page, url('', { lang }), lang);
        const before = page.url();
        const n0 = (await navs(page)).list.length;
        await page.click('#contact-form [type="submit"]');
        for (const f of ['name', 'topic', 'message']) {
          const err = page.locator(`#f-${f}-error`);
          ok(await err.isVisible(), `${f}: error not visible`);
          const text = await err.textContent();
          ok(text === DICT[lang].contact.errors[f], `${f}: error "${text}" is not contact.errors.${f}`);
          ok(await page.getAttribute(`#contact-form [name="${f}"]`, 'aria-invalid') === 'true', `${f}: aria-invalid not set`);
        }
        await page.waitForTimeout(200);
        const n = await navs(page);
        ok(n.api, 'Navigation API missing, cannot watch for mailto:');
        ok(n.list.length === n0, `navigation started: ${n.list.slice(n0).join(', ')}`);
        ok(page.url() === before, `URL changed to ${page.url()}`);
        ok(await page.evaluate(() => document.activeElement?.name) === 'name', 'focus not on the first invalid field');
        return '3 errors, no navigation';
      } finally { await ctx.close(); }
    });
  }
  check('AC-12 too short name only: only the name error, no mail link opens', async () => {
    const { ctx, page } = await open(browser);
    try {
      await goto(page, url('', { lang: 'en' }));
      const n0 = (await navs(page)).list.length;
      await page.fill('#f-name', ' A ');
      await page.fill('#f-topic', 'Hello');
      await page.fill('#f-message', '0123456789');
      await page.click('#contact-form [type="submit"]');
      ok(await page.locator('#f-name-error').isVisible(), 'name error not visible');
      ok(!(await page.locator('#f-topic-error').isVisible()) && !(await page.locator('#f-message-error').isVisible()), 'error shown for a valid field');
      await page.waitForTimeout(200);
      const n = await navs(page);
      ok(n.api && n.list.length === n0, `navigation started: ${n.list.slice(n0).join(', ')}`);
      return 'name error only';
    } finally { await ctx.close(); }
  });
  check('X-FR-12 form errors follow a language switch', async () => {
    const { ctx, page } = await open(browser);
    try {
      await goto(page, url('', { lang: 'en' }));
      await page.click('#contact-form [type="submit"]');
      await clickLang(page, 'kk');
      const text = await page.textContent('#f-topic-error');
      ok(text === DICT.kk.contact.errors.topic, `topic error "${text}" after switching to kk`);
      return 'errors in kk';
    } finally { await ctx.close(); }
  });

  // --- AC-13 valid form → mailto: ---
  const samples = [
    ['en', { name: 'Ann Lee', topic: 'Hi & bye? 100% + more', message: 'Hello Rauan,\nline two: a=b&c=d #tag' }],
    ['ru', { name: 'Анна Ли', topic: 'Вопрос о проекте', message: 'Здравствуйте! Тест: ё, ә, ү, «кавычки».' }],
  ];
  for (const [lang, v] of samples) {
    check(`AC-13 valid form in ${lang}: mailto: link with encoded subject and body`, async () => {
      const { ctx, page } = await open(browser);
      try {
        await goto(page, url('', { lang }), lang);
        const n0 = (await navs(page)).list.length;
        await page.fill('#f-name', v.name);
        await page.fill('#f-topic', v.topic);
        await page.fill('#f-message', v.message);
        await page.click('#contact-form [type="submit"]');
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
        const body = decodeURIComponent(params.body);
        ok(subject === v.topic, `subject "${subject}"`);
        // textarea.value uses "\n" for line breaks; app.js passes it on as typed, so compare line breaks loosely
        const lf = (s) => s.replace(/\r\n/g, '\n');
        const expected = `${c.mailFrom}: ${v.name}\n\n${v.message}`;
        ok(lf(body) === expected, `body ${JSON.stringify(short(body))} != ${JSON.stringify(short(expected))}`);
        ok(await page.locator('#contact-status').isVisible(), 'no status message after sending');
        ok(await page.textContent('#contact-status') === c.opened, 'status message is not contact.opened');
        ok(page.url().startsWith(ORIGIN), 'page left the site');
        return short(href, 70);
      } finally { await ctx.close(); }
    });
  }

  // --- AC-14 privacy link from every page in the current language ---
  const privacyLinks = { index: '[data-section="privacy"] a[href$="privacy.html"]', privacy: '#site-nav a[href$="privacy.html"]', notfound: 'footer a[href$="privacy.html"]' };
  for (const [pageName, sel] of Object.entries(privacyLinks)) {
    check(`AC-14 privacy link from ${pageName} after choosing RU shows the statement in Russian`, async () => {
      const { ctx, page } = await open(browser);
      try {
        await goto(page, url(PAGES[pageName]));
        await clickLang(page, 'ru');
        await Promise.all([page.waitForEvent('load'), page.click(sel)]);
        await ready(page, 'ru');
        ok(await page.evaluate(() => document.body.dataset.page) === 'privacy', `opened ${page.url()}`);
        const points = await page.$$eval('[data-list="privacy.points"] li', (lis) => lis.map((li) => li.textContent));
        ok(points.join('|') === DICT.ru.privacy.points.join('|'), 'privacy points differ from ru.json');
        const bad = await textProblems(page, 'ru');
        ok(bad.length === 0, bad.slice(0, 3).join('; '));
        return `${points.length} points in ru`;
      } finally { await ctx.close(); }
    });
  }

  // --- AC-15 no third-party requests ---
  check('AC-15 main page, language switches and other pages make no third-party requests', async () => {
    const { ctx, page, net } = await open(browser);
    try {
      await goto(page, url());
      for (const lang of LANGS) await clickLang(page, lang);
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await page.waitForTimeout(300);
      await goto(page, url('privacy.html'));
      await goto(page, url(MISSING));
      const foreign = net.requests.filter((u) => /^(https?|wss?):/.test(u) && new URL(u).origin !== ORIGIN);
      ok(foreign.length === 0, foreign.join(', '));
      return `${net.requests.length} requests, all to ${ORIGIN}`;
    } finally { await ctx.close(); }
  });

  // --- X- guide rules on every page ---
  for (const [pageName, path] of Object.entries(PAGES)) {
    check(`X-guide ${pageName}: lang-kk/ru/en buttons change html lang`, async () => {
      const { ctx, page } = await open(browser);
      try {
        await goto(page, url(path));
        for (const lang of ['kk', 'ru', 'en']) {
          ok(await page.locator(`[data-testid="lang-${lang}"]`).count() === 1, `no lang-${lang} button`);
          await clickLang(page, lang);
        }
        return 'kk, ru, en';
      } finally { await ctx.close(); }
    });
    check(`X-guide ${pageName}: meta charset utf-8, viewport meta, non-empty title, one h1`, async () => {
      const { ctx, page } = await open(browser);
      try {
        const raw = (await fetchText(path)).text;
        ok(/^[\s\S]{0,1024}<meta charset="utf-8">/i.test(raw), 'no <meta charset="utf-8"> in the first 1024 bytes');
        await goto(page, url(path));
        ok(await page.evaluate(() => document.characterSet) === 'UTF-8', 'document.characterSet is not UTF-8');
        const vp = await page.getAttribute('meta[name="viewport"]', 'content');
        ok(vp && vp.includes('width=device-width'), `viewport meta "${vp}"`);
        ok((await page.title()).trim().length > 0, 'empty title');
        ok(await page.locator('h1').count() === 1, `${await page.locator('h1').count()} h1 elements`);
        return `title "${await page.title()}"`;
      } finally { await ctx.close(); }
    });
    check(`X-guide ${pageName}: every img has alt`, async () => {
      const { ctx, page } = await open(browser);
      try {
        await goto(page, url(path));
        const imgs = await page.$$eval('img', (is) => is.map((i) => ({ src: i.getAttribute('src'), alt: i.getAttribute('alt') })));
        const missing = imgs.filter((i) => i.alt === null);
        ok(missing.length === 0, `no alt: ${missing.map((i) => i.src).join(', ')}`);
        return `${imgs.length} img`;
      } finally { await ctx.close(); }
    });
    check(`X-guide ${pageName}: menu button data-testid="menu" visible at 375px`, async () => {
      const { ctx, page } = await open(browser, { viewport: MOBILE });
      try {
        await goto(page, url(path));
        ok(await page.locator('[data-testid="menu"]').isVisible(), 'menu button not visible');
        return 'visible';
      } finally { await ctx.close(); }
    });
    check(`X-${pageName}: no JavaScript errors in kk/ru/en`, async () => {
      const { ctx, page, net } = await open(browser);
      try {
        await goto(page, url(path));
        for (const lang of LANGS) await clickLang(page, lang);
        ok(net.errors.length === 0, net.errors.slice(0, 3).join('; '));
        return 'none';
      } finally { await ctx.close(); }
    });
  }
  check('X-guide index: all 8 data-section blocks present', async () => {
    const { ctx, page } = await open(browser);
    try {
      await goto(page, url());
      const have = await page.$$eval('[data-section]', (es) => es.map((e) => e.dataset.section));
      const missing = SECTIONS.filter((s) => !have.includes(s));
      ok(missing.length === 0, `missing: ${missing.join(', ')}`);
      const navTargets = await page.$$eval('#site-nav a', (as) => as.map((a) => a.getAttribute('href')));
      const unreachable = SECTIONS.filter((s) => !navTargets.includes(`#${s}`));
      ok(unreachable.length === 0, `not in navigation: ${unreachable.join(', ')}`);
      return SECTIONS.join(', ');
    } finally { await ctx.close(); }
  });

  // --- X- language start rules (FR-05) ---
  check('X-FR-05 browser language ru-RU opens Russian and is not saved', async () => {
    const { ctx, page } = await open(browser, { locale: 'ru-RU' });
    try {
      await goto(page, url(), 'ru');
      const saved = await page.evaluate(() => localStorage.getItem('lang'));
      ok(saved === null, `guessed language was saved: ${saved}`);
      ok(!new URL(page.url()).searchParams.has('lang'), 'guessed language added to the URL');
      return 'ru, nothing saved';
    } finally { await ctx.close(); }
  });
  check('X-FR-05 unsupported browser language de-DE falls back to English', async () => {
    const { ctx, page } = await open(browser, { locale: 'de-DE' });
    try {
      await goto(page, url(), 'en');
      return 'en';
    } finally { await ctx.close(); }
  });

  // --- X- 404 page ---
  check('X-FR-14 unknown URL returns status 404 with the 404 page and its files', async () => {
    const { ctx, page } = await open(browser);
    try {
      const res = await goto(page, url(MISSING));
      ok(res.status() === 404, `status ${res.status()}`);
      ok(await page.evaluate(() => document.body.dataset.page) === 'notfound', 'not the 404 page');
      ok(await page.evaluate(() => getComputedStyle(document.body).backgroundColor) !== 'rgba(0, 0, 0, 0)', 'style.css not applied');
      ok(await page.locator('main a[href="/"]').count() === 1, 'no link back to the main page');
      return 'status 404, styled, link home';
    } finally { await ctx.close(); }
  });

  // --- X- page weight ---
  check('X-NFR-06 main page with all its files (3 languages) is under 200 KB', async () => {
    const { ctx, page, net } = await open(browser);
    try {
      await goto(page, url());
      for (const lang of LANGS) await clickLang(page, lang);
      let total = 0;
      for (const r of net.responses) {
        const size = await r.body().then((b) => b.length).catch(() => Number(r.headers()['content-length'] || 0));
        total += size;
      }
      ok(total < MAX_WEIGHT, `${(total / 1024).toFixed(1)} KB`);
      return `${(total / 1024).toFixed(1)} KB in ${net.responses.length} responses`;
    } finally { await ctx.close(); }
  });

  // --- X- static checks (same in both browsers, kept per browser so each evidence file is complete) ---
  check('X-NFR-07 kk.json, ru.json and en.json have exactly the same keys', async () => {
    const keys = Object.fromEntries(LANGS.map((l) => [l, new Set(leaves(DICT[l]).keys())]));
    const problems = [];
    for (const a of LANGS) for (const b of LANGS) {
      if (a === b) continue;
      const extra = [...keys[a]].filter((k) => !keys[b].has(k));
      if (extra.length) problems.push(`${a} has, ${b} lacks: ${extra.slice(0, 4).join(', ')}`);
    }
    ok(problems.length === 0, problems.join('; '));
    for (const l of LANGS) {
      const empty = [...leaves(DICT[l])].filter(([, v]) => typeof v !== 'string' || v.trim() === '').map(([k]) => k);
      ok(empty.length === 0, `${l}: empty or non-string values: ${empty.slice(0, 4).join(', ')}`);
    }
    return `${keys.en.size} keys each`;
  });
  check('X-NFR-07 every data-i18n / data-list key in the HTML and app.js exists in all JSON files', async () => {
    const used = new Map(); // key -> expected type
    for (const path of Object.values(PAGES)) {
      const html = (await fetchText(path)).text;
      for (const m of html.matchAll(/data-i18n(?:-aria|-alt)?="([^"]+)"/g)) used.set(m[1], 'string');
      for (const m of html.matchAll(/data-list="([^"]+)"/g)) used.set(m[1], 'array');
    }
    const js = (await fetchText('js/app.js')).text;
    for (const m of js.matchAll(/'([a-z]+(?:\.[a-zA-Z]+)+)'/g)) used.set(m[1], 'string');
    for (const f of ['name', 'topic', 'message']) used.set(`contact.errors.${f}`, 'string');
    for (const p of ['index', 'privacy', 'notfound']) { used.set(`meta.${p}.title`, 'string'); used.set(`meta.${p}.description`, 'string'); }
    const missing = [];
    for (const l of LANGS) for (const [k, type] of used) {
      const v = get(DICT[l], k);
      if (type === 'array' ? !Array.isArray(v) : typeof v !== 'string') missing.push(`${l}:${k}`);
    }
    ok(missing.length === 0, missing.slice(0, 6).join(', '));
    return `${used.size} keys`;
  });
  check('X-no "http://" in src/ files (except the SVG xmlns namespace)', async () => {
    const hits = [];
    for (const file of walk(SRC)) {
      const text = readFileSync(file, 'utf8').replaceAll('xmlns="http://www.w3.org/2000/svg"', '');
      if (text.includes('http://')) hits.push(relative(ROOT, file));
    }
    ok(hits.length === 0, hits.join(', '));
    return `${walk(SRC).length} files scanned`;
  });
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
  let failed = 0;
  let passed = 0;
  let browser;
  try {
    browser = await BROWSERS[name]();
  } catch (e) {
    log(`FAIL ${name} X-launch ${e.message.split('\n')[0]}`);
    return { lines, failed: 1, passed: 0 };
  }
  lines.push(`# npm test: ${name} ${browser.version()}, ${BASE}, ${new Date().toISOString()}`);
  const checks = defineChecks(browser);
  // the run-wide third-party check must come after everything else
  checks.sort((a, b) => (a.name === 'X-AC-15 no third-party request during the whole run') - (b.name === 'X-AC-15 no third-party request during the whole run'));
  for (const { name: checkName, fn } of checks) {
    try {
      const details = await fn();
      passed++;
      log(`PASS ${name} ${checkName}${details ? ` [${details}]` : ''}`);
    } catch (e) {
      failed++;
      const msg = e instanceof CheckError ? e.message : `${e.name}: ${e.message.split('\n')[0]}`;
      log(`FAIL ${name} ${checkName} [${msg}]`);
    }
  }
  await browser.close();
  const facts = new Set(LANGS.flatMap((l) => strings(DICT[l]).flatMap((s) => s.match(/\[\[FACT:[A-Z0-9_]+\]\]/g) || [])));
  if (facts.size) log(`note ${name}: ${facts.size} [[FACT:...]] placeholders still in the content (expected until release, see npm run facts)`);
  log(`${failed ? 'FAIL' : 'PASS'} ${name}: ${passed} passed, ${failed} failed, ${checks.length} checks`);
  return { lines, failed, passed };
}

const only = process.argv[2];
const names = only ? [only] : Object.keys(BROWSERS);
let totalFailed = 0;
mkdirSync(EVIDENCE, { recursive: true });
for (const name of names) {
  if (!BROWSERS[name]) { console.error(`unknown browser ${name}`); process.exitCode = 2; break; }
  allForeign.clear();
  const { lines, failed } = await runBrowser(name);
  totalFailed += failed;
  writeFileSync(join(EVIDENCE, `check-${name}.txt`), `${lines.join('\n')}\n`);
}
server?.close();
console.log(totalFailed ? `\n${totalFailed} check(s) failed` : '\nall checks passed');
if (totalFailed) process.exitCode = 1;
