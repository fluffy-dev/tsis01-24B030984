// Assembles the Markdown sources for the two PDFs into an output folder.
// Usage: node tools/build-report.mjs <outDir>   (then tools/md2pdf.sh prints them)
import { readFileSync, writeFileSync, readdirSync, cpSync, mkdirSync } from 'node:fs';

const out = process.argv[2];
mkdirSync(out, { recursive: true });
cpSync('docs', `${out}/docs`, { recursive: true });

const demote = md => md.replace(/^(#{1,5}) /gm, '#$1 ');
const csv = f => {
  // shortcut: simple CSV parser (quotes, commas), enough for our two files
  const rows = [];
  for (const line of readFileSync(f, 'utf8').trim().split('\n')) {
    const cells = []; let cur = '', q = false;
    for (const ch of line) {
      if (ch === '"') q = !q; else if (ch === ',' && !q) { cells.push(cur); cur = ''; } else cur += ch;
    }
    cells.push(cur); rows.push(cells);
  }
  const [head, ...body] = rows;
  return body.map(r => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
};
const esc = s => String(s).replace(/\|/g, '\\|').replace(/</g, '&lt;');
const table = (cols, rows) => `| ${cols.join(' | ')} |\n|${cols.map(() => ' --- ').join('|')}|\n` +
  rows.map(r => `| ${r.map(esc).join(' | ')} |`).join('\n') + '\n';

const sub = JSON.parse(readFileSync('submission.json', 'utf8'));
const reqs = csv('docs/requirements.csv'), tests = csv('docs/tests.csv');
const doc = n => demote(readFileSync(`docs/${n}`, 'utf8'));

let report = `# TSIS #01 Report: Personal website\n\n` +
  `**${sub.full_name}** · ${sub.student_id} · group ${sub.group || '—'} · KBTU, Software Engineering\n\n` +
  `Site: ${sub.site_url} · Repository: ${sub.repo_url} · Release: ${sub.release_tag} · AI tool: ${sub.vibe_platform}\n\n`;
for (const f of ['01_requirements.md']) report += doc(f) + '\n';
report += `## Requirements table (requirements.csv)\n\n` + table(['ID', 'Type', 'Parent', 'Text', 'Priority', 'Iteration'],
  reqs.map(r => [r.id, r.type, r.parent, r.text, r.priority, r.iteration])) + '\n';
for (const f of ['02_content_privacy.md', '03_design.md', '04_testing.md']) report += doc(f) + '\n';
report += `## Traceability: acceptance criteria to tests\n\n` + table(['AC', 'Story', 'Requirement', 'Tests', 'Result'],
  reqs.filter(r => r.type === 'AC').map(ac => {
    const us = reqs.find(r => r.id === ac.parent);
    const ts = tests.filter(t => t.ac_id === ac.id);
    // the latest row decides; an earlier FAIL is shown as history
    const result = !ts.length ? 'not tested' : ts.at(-1).result + (ts.some(t => t.result === 'FAIL') && ts.at(-1).result === 'PASS' ? ' (after fix)' : '');
    return [ac.id, ac.parent, us?.parent ?? '', ts.map(t => t.test_id).join(', ') || 'none', result];
  })) + '\n';
report += `## Test log (tests.csv)\n\n` + table(['Test', 'AC', 'Category', 'Steps', 'Expected', 'Actual', 'Result', 'Date', 'Evidence', 'Fix'],
  tests.map(t => [t.test_id, t.ac_id, t.category, t.steps, t.expected, t.actual, t.result, t.date, t.evidence, t.fix])) + '\n';
for (const f of ['05_ai_review.md', '06_deployment.md', '07_reflection.md', '08_checkpoints.md']) report += doc(f) + '\n';
writeFileSync(`${out}/docs/REPORT.md`, report);

let ai = `# TSIS #01 AI Evidence\n\n**${sub.full_name}** · ${sub.student_id} · tool: ${sub.vibe_platform}\n\n` +
  `Exact prompts and complete responses of every saved exchange, followed by my evaluation and the agentic review.\n\n`;
for (const f of readdirSync('ai').filter(f => /^exchange-\d+\.md$/.test(f)).sort()) {
  const src = readFileSync(`ai/${f}`, 'utf8');
  const [, fm, body] = src.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  const meta = Object.fromEntries(fm.split('\n').map(l => [l.slice(0, l.indexOf(':')), l.slice(l.indexOf(':') + 1).trim()]));
  ai += `## Exchange ${meta.id}: ${meta.stage}\n\nDate: ${meta.date} · Tool: ${meta.tool} · Model: ${meta.model}\n\n` + demote(demote(body)) + '\n';
}
ai += doc('05_ai_review.md');
writeFileSync(`${out}/docs/AI_EVIDENCE.md`, ai);
console.log(`wrote ${out}/docs/REPORT.md and AI_EVIDENCE.md`);
