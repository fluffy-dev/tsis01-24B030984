// Lists personal-fact placeholders ([[FACT:KEY]]) that still need real values. Exit code 1 if any remain.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const skip = new Set(['node_modules', '.git', 'evidence', 'ai', 'submission']);
const found = new Map();
(function walk(dir) {
  for (const f of readdirSync(dir)) {
    if (skip.has(f)) continue;
    const p = join(dir, f);
    if (statSync(p).isDirectory()) { walk(p); continue; }
    if (!/\.(html|json|md|csv|txt)$/.test(f)) continue;
    for (const m of readFileSync(p, 'utf8').matchAll(/\[\[FACT:([A-Z0-9_]+)\]\]/g))
      found.set(m[1], (found.get(m[1]) || new Set()).add(p));
  }
})('.');
for (const [k, files] of [...found].sort()) console.log(k.padEnd(18), [...files].join(', '));
console.log(found.size ? `${found.size} fact placeholders left` : 'no fact placeholders left');
process.exitCode = found.size ? 1 : 0;
