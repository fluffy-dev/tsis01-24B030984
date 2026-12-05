// Builds submission/05_presentation.pptx. Needs pptxgenjs only at build time:
//   npm i --no-save pptxgenjs@4 && node tools/build-slides.cjs
const PptxGenJS = require('pptxgenjs');

const BG = '0E1014', SURF = '161A21', TEXT = 'E8E6E3', MUTED = 'A3ACB9', ACC = 'F2B45A';
const MONO = 'Menlo', SANS = 'Helvetica Neue';
const pptx = new PptxGenJS();
pptx.layout = 'LAYOUT_WIDE'; // 13.33 x 7.5 in
pptx.author = 'Rauan Assetov';
pptx.title = 'TSIS #01 personal website';

function slide(label, title) {
  const s = pptx.addSlide();
  s.background = { color: BG };
  s.addText(label.toUpperCase(), { x: 0.6, y: 0.35, w: 8, h: 0.35, fontFace: MONO, fontSize: 12, color: ACC, charSpacing: 2 });
  s.addText(title, { x: 0.6, y: 0.7, w: 12, h: 0.8, fontFace: SANS, fontSize: 30, bold: true, color: TEXT });
  s.addShape(pptx.ShapeType.line, { x: 0.6, y: 1.5, w: 12.1, h: 0, line: { color: '2A303B', width: 1 } });
  return s;
}
const bullets = (s, items, o = {}) => s.addText(items.map(t => ({ text: t, options: { bullet: { code: '25B8' }, breakLine: true } })),
  { x: 0.6, y: 1.8, w: 6.2, h: 5, fontFace: SANS, fontSize: 17, color: TEXT, valign: 'top', paraSpaceAfter: 10, ...o });
const img = (s, path, x, y, w, h) => s.addImage({ path, x, y, w, h, sizing: { type: 'contain', w, h } });

// 1 title
let s = pptx.addSlide();
s.background = { color: BG };
s.addShape(pptx.ShapeType.ellipse, { x: 0.8, y: 2.2, w: 1.5, h: 1.5, line: { color: ACC, width: 2 }, fill: { color: SURF } });
s.addText('RA', { x: 0.8, y: 2.2, w: 1.5, h: 1.5, align: 'center', fontFace: MONO, fontSize: 30, bold: true, color: ACC });
s.addText('Personal website in three languages', { x: 2.7, y: 2.1, w: 10, h: 0.9, fontFace: SANS, fontSize: 36, bold: true, color: TEXT });
s.addText('TSIS #01 · Software Engineering · KBTU', { x: 2.7, y: 3.0, w: 10, h: 0.5, fontFace: MONO, fontSize: 16, color: ACC });
s.addText('Rauan Assetov · 24B030984', { x: 2.7, y: 3.5, w: 10, h: 0.5, fontFace: SANS, fontSize: 18, color: MUTED });
s.addText('https://rauan-assetov-kbtu.xo.je', { x: 2.7, y: 4.0, w: 10, h: 0.5, fontFace: MONO, fontSize: 15, color: TEXT });
s.addText('Requirements → design → AI-generated first version → tests → review → launch', { x: 0.8, y: 6.3, w: 12, h: 0.5, fontFace: MONO, fontSize: 13, color: MUTED });

// 2 history
s = slide('Development history', 'From first prompt to release candidate');
const steps = [
  ['01', 'Planning', 'AI draft of requirements; I cut it to 14 FR, 8 NFR, 8 US, 15 AC'],
  ['02', 'Design', 'Sitemap, wireframes, Mermaid sequence + component diagrams'],
  ['03', 'First version', 'Claude generated src/ from the committed docs'],
  ['04', 'Testing', 'Playwright suite, Chromium + WebKit'],
  ['05', 'Debugging', 'Sticky header covered headings; header broke at 320 px'],
  ['06', 'Refactoring', 'Test suite 100 s → 19 s, new regression check'],
  ['07', 'Review', '11 findings: 7 accepted, 1 corrected, 3 rejected'],
  ['08', 'Launch', 'Live on rauan-assetov-kbtu.xo.je since 2026-12-01, 54/54 checks on the live site'],
];
steps.forEach(([n, t, d], i) => {
  const y = 1.75 + i * 0.66;
  s.addShape(pptx.ShapeType.ellipse, { x: 0.7, y: y + 0.12, w: 0.22, h: 0.22, fill: { color: ACC }, line: { color: ACC } });
  if (i < steps.length - 1) s.addShape(pptx.ShapeType.line, { x: 0.81, y: y + 0.34, w: 0, h: 0.44, line: { color: '2A303B', width: 1.5 } });
  s.addText(n, { x: 1.1, y, w: 0.6, h: 0.45, fontFace: MONO, fontSize: 13, color: ACC });
  s.addText(t, { x: 1.7, y, w: 2.4, h: 0.45, fontFace: SANS, fontSize: 17, bold: true, color: TEXT });
  s.addText(d, { x: 4.1, y, w: 8.6, h: 0.45, fontFace: SANS, fontSize: 15, color: MUTED });
});

// 3 features
s = slide('Key features', 'What the site does');
bullets(s, [
  'One page with 8 blocks + privacy page + 404 page',
  'Kazakh, Russian, English: all text in content/{kk,ru,en}.json, switch without reload, <html lang> updated',
  'Choice kept: ?lang= → localStorage → browser → en',
  'Contact form with validation in 3 languages, opens mailto:',
  'No cookies of its own, no analytics, no third-party requests',
  'HTTPS redirect, CSP script-src \'self\', HSTS, nosniff',
]);
img(s, 'docs/evidence/live-screens/desktop-en-top.png', 7.1, 1.9, 5.6, 3.5);

// 4 mobile
s = slide('Responsive and multilingual', 'Live site at 375 px in kk / ru / en');
['kk', 'ru', 'en'].forEach((l, i) => {
  img(s, `docs/evidence/live-screens/mobile-${l}.png`, 0.9 + i * 4.1, 1.75, 3.4, 5.2);
  s.addText(l.toUpperCase(), { x: 0.9 + i * 4.1, y: 6.95, w: 3.4, h: 0.35, align: 'center', fontFace: MONO, fontSize: 13, color: ACC });
});

// 5 architecture
s = slide('Architecture', 'Static files on InfinityFree, text separate from markup');
img(s, 'docs/diagrams/rendered/components.png', 0.6, 1.7, 7.6, 4.4);
s.addText([
  { text: 'D-01  ', options: { color: ACC, fontFace: MONO } }, { text: 'One HTML + JSON per language instead of 3 copies of each page', options: { color: TEXT, breakLine: true } },
  { text: 'D-02  ', options: { color: ACC, fontFace: MONO } }, { text: 'mailto: form: no mail() on the free plan, no third-party form service', options: { color: TEXT, breakLine: true } },
  { text: 'D-03  ', options: { color: ACC, fontFace: MONO } }, { text: 'No framework, system fonts, page < 50 KB', options: { color: TEXT } },
], { x: 8.5, y: 1.9, w: 4.3, h: 4, fontFace: SANS, fontSize: 15, valign: 'top', paraSpaceAfter: 12 });

// 6 testing
s = slide('Testing and quality', 'Every acceptance criterion has a test');
[['54/54', 'checks in Chromium'], ['54/54', 'checks in WebKit'], ['100', 'Lighthouse accessibility'], ['33', 'logged test runs (T-01..T-33)']].forEach(([n, t], i) => {
  const x = 0.6 + i * 3.1;
  s.addShape(pptx.ShapeType.rect, { x, y: 1.8, w: 2.85, h: 1.6, fill: { color: SURF }, line: { color: '2A303B' } });
  s.addText(n, { x, y: 1.9, w: 2.85, h: 0.8, align: 'center', fontFace: MONO, fontSize: 32, bold: true, color: ACC });
  s.addText(t, { x, y: 2.7, w: 2.85, h: 0.5, align: 'center', fontFace: SANS, fontSize: 14, color: MUTED });
});
bullets(s, [
  'Defects found and fixed: guessed language saved forever, wrong footer link, LF in mailto body, heading under sticky header, header wrap at 320 px',
  'Failure handling: language file returns 500 → text stays, message shown, no JS error',
  'Live site: 54/54 in both browsers, HTTPS, headers and cookies checked; classmate tested it on a phone on 5 Dec',
], { y: 3.8, w: 12.1, h: 3.2, fontSize: 16 });

// 7 AI workflow
s = slide('AI workflow', 'Claude Code + claude-opus-5-5, 6 saved exchanges');
bullets(s, [
  'Context engineering: each prompt named the requirement IDs, files to read, constraints and output format',
  'Permissions per step: read-only for the review, no node for the first version',
  'Verbatim prompts and responses in ai/, my evaluation after each one',
  'Agentic review: verified every finding with code reading or a browser probe',
], { w: 6.4 });
s.addText([
  { text: '7 accepted', options: { color: '8FD18F', breakLine: true } },
  { text: '1 corrected', options: { color: ACC, breakLine: true } },
  { text: '3 rejected', options: { color: 'FF8F85' } },
], { x: 7.4, y: 1.9, w: 5, h: 2.4, fontFace: MONO, fontSize: 30, bold: true, valign: 'top' });
s.addText('Rejected example: aria-label "Қазақша" on the KK button would break WCAG 2.5.3 Label in Name.', { x: 7.4, y: 4.6, w: 5.3, h: 1.2, fontFace: SANS, fontSize: 15, color: MUTED });

// 8 challenges
s = slide('Challenges', 'What was harder than expected');
bullets(s, [
  'Tests that pass are not proof: my own probes found two layout bugs the suite missed',
  'A fixed scroll offset fails for one language or another: Russian nav wraps to two rows on desktop',
  'Hosting limits shape the design: no mail(), bot-check cookie, manual SSL',
  'Keeping AI text truthful: no invented facts, every personal detail entered by me',
  'Writing natural Kazakh and Russian, not machine-translated text',
], { w: 12.1 });

// 9 summary
s = slide('Report summary', 'Where everything is');
s.addTable([
  ['01_Report.pdf', 'requirements, privacy, design, tests, traceability, review, deployment, reflection'],
  ['02_Source.txt', 'github.com/fluffy-dev/tsis01-24B030984'],
  ['03_AI_Evidence.pdf', '6 exchanges verbatim + review table'],
  ['04_Demo.txt', 'https://rauan-assetov-kbtu.xo.je/, commit v1.0, known limitations'],
  ['Status', 'tagged v1.0 on 5 Dec; classmate test done; no teacher checkpoint held'],
].map(r => [{ text: r[0], options: { fontFace: MONO, color: ACC } }, { text: r[1], options: { color: TEXT } }]),
{ x: 0.6, y: 1.9, w: 12.1, colW: [3, 9.1], fontFace: SANS, fontSize: 16, fill: { color: SURF }, border: { type: 'solid', color: '2A303B', pt: 1 }, rowH: 0.7 });

pptx.writeFile({ fileName: 'submission/05_presentation.pptx' }).then(f => console.log('wrote', f));
