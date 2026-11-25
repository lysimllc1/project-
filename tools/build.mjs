// Phase 0 build: bundles src/ with esbuild and assembles the single-file game exactly like the 3.4.1 release.
// Output:
//   dist/app.js              the bundled script
//   dist/DispatchSim.html    single self-contained file (what players download)
//   dist/index.html          same file, for static hosting (GitHub Pages preview)
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const r = p => readFileSync(join(root, p), 'utf8');
const esbuild = process.env.ESBUILD
  || [join(root, 'node_modules/.bin/esbuild'), '/opt/npm-tools/node_modules/.bin/esbuild'].find(existsSync)
  || 'esbuild';

mkdirSync(join(root, 'dist'), { recursive: true });
// Build id shown in the interface: short git commit (+ "-dirty" with uncommitted changes) and UTC date.
let commit = 'nogit';
try { commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: root }).toString().trim(); if (execFileSync('git', ['status', '--porcelain', '--', 'src'], { cwd: root }).toString().trim()) commit += '-dirty'; } catch { }
const buildId = process.env.DS_BUILD_ID || `${commit} ${new Date().toISOString().slice(0, 10)}`;
execFileSync(esbuild, ['src/ui/main.jsx', '--bundle', '--format=iife', '--target=es2020',
  '--jsx-factory=React.createElement', '--jsx-fragment=React.Fragment',
  '--minify-whitespace', '--minify-syntax', '--outfile=dist/app.js', '--log-level=warning', `--define:__DS_BUILD__=${JSON.stringify(buildId)}`], { cwd: root, stdio: 'inherit' });

const app = r('dist/app.js');
if (app.includes('</script')) throw new Error('bundle contains </script and cannot be inlined');

// Document head normally supplied by the artifact host, then the 3.4.1 unread-highlight styles.
const skeleton = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
  + '<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0}[hidden]{display:none!important}</style>'
  + '<style>' + r('src/styles/v341-unread.css') + '</style></head><body>';

let page = r('src/index.html');
const mainStyleEnd = page.indexOf('</style>');
if (mainStyleEnd < 0) throw new Error('main <style> not found in src/index.html');
page = page.slice(0, mainStyleEnd) + r('src/styles/v341-refresh.css') + page.slice(mainStyleEnd);
const tag = '<script src="app.js"></script>';
if (!page.includes(tag)) throw new Error('app.js script tag not found');
page = page.replace(tag, () => '<script>' + app + '\n</script>');

const html = skeleton + page.replace(/\n$/, '') + r('src/styles/v341-tail.html') + '<style>' + r('src/styles/phase0.css').trim() + '</style>' + '</body></html>';
writeFileSync(join(root, 'dist/DispatchSim.html'), html);
writeFileSync(join(root, 'dist/index.html'), html);
for (const f of ['manifest.json', 'icon.svg']) if (existsSync(join(root, 'src', f))) copyFileSync(join(root, 'src', f), join(root, 'dist', f));
console.log(`built dist/DispatchSim.html (${(html.length / 1024).toFixed(0)} KB), dist/app.js (${(app.length / 1024).toFixed(0)} KB)`);
