// The Glassblower's Breath v1.0.0 — pure deterministic sim.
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
// Depth systems, unsealed at M4 one at a time, then combined
// (VII sag, VIII pigment, IX annealing, X sag+pigment,
// XI pigment+annealing, XII all three):
//   sag      — reheating slumps the widest band wider and thins
//              the band above it as glass flows down. The glory
//              hole is a tool with a price, never a free reset.
//   pigment  — the pigment rod cycles a band clear -> teal ->
//              amber; the card specifies a stripe per band.
//              Pigmenting costs heat like any shaping move, so
//              stripes compete with silhouette for the heat.
//   annealing— neighbouring bands differing by 3+ are a sharp
//              step: the glory hole refuses them (smooth first)
//              and they would crack in the lehr. Sharp steps the
//              paddle loves must be timed around reheats.

export const VERSION = '1.0.0';
export const BANDS = 6;
export const BAND_NAMES = ['foot', 'belly', 'shoulder', 'neck', 'collar', 'lip'];
export const MIN_R = 1;
export const MAX_R = 5;
export const HEAT_MAX = 100;
export const HEAT_COST = 20;
export const STIFF_BELOW = 40; // shaping needs heat >= this

export const TOOLS = ['blow', 'pinch', 'paddle', 'pigment'];
export const PIGMENT_NAMES = ['clear', 'teal', 'amber'];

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
    start: [2, 3, 2, 3, 3, 2], target: [4, 5, 3, 1, 2, 4],
    tools: ['blow', 'pinch', 'paddle'], budget: 18,
    hint: 'A second day, and the glory hole has a price: reheating slumps the widest band wider and thins the band above. Plan the slump — or use it.',
    rules: { sag: true },
  },
  {
    n: 8, name: 'The Flagon', vessel: 'a flagon for the innkeeper',
    start: [3, 2, 2, 3, 2, 2], target: [3, 5, 5, 3, 4, 4],
    tools: ['blow', 'pinch', 'paddle', 'pigment'], budget: 22,
    hint: 'The card asks for colour now: the pigment rod (4) cycles a band clear, teal, amber. Stripes cost heat like shaping — lay them while the glass is hot.',
    rules: { pigment: [0, 1, 0, 0, 1, 2] },
  },
  {
    n: 9, name: 'The Urn', vessel: 'an urn for the old lighthouse keeper',
    start: [2, 2, 2, 2, 3, 2], target: [4, 5, 3, 2, 3, 5],
    tools: ['blow', 'pinch', 'paddle'], budget: 20,
    hint: 'The annealing law: neighbouring bands differing by three or more crack in the glory hole. Build sharp steps only when the heat can finish the job.',
    rules: { annealing: true },
  },
  {
    n: 10, name: 'The Chalice', vessel: 'a chalice for the guild feast',
    start: [2, 3, 3, 2, 2, 3], target: [2, 2, 3, 3, 5, 5],
    tools: ['blow', 'pinch', 'paddle', 'pigment'], budget: 20,
    hint: 'Sag and stripes together: every reheat slumps the widest band, and the stripes still want their share of the heat.',
    rules: { sag: true, pigment: [0, 0, 2, 1, 1, 0] },
  },
  {
    n: 11, name: 'The Pilgrim Flask', vessel: 'a flask for the road to the shrine',
    start: [2, 3, 2, 3, 3, 2], target: [3, 5, 4, 2, 2, 4],
    tools: ['blow', 'pinch', 'paddle', 'pigment'], budget: 23,
    hint: 'Stripes under the annealing law: smooth every sharp step before reheating, and mind the heat the pigment eats.',
    rules: { pigment: [0, 1, 2, 0, 1, 1], annealing: true },
  },
  {
    n: 12, name: "The Master's Vase", vessel: 'a vase for the master\'s own mantel',
    start: [3, 3, 3, 2, 2, 2], target: [3, 4, 2, 2, 4, 5],
    tools: ['blow', 'pinch', 'paddle', 'pigment'], budget: 26,
    hint: 'Everything the bench has taught on one card: sag in the glory hole, stripes on the card, and the annealing law over every sharp step.',
    rules: { sag: true, pigment: [0, 2, 1, 0, 2, 1], annealing: true },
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

// --- depth systems (unsealed M4; ablation-tested in tests/bot.js) ---
// Sag: a reheat slumps the widest band (lowest on ties) one wider;
// the band above thins as glass flows down into it.
export function sagBand(profile) {
  let widest = -1;
  for (let i = 0; i < BANDS; i++) {
    if (profile[i] < MAX_R && (widest < 0 || profile[i] > profile[widest])) widest = i;
  }
  return widest;
}
export function sagProfile(profile) {
  const p = [...profile];
  const widest = sagBand(p);
  if (widest >= 0) {
    p[widest] += 1;
    if (widest + 1 < BANDS && p[widest + 1] > MIN_R) p[widest + 1] -= 1;
  }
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
    if (level.rules.annealing) {
      const cracks = annealingCracks(state.profile);
      if (cracks.length) {
        const i = cracks[0];
        return { ok: false, state, cracks,
          reason: `A sharp step between the ${BAND_NAMES[i]} and the ${BAND_NAMES[i + 1]} would crack in the glory hole — smooth it before reheating.` +
            (state.heat < STIFF_BELOW
              ? ' The glass is stiff besides, so no tool can smooth it now — restart (R) is free.'
              : '') };
      }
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
  if (action.tool === 'pigment') {
    const band = action.band;
    if (!Number.isInteger(band) || band < 0 || band >= BANDS) {
      return { ok: false, state, reason: 'Pick a band of the vessel.' };
    }
    s.pigment[band] = (s.pigment[band] + 1) % PIGMENT_NAMES.length;
  } else if (action.tool === 'blow') {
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
  const wrongBands = state.profile.map((r, i) => i).filter((i) => state.profile[i] !== level.target[i]);
  const wrong = wrongBands.length;
  if (wrong > 0) {
    const named = wrongBands.map((i) => 'the ' + BAND_NAMES[i]).join(' and ');
    return { ok: false, state, wrong, wrongBands,
      reason: `Not yet — ${named} disagree${wrong === 1 ? 's' : ''} with the card.` };
  }
  if (level.rules.pigment && !pigmentMatches(state.pigment, level.rules.pigment)) {
    const wrongPigmentBands = state.pigment.map((c, i) => i)
      .filter((i) => state.pigment[i] !== level.rules.pigment[i]);
    const wrongPigment = wrongPigmentBands.length;
    const named = wrongPigmentBands.map((i) => 'the ' + BAND_NAMES[i]).join(' and ');
    return { ok: false, state, wrongPigment, wrongPigmentBands,
      reason: `The silhouette matches, but the stripes disagree on ${named} — check the card's colours (teal diamonds, amber hatching).` };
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
