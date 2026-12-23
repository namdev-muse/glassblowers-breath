// The Glassblower's Breath v1.0.0 — sim smoke tests.
import * as P from '../physics.js';

let passed = 0, failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log('  PASS ' + name); }
  else { failed++; console.error('  FAIL ' + name + (extra !== undefined ? ' — ' + extra : '')); }
}

check('version is 1.0.0', P.VERSION === '1.0.0', P.VERSION);
check('twelve commissions', P.LEVELS.length === 12);
check('band names foot..lip', P.BAND_NAMES[0] === 'foot' && P.BAND_NAMES[5] === 'lip');

let s = P.createState(0);
check('starts at gather profile', s.profile.join() === '2,2,2,2,2,2');
check('starts white-hot', s.heat === 100 && s.moves === 0 && s.status === 'shaping');

let r = P.applyAction(s, { tool: 'blow' });
check('blow swells all but lip', r.ok && r.state.profile.join() === '3,3,3,3,3,2', r.state.profile.join());
check('blow cools by cost', r.state.heat === 80 && r.state.moves === 1);
check('input state untouched', s.profile.join() === '2,2,2,2,2,2');

r = P.applyAction(r.state, { tool: 'pinch', band: 0 });
check('pinch narrows one band', r.ok && r.state.profile.join() === '2,3,3,3,3,2');

r = P.applyAction(P.createState(0), { tool: 'paddle', band: 1 });
check('paddle sealed on commission I, named', !r.ok && /not on the bench/.test(r.reason));
r = P.applyAction(P.createState(2), { tool: 'paddle', band: 1 });
check('paddle pushes glass up', r.ok && r.state.profile.join() === '3,2,3,2,2,2', r.state.profile.join());
r = P.applyAction(P.createState(2), { tool: 'paddle', band: 5 });
check('paddle at lip refused by name', !r.ok && /no band above the lip/.test(r.reason));

// heat: four shaping moves, then stiff
s = P.createState(0);
for (let i = 0; i < 4; i++) s = P.applyAction(s, { tool: 'pinch', band: i }).state;
check('four moves cool to stiff', s.heat === 20, s.heat);
r = P.applyAction(s, { tool: 'blow' });
check('stiff glass refused by name, free', !r.ok && /too stiff/.test(r.reason) && r.state.moves === 4);
r = P.applyAction(s, { tool: 'reheat' });
check('reheat restores heat, costs a move', r.ok && r.state.heat === 100 && r.state.moves === 5);
r = P.applyAction(P.createState(0), { tool: 'reheat' });
check('reheat at white-hot refused', !r.ok && /white-hot/.test(r.reason));

// named refusals
s = P.createState(0); s.profile = [1, 5, 5, 5, 5, 5];
check('pinch at minimum refused', !P.applyAction(s, { tool: 'pinch', band: 0 }).ok);
s.profile = [5, 5, 5, 5, 5, 5];
check('blow at maximum refused', !P.applyAction(s, { tool: 'blow' }).ok);
s = P.createState(2); s.profile = [3, 3, 5, 2, 2, 2];
check('paddle into full band refused', !P.applyAction(s, { tool: 'paddle', band: 1 }).ok);
check('unknown tool refused', !P.applyAction(P.createState(0), { tool: 'hammer' }).ok);

// anneal verdicts
r = P.anneal(P.createState(0));
check('anneal wrong profile names band count', !r.ok && r.wrong >= 1 && /disagree/.test(r.reason));
s = P.createState(0); s.profile = [...P.LEVELS[0].target];
r = P.anneal(s);
check('anneal exact profile settles', r.ok && r.state.status === 'annealed');
check('settled vessel refuses tools', !P.applyAction(r.state, { tool: 'blow' }).ok);

// budget ruin
s = P.createState(0);
for (let i = 0; i < 40 && s.status === 'shaping'; i++) {
  const a = s.heat < P.STIFF_BELOW ? { tool: 'reheat' } : (i % 2 ? { tool: 'pinch', band: 0 } : { tool: 'blow' });
  const rr = P.applyAction(s, a);
  s = rr.ok ? rr.state : P.applyAction(s, { tool: 'reheat' }).state;
}
check('over-budget gather is ruined', s.status === 'ruined', s.status + ' moves=' + s.moves);

// ranks
check('rank S at par', P.rankFor(7, 7) === 'S');
check('rank A near par', P.rankFor(10, 7) === 'A');
check('rank B beyond', P.rankFor(11, 7) === 'B');

// depth systems unsealed at M4: sag / pigment / annealing
check('sag slumps widest wider, thins band above',
  P.sagProfile([2, 4, 3, 2, 2, 2]).join() === '2,5,2,2,2,2', P.sagProfile([2, 4, 3, 2, 2, 2]).join());
check('sag changes profile (ablation binds)', P.sagProfile([2, 2, 2, 2, 2, 2]).join() !== '2,2,2,2,2,2');
check('sag band is widest, lowest on ties', P.sagBand([3, 3, 2, 2, 2, 2]) === 0);
check('sag rests when every band is full', P.sagBand([5, 5, 5, 5, 5, 5]) === -1);
check('pigment match exact', P.pigmentMatches([0, 1, 0, 2, 0, 0], [0, 1, 0, 2, 0, 0]));
check('pigment mismatch detected', !P.pigmentMatches([0, 0, 0, 0, 0, 0], [0, 1, 0, 2, 0, 0]));
check('annealing cracks sharp steps', P.annealingCracks([5, 2, 2, 2, 2, 2]).join() === '0');
check('annealing passes gentle profiles', P.annealingCracks([3, 4, 4, 3, 2, 2]).length === 0);
check('every target is anneal-safe', P.LEVELS.every((l) => P.annealingCracks(l.target).length === 0));


// M4 systems live on the second day
check('VII carries sag alone', !!P.LEVELS[6].rules.sag && !P.LEVELS[6].rules.pigment && !P.LEVELS[6].rules.annealing);
check('VIII carries pigment alone', !!P.LEVELS[7].rules.pigment && !P.LEVELS[7].rules.sag && !P.LEVELS[7].rules.annealing);
check('IX carries annealing alone', !!P.LEVELS[8].rules.annealing && !P.LEVELS[8].rules.sag && !P.LEVELS[8].rules.pigment);
check('XII carries all three systems',
  !!P.LEVELS[11].rules.sag && !!P.LEVELS[11].rules.pigment && !!P.LEVELS[11].rules.annealing);
check('pigment rod only where stripes are asked',
  P.LEVELS.every((l) => l.tools.includes('pigment') === !!l.rules.pigment));

// sag binds through reheat on VII
s = P.createState(6); s.heat = 20;
const beforeSag = [...s.profile];
r = P.applyAction(s, { tool: 'reheat' });
check('reheat on VII slumps the gather', r.ok && r.state.profile.join() !== beforeSag.join(),
  beforeSag.join() + ' -> ' + r.state.profile.join());
s = P.createState(0); s.heat = 20;
r = P.applyAction(s, { tool: 'reheat' });
check('reheat on I is a plain reset (no sag yet)',
  r.ok && r.state.profile.join() === P.LEVELS[0].start.join());

// pigment rod cycles clear -> teal -> amber, costs heat
s = P.createState(7);
r = P.applyAction(s, { tool: 'pigment', band: 1 });
check('pigment lays teal first', r.ok && r.state.pigment[1] === 1 && r.state.heat === 80);
r = P.applyAction(r.state, { tool: 'pigment', band: 1 });
check('pigment cycles to amber', r.ok && r.state.pigment[1] === 2);
r = P.applyAction(r.state, { tool: 'pigment', band: 1 });
check('pigment cycles back to clear', r.ok && r.state.pigment[1] === 0);
r = P.applyAction(P.createState(0), { tool: 'pigment', band: 1 });
check('pigment sealed on commission I, named', !r.ok && /not on the bench/.test(r.reason));
s = P.createState(7); s.heat = 20;
r = P.applyAction(s, { tool: 'pigment', band: 1 });
check('pigment refuses stiff glass', !r.ok && /too stiff/.test(r.reason));

// anneal names stripe disagreement
s = P.createState(7); s.profile = [...P.LEVELS[7].target];
r = P.anneal(s);
check('anneal names stripe disagreement', !r.ok && r.wrongPigment >= 1 && /stripes disagree/.test(r.reason));
s.pigment = [...P.LEVELS[7].rules.pigment];
check('anneal settles with stripes matched', P.anneal(s).ok);

// annealing law: sharp step refuses the glory hole, free
s = P.createState(8); s.profile = [5, 2, 2, 2, 2, 2]; s.heat = 20;
r = P.applyAction(s, { tool: 'reheat' });
check('sharp step refuses reheat by name, free',
  !r.ok && /sharp step/.test(r.reason) && r.state.moves === 0 && r.state.heat === 20);
s.profile = [4, 2, 2, 2, 2, 2];
check('gentle step reheats fine', P.applyAction(s, { tool: 'reheat' }).ok);
s = P.createState(0); s.profile = [5, 2, 2, 2, 2, 2]; s.heat = 20;
check('sharp step allowed before the law (commission I)', P.applyAction(s, { tool: 'reheat' }).ok);

// M5 legibility: anneal names the disagreeing bands, not just a count
s = P.createState(0); s.profile = [3, 4, 4, 3, 2, 4];
r = P.anneal(s);
check('anneal names the lip', !r.ok && /the lip disagrees/.test(r.reason), r.reason);
s = P.createState(7); s.profile = [...P.LEVELS[7].target];
r = P.anneal(s);
check('anneal names stripe bands', !r.ok && /stripes disagree on the belly/.test(r.reason), r.reason);
// deadlock (sharp + stiff) names the free restart; sharp + hot does not
s = P.createState(8); s.profile = [5, 2, 2, 2, 2, 2]; s.heat = 20;
r = P.applyAction(s, { tool: 'reheat' });
check('deadlock names free restart', !r.ok && /restart \(R\) is free/.test(r.reason), r.reason);
s.heat = 60;
r = P.applyAction(s, { tool: 'reheat' });
check('sharp but hot: smooth-first advice only', !r.ok && !/restart/.test(r.reason), r.reason);

console.log(`smoke: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
