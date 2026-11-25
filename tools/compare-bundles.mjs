// Equivalence check used in Phase 0: compares the script inside two DispatchSim single-file builds.
// Both scripts are re-printed by esbuild (same formatter, ASCII escapes) and parsed. Every top-level
// declaration inside the IIFE (function, class, each variable declarator) is compared by name, so module
// order and esbuild's merging of `var` statements do not matter. Identifiers are normalised by dropping
// esbuild's numeric rename suffixes (S2 -> S, useState5 -> useState); both scripts get the same esbuild
// syntax minification first, so hand-written and generated code are printed the same way.
//   node tools/compare-bundles.mjs legacy/3.4.1/DispatchSim-3.4.1.html dist/DispatchSim.html
// Exit code 0 = equivalent, 1 = differences (listed by name). SHOW=1 prints both versions of each difference.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const acorn = (() => { try { return require('acorn'); } catch { return createRequire('/opt/npm-tools/node_modules/')('acorn'); } })();
const esbuild = process.env.ESBUILD || ['node_modules/.bin/esbuild', '/opt/npm-tools/node_modules/.bin/esbuild'].find(existsSync) || 'esbuild';
const dir = mkdtempSync(join(tmpdir(), 'dscmp-'));
const norm = s => s.replace(/\b([A-Za-z_$][A-Za-z_$]*?)\d+\b/g, '$1')
  .replace(/\b([A-Za-z_$][\w$]*): \1\b(?=\s*[,}])/g, '$1')         // { useMemo: useMemo } -> { useMemo }
  .replace(/^class ([\w$]+) extends/, '$1 = class extends')          // bundler prints top-level classes as expressions
  .replace(/\bconst\b/g, 'let')                                       // bundler prints const as let
  .replace(/\s+/g, ' ').trim();

function decls(file, tag) {
  const html = readFileSync(file, 'utf8');
  const i = html.indexOf('<script>'), j = html.indexOf('</script>', i);
  const src = join(dir, tag + '.js'); writeFileSync(src, html.slice(i + 8, j));
  const code = execFileSync(esbuild, [src, '--format=esm', '--minify-syntax', '--log-level=error'], { maxBuffer: 64e6 }).toString();
  const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module' });
  const iife = ast.body.find(n => n.type === 'ExpressionStatement');
  const body = iife.expression.callee.body.body;
  const map = new Map(); let k = 0;
  const put = (name, node) => { name = norm(name); while (map.has(name)) name += '#'; map.set(name, norm(code.slice(node.start, node.end))); };
  for (const n of body) {
    if (n.type === 'FunctionDeclaration' || n.type === 'ClassDeclaration') put(n.id.name, n);
    else if (n.type === 'VariableDeclaration') for (const d of n.declarations) put(d.id.type === 'Identifier' ? d.id.name : 'destructure:' + code.slice(d.id.start, d.id.end), d);
    else put('statement' + (k++) + ':' + code.slice(n.start, n.start + 40), n);
  }
  return map;
}

const [a, b] = process.argv.slice(2);
const A = decls(a, 'a'), B = decls(b, 'b');
const names = new Set([...A.keys(), ...B.keys()]);
let same = 0; const diff = [];
for (const n of names) { if (A.get(n) === B.get(n)) same++; else diff.push(n); }
console.log(`declarations: ${A.size} in ${a}, ${B.size} in ${b}; identical: ${same}; different: ${diff.length}`);
for (const n of diff) {
  console.log(`  ${!A.has(n) ? 'only in second' : !B.has(n) ? 'only in first ' : 'changed       '}  ${n.slice(0, 80)}`);
  if (process.env.SHOW && A.has(n) && B.has(n)) {
    const x = A.get(n), y = B.get(n); let p = 0; while (x[p] === y[p]) p++;
    console.log(`      first : …${x.slice(Math.max(0, p - 80), p + 160)}\n      second: …${y.slice(Math.max(0, p - 80), p + 160)}`);
  }
}
process.exit(diff.length ? 1 : 0);
