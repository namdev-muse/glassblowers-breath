// The Glassblower's Breath v0.3.0 — pure deterministic sim.
// No DOM, no randomness: the browser only animates what this decides.
//
// One verb: shape. A gather of molten glass hangs on the blowpipe in
// six bands (foot to lip), each with a radius 1..5. Blowing swells
// every band but the lip; the jacks narrow one band; the paddle
// pushes glass from one band into the one above. Every shaping move
// cools the glass; stiff glass refuses tools until it is reheated in
// the glory hole, and reheating costs a move too. Anneal when the
// profile matches the commission card exactly. Rank is graded
// against solver par (certified in the tests, never shown as a
// solution — par is a count, not a sequence).
//
// Depth systems are defined and ablation-tested here from M1, sealed
// in the UI as "?" chips until M4 unseals them one at a time:
//   sag      — reheating lets gravity pull the widest band wider.
//   pigment  — bands carry a colour stripe the commission specifies.
//   annealing— adjacent bands differing by 3+ crack in the lehr.

export const VERSION = '0.3.0';
export const BANDS = 6;
export const BAND_NAMES = ['foot', 'belly', 'shoulder', 'neck', 'collar', 'lip'];
export const MIN_R = 1;
export const MAX_R = 5;
export const HEAT_MAX = 100;
export const HEAT_COST = 20;
export const STIFF_BELOW = 40; // shaping needs heat >= this

export const TOOLS = ['blow', 'pinch', 'paddle'];

export const LEVELS = [
  {
    n: 1, name: 'First Gather', vessel: 'a squat jar for the apothecary',
    start: [2, 2, 2, 2, 2, 2], target: [3, 4, 4, 3, 2, 2],
    tools: ['blow', 'pinch'], budget: 14,
    hint: 'Blowing swells every band but the lip. The jacks narrow one band. Four moves of heat, then the glory hole.',
    rules: {},
  },
  {
    n: 2, name: "The Bottle", vessel: 'a tall bottle for the cellar',
    start: [2, 2, 2, 2, 2, 2], target: [4, 4, 3, 3, 2, 1],
    tools: ['blow', 'pinch'], budget: 15,
    hint: 'A wide foot, a narrow lip. The lip never swells — it only ever narrows under the jacks.',
    rules: {},
  },
  {
    n: 3, name: 'The Amphora', vessel: 'an amphora for the harbour master',
    start: [3, 3, 2, 2, 2, 2], target: [2, 3, 5, 4, 2, 1],
    tools: ['blow', 'pinch', 'paddle'], budget: 18,
    hint: 'The paddle pushes glass upward: one band narrows, the band above swells. Build the shoulder from below.',
    rules: {},
  },
  {
    n: 4, name: 'The Decanter', vessel: 'a flared decanter for the vintner',
    start: [2, 3, 2, 2, 3, 3], target: [5, 4, 3, 4, 4, 4],
    tools: ['blow', 'pinch', 'paddle'], budget: 16,
    hint: 'The lip can grow after all — paddle glass up from the collar. Blowing will never widen it.',
    rules: {},
  },
  {
    n: 5, name: 'The Alembic', vessel: 'an alembic for the distiller',
    start: [3, 3, 3, 3, 2, 2], target: [5, 3, 3, 3, 2, 4],
    tools: ['blow', 'pinch', 'paddle'], budget: 17,
    hint: 'Plan the heat before you spend it: a heavy foot, a narrow collar, and a lip fed from below.',
    rules: {},
  },
  {
    n: 6, name: 'The Retort', vessel: 'a retort for the alchemist',
    start: [2, 3, 2, 2, 2, 2], target: [5, 3, 2, 4, 3, 4],
    tools: ['blow', 'pinch', 'paddle'], budget: 19,
    hint: 'Everything at once: a heavy foot, a pinched waist, a flared lip — and the heat to pay for all three.',
    rules: {},
  },
  {
    n: 7, name: 'The Ewer', vessel: 'an ewer for the bishop\'s table',
    start: [3, 3, 3, 3, 2, 3], target: [5, 4, 2, 4, 5, 4],
    tools: ['blow', 'pinch', 'paddle'], budget: 17,
    hint: 'A second day at the furnace. A heavy foot and a wide collar, with the shoulder pinched between them.',
    rules: {},
  },
  {
    n: 8, name: 'The Flagon', vessel: 'a flagon for the innkeeper',
    start: [2, 2, 3, 3, 2, 2], target: [2, 4, 5, 5, 4, 5],
    tools: ['blow', 'pinch', 'paddle'], budget: 20,
    hint: 'Top-heavy and proud of it: keep the foot narrow while everything above it swells.',
    rules: {},
  },
  {
    n: 9, name: 'The Urn', vessel: 'an urn for the old lighthouse keeper',
    start: [2, 2, 2, 2, 2, 2], target: [5, 3, 1, 3, 5, 4],
    tools: ['blow', 'pinch', 'paddle'], budget: 22,
    hint: 'The waist is a single breath of glass. Build wide, then pinch the shoulder down to almost nothing.',
    rules: {},
  },
  {
    n: 10, name: 'The Chalice', vessel: 'a chalice for the guild feast',
    start: [3, 2, 3, 3, 3, 3], target: [1, 3, 5, 3, 5, 5],
    tools: ['blow', 'pinch', 'paddle'], budget: 19,
    hint: 'A stem you could snap with a look, and a bowl fed entirely from below. Paddle, do not blow.',
    rules: {},
  },
  {
    n: 11, name: 'The Pilgrim Flask', vessel: 'a flask for the road to the shrine',
    start: [3, 3, 3, 2, 3, 3], target: [1, 2, 1, 3, 5, 5],
    tools: ['blow', 'pinch', 'paddle'], budget: 23,
    hint: 'Almost nothing at the bottom, everything at the top. Every wide band up there was pushed up by hand.',
    rules: {},
  },
  {
    n: 12, name: "The Master's Vase", vessel: 'a vase for the master\'s own mantel',
    start: [3, 2, 2, 2, 3, 2], target: [3, 2, 3, 5, 5, 5],
    tools: ['blow', 'pinch', 'paddle'], budget: 25,
    hint: 'The last card on the board: a quiet foot and belly, then neck, collar and lip all at full width.',
    rules: {},
  },
];

export function createState(levelIdx) {
  const level = LEVELS[levelIdx];
  return {
    level: levelIdx,
    profile: [...level.start],
    heat: HEAT_MAX,
    moves: 0,
    status: 'shaping', // shaping | annealed | ruined
    pigment: Array(BANDS).fill(0),
  };
}

const clone = (s) => ({ ...s, profile: [...s.profile], pigment: [...s.pigment] });

// --- depth systems (sealed until M4; defined + tested from M1) ---
// Sag: a reheat lets the widest band (lowest on ties) slump one wider.
export function sagProfile(profile) {
  const p = [...profile];
  let widest = -1;
  for (let i = 0; i < BANDS; i++) {
    if (p[i] < MAX_R && (widest < 0 || p[i] > p[widest])) widest = i;
  }
  if (widest >= 0) p[widest] += 1;
  return p;
}
// Pigment: commission stripe per band (0 clear, 1 teal, 2 amber).
export function pigmentMatches(pigment, target) {
  return pigment.every((c, i) => c === target[i]);
}
// Annealing: adjacent bands differing by 3+ crack in the lehr.
export function annealingCracks(profile) {
  const cracks = [];
  for (let i = 0; i + 1 < BANDS; i++) {
    if (Math.abs(profile[i] - profile[i + 1]) >= 3) cracks.push(i);
  }
  return cracks;
}

// action: {tool:'blow'} | {tool:'pinch'|'paddle', band} | {tool:'reheat'}
// Returns {ok, state, reason?} — refusals are named and cost nothing.
export function applyAction(state, action) {
  const level = LEVELS[state.level];
  if (state.status !== 'shaping') {
    return { ok: false, state, reason: state.status === 'annealed'
      ? 'That vessel is already annealed.' : 'That gather is ruined — start again (R).' };
  }
  if (action.tool === 'reheat') {
    if (state.heat >= HEAT_MAX) {
      return { ok: false, state, reason: 'The glass is already white-hot.' };
    }
    const s = clone(state);
    s.heat = HEAT_MAX;
    if (level.rules.sag) s.profile = sagProfile(s.profile);
    s.moves += 1;
    return finishMove(s, level);
  }
  if (!TOOLS.includes(action.tool)) {
    return { ok: false, state, reason: 'No such tool on the bench.' };
  }
  if (!level.tools.includes(action.tool)) {
    return { ok: false, state, reason: `The ${action.tool} is not on the bench for this commission.` };
  }
  if (state.heat < STIFF_BELOW) {
    return { ok: false, state, reason: 'The glass is too stiff — reheat it in the glory hole (H).' };
  }
  const s = clone(state);
  if (action.tool === 'blow') {
    let changed = false;
    for (let i = 0; i < BANDS - 1; i++) {
      if (s.profile[i] < MAX_R) { s.profile[i] += 1; changed = true; }
    }
    if (!changed) return { ok: false, state, reason: 'The gather can swell no wider.' };
  } else {
    const band = action.band;
    if (!Number.isInteger(band) || band < 0 || band >= BANDS) {
      return { ok: false, state, reason: 'Pick a band of the vessel.' };
    }
    if (s.profile[band] <= MIN_R) {
      return { ok: false, state, reason: `The ${BAND_NAMES[band]} is already as narrow as glass allows.` };
    }
    if (action.tool === 'pinch') {
      s.profile[band] -= 1;
    } else { // paddle: push glass into the band above
      if (band >= BANDS - 1) {
        return { ok: false, state, reason: 'There is no band above the lip to push glass into.' };
      }
      if (s.profile[band + 1] >= MAX_R) {
        return { ok: false, state, reason: `The ${BAND_NAMES[band + 1]} can take no more glass.` };
      }
      s.profile[band] -= 1;
      s.profile[band + 1] += 1;
    }
  }
  s.heat -= HEAT_COST;
  s.moves += 1;
  return finishMove(s, level);
}

function finishMove(s, level) {
  if (s.moves > level.budget && !matchesTarget(s)) s.status = 'ruined';
  return { ok: true, state: s };
}

export function matchesTarget(state) {
  const level = LEVELS[state.level];
  if (!state.profile.every((r, i) => r === level.target[i])) return false;
  if (level.rules.pigment && !pigmentMatches(state.pigment, level.rules.pigment)) return false;
  return true;
}

// Anneal: free to attempt, named verdict. Wrong profile names how
// many bands disagree (the card is visible; the moves are not).
export function anneal(state) {
  const level = LEVELS[state.level];
  if (state.status !== 'shaping') {
    return { ok: false, state, reason: 'That vessel is already settled.' };
  }
  const wrong = state.profile.filter((r, i) => r !== level.target[i]).length;
  if (wrong > 0) {
    return { ok: false, state, wrong,
      reason: `Not yet — ${wrong} band${wrong === 1 ? '' : 's'} disagree${wrong === 1 ? 's' : ''} with the card.` };
  }
  if (level.rules.annealing) {
    const cracks = annealingCracks(state.profile);
    if (cracks.length) {
      return { ok: false, state, cracks,
        reason: 'It would crack in the lehr — neighbouring bands differ too sharply.' };
    }
  }
  const s = clone(state);
  s.status = 'annealed';
  return { ok: true, state: s };
}

export function rankFor(moves, par) {
  if (moves <= par) return 'S';
  if (moves <= par + 3) return 'A';
  return 'B';
}
