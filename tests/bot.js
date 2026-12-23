// The Glassblower's Breath v0.3.0 — solver + bot gates.
// BFS over (profile, heat) certifies par; random / spam /
// one-strategy bots must fail every commission.
import * as P from '../physics.js';

let passed = 0, failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log('  PASS ' + name); }
  else { failed++; console.error('  FAIL ' + name + (extra !== undefined ? ' — ' + extra : '')); }
}

function actionsFor(level) {
  const acts = [{ tool: 'reheat' }];
  if (level.tools.includes('blow')) acts.push({ tool: 'blow' });
  for (const tool of ['pinch', 'paddle']) {
    if (!level.tools.includes(tool)) continue;
    for (let band = 0; band < P.BANDS; band++) acts.push({ tool, band });
  }
  return acts;
}

export function solve(levelIdx) {
  const level = P.LEVELS[levelIdx];
  const start = P.createState(levelIdx);
  const key = (s) => s.profile.join() + '|' + s.heat;
  const seen = new Set([key(start)]);
  const queue = [{ state: start, path: [] }];
  while (queue.length) {
    const { state, path } = queue.shift();
    if (P.matchesTarget(state)) return path;
    if (path.length >= level.budget) continue;
    for (const a of actionsFor(level)) {
      const r = P.applyAction(state, a);
      if (!r.ok || r.state.status === 'ruined') continue;
      const k = key(r.state);
      if (seen.has(k)) continue;
      seen.add(k);
      queue.push({ state: r.state, path: [...path, a] });
    }
  }
  return null;
}

const EXPECTED_PAR = [7, 8, 11, 9, 12, 13, 11, 14, 16, 13, 17, 18];
const pars = [];
P.LEVELS.forEach((level, i) => {
  const path = solve(i);
  check(`commission ${level.n} solver finds a shaping`, !!path);
  if (!path) return;
  pars.push(path.length);
  check(`commission ${level.n} par is ${EXPECTED_PAR[i]}`, path.length === EXPECTED_PAR[i], path.length);
  check(`commission ${level.n} budget leaves slack`, level.budget >= path.length + 5);
  // replay the solver path through the public sim
  let s = P.createState(i);
  for (const a of path) s = P.applyAction(s, a).state;
  check(`commission ${level.n} solver path anneals`, P.anneal(s).ok);
});

// seeded RNG (tests only — the sim itself has none)
function rng(seed) {
  let x = seed >>> 0;
  return () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 4294967296; };
}

function randomTrial(levelIdx, rand) {
  const level = P.LEVELS[levelIdx];
  const acts = actionsFor(level);
  let s = P.createState(levelIdx);
  for (let i = 0; i < level.budget; i++) {
    if (P.matchesTarget(s)) return true;
    const r = P.applyAction(s, acts[Math.floor(rand() * acts.length)]);
    if (r.ok) s = r.state;
    if (s.status === 'ruined') return P.matchesTarget(s);
  }
  return P.matchesTarget(s);
}

P.LEVELS.forEach((level, i) => {
  const rand = rng(1234 + i);
  let clears = 0;
  const trials = 4000;
  for (let t = 0; t < trials; t++) if (randomTrial(i, rand)) clears++;
  const pct = (100 * clears / trials).toFixed(2);
  console.log(`  commission ${level.n}: random bot clears ${pct}% (${trials} trials)`);
  check(`commission ${level.n} random bot fails`, clears / trials < 0.02, pct + '%');
});

// one-strategy bots: blow-only, pinch-only, paddle-only, no-input
function strategyTrial(levelIdx, pick) {
  const level = P.LEVELS[levelIdx];
  let s = P.createState(levelIdx);
  for (let i = 0; i < level.budget * 2; i++) {
    if (P.matchesTarget(s)) return true;
    if (s.status !== 'shaping') return false;
    const a = s.heat < P.STIFF_BELOW ? { tool: 'reheat' } : pick(s, i);
    if (!a) return P.matchesTarget(s);
    const r = P.applyAction(s, a);
    if (!r.ok) {
      const rr = P.applyAction(s, { tool: 'reheat' });
      if (!rr.ok) return P.matchesTarget(s);
      s = rr.state;
    } else s = r.state;
  }
  return P.matchesTarget(s);
}
const strategies = {
  'blow-only': () => ({ tool: 'blow' }),
  'pinch-lowest': (s) => ({ tool: 'pinch', band: s.profile.indexOf(Math.max(...s.profile)) }),
  'paddle-lowest': (s) => ({ tool: 'paddle', band: Math.min(4, s.profile.indexOf(Math.max(...s.profile))) }),
  'no-input': () => null,
};
for (const [name, pick] of Object.entries(strategies)) {
  P.LEVELS.forEach((level, i) => {
    if (name === 'paddle-lowest' && !level.tools.includes('paddle')) return;
    check(`${name} bot fails commission ${level.n}`, !strategyTrial(i, pick));
  });
}

console.log(`bot: ${passed} passed, ${failed} failed (pars ${pars.join('/')})`);
process.exit(failed ? 1 : 0);
