// The Glassblower's Breath v1.0.0 — tail check: shipped files,
// version strings, identity hygiene.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let passed = 0, failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log('  PASS ' + name); }
  else { failed++; console.error('  FAIL ' + name + (extra !== undefined ? ' — ' + extra : '')); }
}

for (const f of ['index.html', 'style.css', 'game.js', 'physics.js', 'README.md',
  'docs/DEVLOG.md', 'favicon.svg', 'LICENSE', 'package.json']) {
  check(`ships ${f}`, fs.existsSync(path.join(ROOT, f)));
}
const pkg = JSON.parse(read('package.json'));
check('package version 1.0.0', pkg.version === '1.0.0', pkg.version);
const index = read('index.html');
check('style cache-bust 1.0.0', index.includes('style.css?v=1.0.0'));
check('game cache-bust 1.0.0', index.includes('game.js?v=1.0.0'));
check('title present', index.includes("The Glassblower's Breath"));
const game = read('game.js');
check('game.js header version 1.0.0', game.includes("Glassblower's Breath v1.0.0"));
check('physics import cache-bust 1.0.0', game.includes("physics.js?v=1.0.0"));
check('test hook window.__glassblower', game.includes('window.__glassblower'));
check('DPR capped at 2', game.includes('Math.min(devicePixelRatio || 1, 2)'));
check('deep links supported', game.includes("params.get('level')"));
check('par table matches solver', game.includes('PAR = [7, 8, 11, 9, 12, 13, 12, 16, 14, 14, 17, 19]'));
const physics = read('physics.js');
check('physics header version 1.0.0', physics.includes("Glassblower's Breath v1.0.0"));
check('physics VERSION 1.0.0', physics.includes("VERSION = '1.0.0'"));
check('sim has no DOM', !physics.includes('document.') && !physics.includes('window.'));
check('sim has no Math.random', !physics.includes('Math.random'));
const readme = read('README.md');
check('README names the depth systems',
  /sag/i.test(readme) && /pigment/i.test(readme) && /annealing/i.test(readme));
check('DEVLOG has v1.0.0 entry', read('docs/DEVLOG.md').includes('v1.0.0'));
check('LICENSE is MIT', read('LICENSE').includes('MIT License'));

const banned = 'ne' + 'on';
for (const f of ['index.html', 'style.css', 'game.js', 'physics.js', 'README.md', 'docs/DEVLOG.md']) {
  check(`no banned glow-word in ${f}`, !read(f).toLowerCase().includes(banned));
  check(`no placeholder text in ${f}`, !/lorem|TODO|FIXME|placeholder/i.test(read(f)));
}

console.log(`tail-check: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
