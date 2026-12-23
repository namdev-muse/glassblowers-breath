// The Glassblower's Breath v0.5.0 — solver + bot gates.
// BFS over (profile, heat, pigment) certifies par; random / spam /
// one-strategy bots must fail every commission; ignore-rules bots
// (solver path computed with a depth system ablated, replayed with
// it live) must fail wherever that system binds.
import * as P from '../physics.js';

let passed = 0, failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log('  PASS ' + name); }
  else { failed++; console.error('  FAIL ' + name + (extra !== undefined ? ' — ' + extra : '')); }
}

function actionsFor(level, state) {
  const acts = [{ tool: 'reheat' }];
  if (level.tools.includes('blow')) acts.push({ tool: 'blow' });
  for (const tool of ['pinch', 'paddle']) {
    if (!level.tools.includes(tool)) continue;
    for (let band = 0; band < P.BANDS; band++) acts.push({ tool, band });
  }
  if (level.tools.includes('pigment') && level.rules.pigment) {
    // Solver pruning: pigmenting a band already at its stripe colour
    // only adds moves, so no optimal path does it.
    for (let band = 0; band < P.BANDS; band++) {
      if (!state || state.pigment[band] !== level.rules.pigment[band]) {
        acts.push({ tool: 'pigment', band });
      }
    }
  }
  return acts;
}

const P5 = [1, 5, 25, 125, 625, 3125], P3 = [1, 3, 9, 27, 81, 243];
function key(s) {
  let prof = 0, pig = 0;
  for (let i = 0; i < P.BANDS; i++) {
    prof += (s.profile[i] - 1) * P5[i];
    pig += s.pigment[i] * P3[i];
  }
  return (pig * 6 + s.heat / 20) * 15625 + prof;
}

export function solve(levelIdx, cap) {
  const level = P.LEVELS[levelIdx];
  const start = P.createState(levelIdx);
  const seen = new Set([key(start)]);
  const parent = new Map();
  let frontier = [start];
  for (let depth = 0; depth <= (cap ?? level.budget); depth++) {
    for (const s of frontier) {
      if (P.matchesTarget(s)) {
        const path = [];
        let k = key(s);
        while (parent.has(k)) { const p = parent.get(k); path.unshift(p.action); k = p.prev; }
        return path;
      }
    }
    const next = [];
    for (const s of frontier) {
      const sk = key(s);
      for (const a of actionsFor(level, s)) {
        const r = P.applyAction(s, a);
        if (!r.ok || r.state.status === 'ruined') continue;
        const k = key(r.state);
        if (seen.has(k)) continue;
        seen.add(k);
        parent.set(k, { prev: sk, action: a });
        next.push(r.state);
      }
    }
    frontier = next;
    if (!frontier.length) return null;
  }
  return null;
}

const EXPECTED_PAR = [7, 8, 11, 9, 12, 13, 12, 16, 14, 14, 17, 19];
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

// Depth-system ablation: solve with one rule removed, replay that
// path with the rule live — it must not anneal. Every rule binds
// on every commission that carries it.
P.LEVELS.forEach((level, i) => {
  for (const rule of Object.keys(level.rules)) {
    const savedRules = level.rules;
    const savedTools = level.tools;
    const ablated = { ...savedRules };
    delete ablated[rule];
    level.rules = ablated;
    if (rule === 'pigment') level.tools = savedTools.filter((t) => t !== 'pigment');
    const savedBudget = level.budget;
    level.budget = savedBudget + 12; // ablated par may exceed the live budget
    const path = solve(i, level.budget);
    level.budget = savedBudget;
    level.rules = savedRules;
    level.tools = savedTools;
    check(`commission ${level.n} ignore-${rule} solver finds a path`, !!path);
    if (!path) continue;
    let s = P.createState(i);
    let denials = 0;
    for (const a of path) {
      const r = P.applyAction(s, a);
      if (r.ok) s = r.state; else denials++;
    }
    check(`commission ${level.n} ignore-${rule} bot fails (ablation binds)`,
      !P.anneal(s).ok, `denials=${denials} profile=${s.profile.join()} pigment=${s.pigment.join()}`);
  }
});

// seeded RNG (tests only — the sim itself has none)
function rng(seed) {
  let x = seed >>> 0;
  return () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 4294967296; };
}

function randomTrial(levelIdx, rand) {
  const level = P.LEVELS[levelIdx];
  const acts = actionsFor(level, null);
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

// one-strategy bots: blow-only, pinch-only, paddle-only,
// pigment-only, no-input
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
  'pigment-cycle': (s, i) => ({ tool: 'pigment', band: i % P.BANDS }),
  'no-input': () => null,
};
for (const [name, pick] of Object.entries(strategies)) {
  P.LEVELS.forEach((level, i) => {
    if (name === 'paddle-lowest' && !level.tools.includes('paddle')) return;
    if (name === 'pigment-cycle' && !level.tools.includes('pigment')) return;
    check(`${name} bot fails commission ${level.n}`, !strategyTrial(i, pick));
  });
}

console.log(`bot: ${passed} passed, ${failed} failed (pars ${pars.join('/')})`);
process.exit(failed ? 1 : 0);
