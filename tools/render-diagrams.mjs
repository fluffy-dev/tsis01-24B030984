// Renders docs/diagrams/*.mmd to SVG + PNG in docs/diagrams/rendered/.
// Needs mermaid only at render time: `npm i --no-save mermaid@11` (not a site dependency).
import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const dir = 'docs/diagrams', out = `${dir}/rendered`;
mkdirSync(out, { recursive: true });
const mermaidJs = readFileSync(createRequire(import.meta.url).resolve('mermaid/dist/mermaid.min.js'), 'utf8');

// headless only, no keychain or first-run dialogs
const browser = await chromium.launch({ headless: true, args: ['--no-first-run', '--no-default-browser-check', '--use-mock-keychain', '--password-store=basic', '--disable-features=Translate'] });
const page = await browser.newPage({ deviceScaleFactor: 2 });
await page.setContent('<!doctype html><meta charset="utf-8"><body style="margin:0;background:#fff"><div id="d"></div>');
await page.addScriptTag({ content: mermaidJs });
for (const f of readdirSync(dir).filter(f => f.endsWith('.mmd'))) {
  const src = readFileSync(`${dir}/${f}`, 'utf8');
  const svg = await page.evaluate(async src => {
    mermaid.initialize({ startOnLoad: false, theme: 'neutral', fontFamily: 'Helvetica, Arial, sans-serif' });
    const { svg } = await mermaid.render('m' + Math.random().toString(36).slice(2), src);
    document.getElementById('d').innerHTML = svg;
    return svg;
  }, src);
  const name = f.replace(/\.mmd$/, '');
  writeFileSync(`${out}/${name}.svg`, svg);
  await page.locator('#d svg').screenshot({ path: `${out}/${name}.png` });
  console.log('rendered', name);
}
await browser.close();
