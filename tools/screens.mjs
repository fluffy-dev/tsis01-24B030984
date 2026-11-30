// Screenshots of the local site: desktop and 375 px, in kk/ru/en. Usage: node tools/screens.mjs <outDir> [baseUrl]
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { serve } from '../tests/serve.mjs';

const out = process.argv[2] || 'docs/evidence/screens';
mkdirSync(out, { recursive: true });
const server = process.argv[3] ? null : await serve();
const base = process.argv[3] || `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch({ headless: true, args: ['--no-first-run', '--no-default-browser-check', '--use-mock-keychain', '--password-store=basic', '--disable-features=Translate'] });
for (const [name, viewport] of [['desktop', { width: 1280, height: 800 }], ['mobile', { width: 375, height: 740 }]]) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: name === 'mobile' ? 2 : 1, reducedMotion: 'reduce' });
  for (const lang of ['kk', 'ru', 'en']) {
    await page.goto(`${base}?lang=${lang}`);
    await page.waitForFunction(l => document.documentElement.lang === l, lang);
    await page.screenshot({ path: `${out}/${name}-${lang}.png`, fullPage: name === 'desktop' });
    if (name === 'desktop') await page.screenshot({ path: `${out}/${name}-${lang}-top.png` }); // first screen, for slides
  }
  await page.close();
}
await browser.close();
server?.close();
console.log('screens in', out);
