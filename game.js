// The Glassblower's Breath v0.5.0 — furnace light, molten amber,
// a commission card pinned to the bench. Canvas 2D, no build step.
// M5 PEAK pass: authored vessel (rim, foot ring, bubbles, patterned
// pigment), brick-by-brick furnace with living fire, timber beams,
// hanging lamp, window, bench props, action FX with anticipation.
import * as P from './physics.js?v=0.5.0';

const PAR = [7, 8, 11, 9, 12, 13, 12, 16, 14, 14, 17, 19]; // solver-certified in tests/bot.js
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
// Depth systems unseal one at a time on the second day, then combine.
const SYSTEMS = [
  { key: 'sag', unlock: 7, label: 'sag',
    rule: 'Reheating slumps the widest band wider and thins the band above.' },
  { key: 'pigment', unlock: 8, label: 'pigment',
    rule: 'The card specifies a colour stripe per band; the pigment rod cycles clear, teal, amber.' },
  { key: 'annealing', unlock: 9, label: 'annealing',
    rule: 'Neighbouring bands differing by 3+ crack — smooth sharp steps before reheating.' },
];
function systemChips(level) {
  return SYSTEMS.map((s) => {
    if (level && level.rules[s.key]) {
      return `<span class="chip lit chip-${s.key}" title="${s.rule}">${s.label}</span>`;
    }
    if (!level || level.n < s.unlock) {
      return `<span class="chip" title="Sealed until commission ${ROMAN[s.unlock - 1]}">? ${s.label} — commission ${ROMAN[s.unlock - 1]}</span>`;
    }
    return `<span class="chip" title="${s.rule}">${s.label} rests</span>`;
  }).join('');
}
// Pigment stripes are patterned, never flat colour alone: teal
// carries diamonds, amber carries hatching, so stripes read against
// hot clear glass and on the card sketch alike.
const PIGMENT_FILL = [null, 'rgba(23,96,86,.88)', 'rgba(196,92,26,.90)'];
const PIGMENT_EDGE = [null, '#0e3f38', '#6e3410'];
// The workshop is relit for every commission: the day turns, the
// furnace light changes colour, finished vessels fill the shelf.
const WORKSHOPS = [
  { name: 'first light', wall: ['#2e2019', '#3d2a1e', '#241812'], glow: '255,138,60', sky: ['#f2b879', '#7a4a3a'] },
  { name: 'morning', wall: ['#2a2422', '#3a2e26', '#201a16'], glow: '255,160,80', sky: ['#cfe0e2', '#7d9296'] },
  { name: 'midday', wall: ['#33261c', '#463322', '#281c12'], glow: '255,176,92', sky: ['#e8e4c8', '#9aa583'] },
  { name: 'afternoon', wall: ['#2c1f24', '#3e2a28', '#211418'], glow: '255,128,72', sky: ['#e8b083', '#8a5a4a'] },
  { name: 'dusk', wall: ['#221e2a', '#312636', '#18121e'], glow: '255,116,64', sky: ['#8a5a72', '#3c2c44'] },
  { name: 'lamplight', wall: ['#1c1a20', '#2a2226', '#120f12'], glow: '255,150,70', sky: ['#2c3550', '#141a2c'] },
  // the second day: the same sun, deeper colours, a fuller shelf
  { name: 'second dawn', wall: ['#33231c', '#46301f', '#261a12'], glow: '255,142,62', sky: ['#f6c184', '#86503c'] },
  { name: 'bright morning', wall: ['#2e2a24', '#40342a', '#221c16'], glow: '255,168,84', sky: ['#dcebe8', '#86a29a'] },
  { name: 'noon glare', wall: ['#3a2c1e', '#4e3a24', '#2c2014'], glow: '255,186,98', sky: ['#f4ecc9', '#a8ad84'] },
  { name: 'long afternoon', wall: ['#312028', '#45302c', '#24161c'], glow: '255,132,74', sky: ['#ecb489', '#905e4c'] },
  { name: 'ember dusk', wall: ['#261e2e', '#382a3c', '#1a1220'], glow: '255,120,66', sky: ['#96627a', '#44304c'] },
  { name: 'kiln watch', wall: ['#18161e', '#26202a', '#100d12'], glow: '255,156,72', sky: ['#333e5e', '#161c30'] },
];
function workshop() {
  const idx = screen === 'menu'
    ? Math.min(Object.keys(save.ranks).length, WORKSHOPS.length - 1) : levelIdx;
  return WORKSHOPS[Math.min(idx, WORKSHOPS.length - 1)];
}
const $ = (id) => document.getElementById(id);
const canvas = $('scene');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const unlockAll = params.get('unlock') === '1';

const save = loadSave();
function loadSave() {
  try {
    return JSON.parse(localStorage.getItem('glassblowers-breath')) ||
      { ranks: {}, settings: { shake: false, flash: false, sound: true, volume: 70 } };
  } catch { return { ranks: {}, settings: { shake: false, flash: false, sound: true, volume: 70 } }; }
}
function persist() { try { localStorage.setItem('glassblowers-breath', JSON.stringify(save)); } catch { /* private mode */ } }

let screen = 'menu'; // menu | play | result | paused (overlay flag separate)
let paused = false;
let levelIdx = 0;
let state = P.createState(0);
let tool = 'blow';
let hoverBand = -1;
let selectedBand = 2;
let displayProfile = [...state.profile];
let displayVel = Array(P.BANDS).fill(0);
let readout = '';
let toastTimer = 0;
let shake = 0;
let embers = [];
let sparks = [];
let smoke = [];
let steam = [];
let fx = []; // {kind, band, start}
let flare = 0; // glory-hole flare after reheat
let time = 0;
let W = 1280, H = 720, DPR = 1;

function resize() {
  DPR = Math.min(devicePixelRatio || 1, 2);
  W = innerWidth; H = innerHeight;
  canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
addEventListener('resize', resize);
resize();

// deterministic hash for brick/bubble variation (no sim randomness)
function hash(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}
const BUBBLES = Array.from({ length: 30 }, (_, i) => ({
  band: Math.floor(hash(i, 3) * 6), fx: (hash(i, 7) - 0.5) * 1.5,
  fy: hash(i, 11), r: 1.2 + hash(i, 13) * 2.6, speed: 0.008 + hash(i, 17) * 0.02,
}));
// film grain tile, pre-rendered once
const grain = document.createElement('canvas');
grain.width = grain.height = 140;
{
  const g = grain.getContext('2d');
  const img = g.createImageData(140, 140);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 118 + Math.floor(hash(i, 5) * 90);
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
}

// ---------- audio ----------
let audio = null;
function ensureAudio() {
  if (!audio && save.settings.sound) {
    try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch { audio = null; }
  }
  if (audio && audio.state === 'suspended') audio.resume();
}
function tone(freq, dur, type = 'sine', gain = 0.16, slide = 0) {
  if (!audio || !save.settings.sound) return;
  const t = audio.currentTime;
  const osc = audio.createOscillator(), g = audio.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
  g.gain.setValueAtTime(gain * (save.settings.volume / 100), t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(audio.destination);
  osc.start(t); osc.stop(t + dur);
}
const sfx = {
  blow: () => tone(220, 0.35, 'sine', 0.12, 180),
  pinch: () => tone(660, 0.12, 'triangle', 0.14, -220),
  paddle: () => tone(330, 0.16, 'triangle', 0.14, 90),
  reheat: () => { tone(140, 0.5, 'sawtooth', 0.05, 160); tone(520, 0.4, 'sine', 0.08, 240); },
  deny: () => tone(160, 0.16, 'square', 0.07, -40),
  anneal: () => { tone(523, 0.4, 'sine', 0.14); setTimeout(() => tone(784, 0.55, 'sine', 0.14), 140); },
  crack: () => tone(90, 0.4, 'sawtooth', 0.12, -50),
  pigment: () => { tone(880, 0.18, 'sine', 0.1); setTimeout(() => tone(1174, 0.22, 'sine', 0.08), 70); },
};

// ---------- geometry ----------
function vesselGeom() {
  const cx = W * (W < 900 ? 0.44 : 0.42);
  const baseY = H * 0.80;
  const bandH = Math.min(H * 0.082, 70);
  const unit = Math.min(W * 0.030, 46);
  return { cx, baseY, bandH, unit };
}
function bandAt(x, y) {
  const g = vesselGeom();
  const i = Math.floor((g.baseY - y) / g.bandH);
  if (i < 0 || i >= P.BANDS) return -1;
  const halfW = Math.max(displayProfile[i], 1.6) * g.unit + 26;
  return Math.abs(x - g.cx) <= halfW ? i : -1;
}

// ---------- flow ----------
function showToast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
}
function setReadout(msg) {
  readout = msg;
  const el = $('readout');
  el.textContent = msg;
  el.hidden = !(screen === 'play' && msg);
}

function startLevel(idx) {
  levelIdx = idx;
  state = P.createState(idx);
  displayProfile = [...state.profile];
  displayVel = Array(P.BANDS).fill(0);
  fx = [];
  tool = 'blow';
  selectedBand = 2;
  paused = false;
  screen = 'play';
  $('menu').hidden = true;
  $('result').hidden = true;
  $('paused').hidden = true;
  $('hud').hidden = false;
  $('card').hidden = false;
  $('controls-bar').hidden = false;
  const level = P.LEVELS[idx];
  $('hud-title').textContent = `Commission ${ROMAN[idx]} — ${level.name}`;
  $('card-name').textContent = level.name;
  $('card-vessel').textContent = level.vessel;
  $('card-hint').textContent = level.hint;
  $('card-systems').innerHTML = systemChips(level);
  $('card-legend').hidden = !level.rules.pigment;
  drawCardSketch(level);
  setReadout(`The workshop is relit — ${workshop().name}. The gather hangs molten; blow to swell it, or pick the jacks and click a band.`);
  refreshHud();
}

function toMenu() {
  screen = 'menu';
  paused = false;
  $('menu').hidden = false;
  $('result').hidden = true;
  $('paused').hidden = true;
  $('hud').hidden = true;
  $('card').hidden = true;
  $('controls-bar').hidden = true;
  $('readout').hidden = true;
  buildMenu();
}

function refreshHud() {
  const level = P.LEVELS[levelIdx];
  const pips = $('hud-pips');
  pips.classList.toggle('dense', level.budget > 19);
  pips.innerHTML = '';
  for (let i = 0; i < level.budget; i++) {
    const d = document.createElement('span');
    d.className = 'pip' + (i < state.moves ? ' spent' : '') + (i === PAR[levelIdx] - 1 ? ' par' : '');
    pips.appendChild(d);
  }
  $('hud-moves-text').textContent = `${state.moves} / ${level.budget} · par ${PAR[levelIdx]}`;
  $('heat-fill').style.width = state.heat + '%';
  $('heat-text').textContent = state.heat < P.STIFF_BELOW ? 'stiff — reheat!' : `${state.heat}°`;
  $('heat-wrap').classList.toggle('stiff', state.heat < P.STIFF_BELOW);
  const titles = {
    blow: 'Blow: every band but the lip swells (1)',
    pinch: 'Jacks: narrow one band (2, then click a band)',
    paddle: 'Paddle: push glass into the band above (3, then click a band)',
    pigment: 'Pigment rod: cycle a band clear, teal, amber (4, then click a band)',
  };
  for (const t of P.TOOLS) {
    const btn = $('tool-' + t);
    btn.disabled = !level.tools.includes(t);
    btn.classList.toggle('active', tool === t);
    btn.title = level.tools.includes(t) ? titles[t]
      : `${t} — not on the bench for this commission`;
  }
  const sagIdx = level.rules.sag ? P.sagBand(state.profile) : -1;
  $('tool-reheat').title = sagIdx >= 0
    ? `Reheat in the glory hole (H) — the ${P.BAND_NAMES[sagIdx]} will slump wider`
    : 'Reheat in the glory hole (H)';
}

function burst(x, y, n, color, spread = 160) {
  for (let i = 0; i < n; i++) {
    sparks.push({ x, y, vx: (Math.random() - 0.5) * spread, vy: -Math.random() * 150 - 30,
      life: 0.5 + Math.random() * 0.5, color });
  }
}

function doAction(action) {
  ensureAudio();
  const before = state;
  const r = P.applyAction(state, action);
  if (!r.ok) {
    showToast(r.reason);
    if (/restart \(R\) is free/.test(r.reason)) setReadout(r.reason);
    sfx.deny();
    return false;
  }
  state = r.state;
  const g = vesselGeom();
  fx.push({ kind: action.tool, band: action.band ?? -1, start: time });
  if (action.tool === 'blow') { sfx.blow(); burst(g.cx, g.baseY - 3 * g.bandH, 10, '#ffd9a0'); }
  if (action.tool === 'pinch') { sfx.pinch(); burst(g.cx, g.baseY - (action.band + 0.5) * g.bandH, 6, '#ffb45e'); }
  if (action.tool === 'paddle') { sfx.paddle(); burst(g.cx, g.baseY - (action.band + 1) * g.bandH, 6, '#ffb45e'); }
  if (action.tool === 'reheat') { sfx.reheat(); flare = 1; burst(W * 0.13, H * 0.52, 26, '#ff9a4e', 220); }
  if (action.tool === 'pigment') {
    sfx.pigment();
    burst(g.cx, g.baseY - (action.band + 0.5) * g.bandH, 8,
      state.pigment[action.band] === 1 ? '#4f9a8c' : state.pigment[action.band] === 2 ? '#ffb45e' : '#f3e5cb');
  }
  if (!save.settings.shake) shake = Math.max(shake, action.tool === 'reheat' ? 0.16 : 0.07);
  const level = P.LEVELS[levelIdx];
  let reheatLine = 'Back into the glory hole — white-hot again.';
  if (action.tool === 'reheat' && level.rules.sag) {
    const slumped = state.profile.findIndex((r, i) => r > before.profile[i]);
    if (slumped >= 0) {
      reheatLine = `Back into the glory hole — white-hot again, and the ${P.BAND_NAMES[slumped]} slumps wider` +
        (slumped + 1 < P.BANDS && state.profile[slumped + 1] < before.profile[slumped + 1]
          ? `, thinning the ${P.BAND_NAMES[slumped + 1]}.` : '.');
    }
  }
  const names = { blow: 'You blow — every band but the lip swells.',
    pinch: `The jacks narrow the ${P.BAND_NAMES[action.band]}.`,
    paddle: `The paddle pushes glass from the ${P.BAND_NAMES[action.band]} into the ${P.BAND_NAMES[action.band + 1]}.`,
    pigment: `The pigment rod lays ${P.PIGMENT_NAMES[state.pigment[action.band]]} on the ${P.BAND_NAMES[action.band]}.`,
    reheat: reheatLine };
  let warn = '';
  if (level.rules.annealing) {
    const cracks = P.annealingCracks(state.profile);
    if (cracks.length) {
      const step = `a sharp step between the ${P.BAND_NAMES[cracks[0]]} and the ${P.BAND_NAMES[cracks[0] + 1]}`;
      if (state.heat < P.STIFF_BELOW) {
        // deadlock: stiff glass refuses tools, the glory hole
        // refuses the sharp step — name the only way out, free.
        warn = ` But ${step} and stiff glass leave no tool a move — the glory hole would crack it. Restart (R) is free; build the step later, with heat to finish.`;
      } else if (state.heat < P.STIFF_BELOW + P.HEAT_COST) {
        warn = ` One move of heat left and ${step} — smooth it now, or stiff glass and the sharp step will leave only a restart.`;
      } else {
        warn = ` A sharp step between the ${P.BAND_NAMES[cracks[0]]} and the ${P.BAND_NAMES[cracks[0] + 1]} — smooth it before reheating.`;
      }
    }
  }
  if (!warn && state.heat < P.STIFF_BELOW) {
    const sagIdx = level.rules.sag ? P.sagBand(state.profile) : -1;
    warn = ' The glass stiffens; reheat before it sets.' +
      (sagIdx >= 0 ? ` The ${P.BAND_NAMES[sagIdx]} will slump wider.` : '');
  }
  setReadout(names[action.tool] + warn);
  refreshHud();
  if (state.status === 'ruined') {
    sfx.crack();
    showResult(false);
  }
  return before !== state;
}

function doAnneal() {
  ensureAudio();
  const r = P.anneal(state);
  if (!r.ok) {
    showToast(r.reason);
    setReadout(r.reason + ' The card shows the shape; the moves are yours.');
    sfx.deny();
    return;
  }
  state = r.state;
  sfx.anneal();
  const g = vesselGeom();
  fx.push({ kind: 'anneal', band: -1, start: time });
  burst(g.cx, g.baseY - 3 * g.bandH, 42, '#9fe8dc', 240);
  showResult(true);
}

function showResult(won) {
  screen = 'result';
  const level = P.LEVELS[levelIdx];
  const rank = won ? P.rankFor(state.moves, PAR[levelIdx]) : '✕';
  if (won) {
    const prev = save.ranks[levelIdx];
    const order = { S: 3, A: 2, B: 1 };
    if (!prev || order[rank] > order[prev]) save.ranks[levelIdx] = rank;
    persist();
  }
  $('result-seal').textContent = rank;
  $('result-title').textContent = won ? 'Annealed — the commission is met' : 'The gather is ruined';
  $('result-line').textContent = won
    ? `${level.name} shaped in ${state.moves} moves (par ${PAR[levelIdx]}, budget ${level.budget}). ` +
      (rank === 'S' ? 'A master\'s breath — not a move wasted.'
        : rank === 'A' ? 'Fine work, a breath or two over par.'
        : 'It holds its shape. The card is satisfied.')
    : `The budget of ${level.budget} moves is spent and the profile never matched the card. ` +
      'The glass goes back in the crucible — shaping again is free.';
  $('btn-next').disabled = !won || levelIdx >= P.LEVELS.length - 1;
  $('btn-next').textContent = levelIdx >= P.LEVELS.length - 1 ? 'The board is complete' : 'Next commission';
  const res = $('result');
  res.hidden = false;
  res.classList.remove('stamp-in');
  void res.offsetWidth; // restart the seal-stamp animation
  res.classList.add('stamp-in');
  setReadout('');
  refreshHud();
}

// ---------- menu ----------
function buildMenu() {
  const wrap = $('menu-cards');
  wrap.innerHTML = '';
  P.LEVELS.forEach((level, i) => {
    const unlocked = unlockAll || i === 0 || save.ranks[i - 1];
    const btn = document.createElement('button');
    btn.className = 'menu-card' + (unlocked ? '' : ' sealed');
    btn.disabled = !unlocked;
    btn.innerHTML = `<div class="num">COMMISSION ${ROMAN[i]}</div>
      <canvas class="card-mini" width="72" height="74" aria-hidden="true"></canvas>
      <div class="name">${level.name}</div>
      ${save.ranks[i] ? `<div class="seal">${save.ranks[i]}</div>`
        : unlocked ? '<div class="sub">par ' + PAR[i] + ' moves</div>' : '<div class="sub">sealed</div>'}`;
    btn.addEventListener('click', () => { ensureAudio(); startLevel(i); });
    wrap.appendChild(btn);
    drawMiniVessel(btn.querySelector('.card-mini'), level, unlocked, !!save.ranks[i]);
  });
  $('menu-systems').innerHTML = SYSTEMS.map((s) =>
    `<span class="chip lit chip-${s.key}" title="${s.rule}">${s.label} — from commission ${ROMAN[s.unlock - 1]}</span>`).join('');
  const done = Object.keys(save.ranks).length;
  $('menu-foot').textContent = done
    ? `${done} vessel${done === 1 ? '' : 's'} annealed. The furnace is still lit.`
    : 'No vessel annealed yet. The furnace is waiting.';
  $('set-shake').checked = !!save.settings.shake;
  $('set-flash').checked = !!save.settings.flash;
  $('set-sound').checked = !!save.settings.sound;
  $('set-volume').value = save.settings.volume;
}

function drawMiniVessel(c, level, unlocked, done) {
  const g = c.getContext('2d');
  const cx = c.width / 2, baseY = c.height - 7, bandH = (c.height - 13) / 6, unit = 5.2;
  g.strokeStyle = 'rgba(107,74,38,.4)';
  g.setLineDash([3, 3]);
  g.beginPath(); g.moveTo(8, baseY + 2); g.lineTo(c.width - 8, baseY + 2); g.stroke();
  g.setLineDash([]);
  vesselPath(g, cx, baseY, bandH, unit, level.target);
  if (unlocked) {
    const grad = g.createLinearGradient(cx - 26, 0, cx + 26, 0);
    grad.addColorStop(0, 'rgba(92,52,26,.95)');
    grad.addColorStop(0.35, done ? 'rgba(46,125,116,.92)' : 'rgba(232,135,58,.92)');
    grad.addColorStop(0.55, done ? 'rgba(127,196,182,.95)' : 'rgba(255,196,120,.95)');
    grad.addColorStop(1, 'rgba(92,52,26,.95)');
    g.fillStyle = grad;
    g.fill();
    if (level.rules.pigment) {
      g.save();
      vesselPath(g, cx, baseY, bandH, unit, level.target);
      g.clip();
      level.rules.pigment.forEach((col, i) => {
        if (col) paintStripe(g, cx, baseY - (i + 1) * bandH, bandH, 6 * unit, col, 5);
      });
      g.restore();
    }
    vesselPath(g, cx, baseY, bandH, unit, level.target);
    g.strokeStyle = '#5c3d1c'; g.lineWidth = 1.6; g.stroke();
  } else {
    g.strokeStyle = 'rgba(107,74,38,.55)'; g.lineWidth = 1.6;
    g.setLineDash([4, 3]); g.stroke(); g.setLineDash([]);
    g.fillStyle = 'rgba(107,74,38,.6)';
    g.font = 'bold 15px Georgia'; g.textAlign = 'center';
    g.fillText('?', cx, baseY - 2.6 * bandH);
  }
}

// Paint one pigment stripe band: saturated fill + pattern (teal
// diamonds, amber hatching) + dark seams. Caller clips to vessel.
function paintStripe(g, cx, topY, bandH, halfW, col, step = 13) {
  g.fillStyle = PIGMENT_FILL[col];
  g.fillRect(cx - halfW, topY, halfW * 2, bandH);
  g.save();
  g.beginPath(); g.rect(cx - halfW, topY, halfW * 2, bandH); g.clip();
  if (col === 1) { // teal: pale diamonds
    g.fillStyle = 'rgba(214,244,236,.75)';
    for (let x = cx - halfW; x < cx + halfW; x += step) {
      for (let y = topY + step / 2; y < topY + bandH; y += step) {
        const s = step * 0.30;
        g.beginPath();
        g.moveTo(x + step / 2, y - s); g.lineTo(x + step / 2 + s, y);
        g.lineTo(x + step / 2, y + s); g.lineTo(x + step / 2 - s, y);
        g.closePath(); g.fill();
      }
    }
  } else if (col === 2) { // amber: dark hatching
    g.strokeStyle = 'rgba(94,44,10,.65)'; g.lineWidth = Math.max(1.4, step * 0.16);
    for (let x = cx - halfW - bandH; x < cx + halfW; x += step) {
      g.beginPath(); g.moveTo(x, topY + bandH); g.lineTo(x + bandH, topY); g.stroke();
    }
  }
  // cylindrical shading so the stripe wraps the glass
  const shade = g.createLinearGradient(cx - halfW, 0, cx + halfW, 0);
  shade.addColorStop(0, 'rgba(30,14,6,.42)');
  shade.addColorStop(0.38, 'rgba(255,255,255,.10)');
  shade.addColorStop(0.52, 'rgba(255,255,255,.20)');
  shade.addColorStop(1, 'rgba(30,14,6,.46)');
  g.fillStyle = shade;
  g.fillRect(cx - halfW, topY, halfW * 2, bandH);
  g.restore();
  g.fillStyle = PIGMENT_EDGE[col];
  g.fillRect(cx - halfW, topY, halfW * 2, 2);
  g.fillRect(cx - halfW, topY + bandH - 2, halfW * 2, 2);
}

// ---------- commission sketch ----------
function drawCardSketch(level) {
  const c = $('card-sketch');
  const g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  const cx = c.width / 2, baseY = c.height - 16, bandH = 26, unit = 11;
  g.strokeStyle = 'rgba(107,74,38,.45)';
  g.setLineDash([3, 4]);
  g.beginPath(); g.moveTo(10, baseY + 4); g.lineTo(c.width - 10, baseY + 4); g.stroke();
  g.setLineDash([]);
  vesselPath(g, cx, baseY, bandH, unit, level.target);
  const grad = g.createLinearGradient(cx - 5 * unit, 0, cx + 5 * unit, 0);
  grad.addColorStop(0, 'rgba(92,52,26,.95)');
  grad.addColorStop(0.3, 'rgba(46,125,116,.9)');
  grad.addColorStop(0.52, 'rgba(159,216,204,.95)');
  grad.addColorStop(0.72, 'rgba(232,135,58,.9)');
  grad.addColorStop(1, 'rgba(92,52,26,.95)');
  g.fillStyle = grad;
  g.fill();
  if (level.rules.pigment) {
    g.save();
    vesselPath(g, cx, baseY, bandH, unit, level.target);
    g.clip();
    level.rules.pigment.forEach((col, i) => {
      if (col) paintStripe(g, cx, baseY - (i + 1) * bandH, bandH, 6 * unit, col, 11);
    });
    g.restore();
  }
  // band boundary ticks so stripes can be counted against the vessel
  g.strokeStyle = 'rgba(92,61,28,.55)'; g.lineWidth = 1.2;
  for (let i = 1; i < P.BANDS; i++) {
    const y = baseY - i * bandH;
    const half = Math.min(level.target[i - 1], level.target[i]) * unit;
    g.beginPath();
    g.moveTo(cx - half - 7, y); g.lineTo(cx - half + 3, y);
    g.moveTo(cx + half - 3, y); g.lineTo(cx + half + 7, y);
    g.stroke();
  }
  vesselPath(g, cx, baseY, bandH, unit, level.target);
  g.strokeStyle = '#5c3d1c'; g.lineWidth = 2; g.stroke();
  // rim opening
  g.fillStyle = 'rgba(43,26,14,.85)';
  g.beginPath();
  g.ellipse(cx, baseY - 6 * bandH, level.target[5] * unit, 4.5, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#6b4a26';
  g.font = 'italic 11px Georgia';
  g.textAlign = 'center';
  g.fillText(level.rules.pigment ? 'match silhouette + stripes' : 'match this silhouette', cx, 14);
}

// Smooth authored silhouette through the six band radii
// (Catmull-Rom sides, foot ring, flat lip for the rim ellipse).
function vesselPath(g, cx, baseY, bandH, unit, profile) {
  const pts = profile.map((r, i) => [r * unit, baseY - (i + 0.5) * bandH]);
  const topY = baseY - P.BANDS * bandH;
  const side = (sign) => {
    // from lip down to foot (sign=+1 right side) or foot up (left)
    const seq = sign > 0 ? [...pts].reverse() : pts;
    for (let i = 0; i < seq.length; i++) {
      const p0 = seq[Math.max(0, i - 1)], p1 = seq[i];
      const p2 = seq[Math.min(seq.length - 1, i + 1)];
      const p3 = seq[Math.min(seq.length - 1, i + 2)];
      if (i === 0) continue;
      const c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6;
      const c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6;
      g.bezierCurveTo(cx + sign * c1x, c1y, cx + sign * c2x, c2y, cx + sign * p2[0], p2[1]);
    }
  };
  g.beginPath();
  g.moveTo(cx - pts[0][0] * 0.80, baseY);
  g.quadraticCurveTo(cx - pts[0][0] * 1.02, baseY - bandH * 0.10, cx - pts[0][0], pts[0][1]);
  side(-1);
  g.lineTo(cx - pts[5][0], topY);
  g.lineTo(cx + pts[5][0], topY);
  g.lineTo(cx + pts[5][0], pts[5][1]);
  side(1);
  g.quadraticCurveTo(cx + pts[0][0] * 1.02, baseY - bandH * 0.10, cx + pts[0][0] * 0.80, baseY);
  g.closePath();
}

// ---------- scene ----------
function drawScene(dt) {
  time += dt;
  flare = Math.max(0, flare - dt * 1.4);
  const ws = workshop();
  // wall base
  const wall = ctx.createLinearGradient(0, 0, 0, H);
  wall.addColorStop(0, ws.wall[0]); wall.addColorStop(0.62, ws.wall[1]); wall.addColorStop(1, ws.wall[2]);
  ctx.fillStyle = wall; ctx.fillRect(0, 0, W, H);
  drawBricks(ws);
  drawWindow(ws);
  drawBeams();
  drawFurnace(ws, dt);
  drawShelf();
  drawFloorBench(ws);
  drawLamp();
  drawVessel(dt);
  drawFx();
  drawParticles(dt);
  // warm grade + vignette + grain
  const vg = ctx.createRadialGradient(W / 2, H * 0.46, Math.min(W, H) * 0.42, W / 2, H * 0.52, Math.max(W, H) * 0.78);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(8,4,2,.52)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.globalAlpha = 0.05;
  ctx.globalCompositeOperation = 'overlay';
  const ox = save.settings.flash ? 0 : Math.floor(hash(Math.floor(time * 12), 1) * 140);
  const oy = save.settings.flash ? 0 : Math.floor(hash(2, Math.floor(time * 12)) * 140);
  ctx.translate(-ox, -oy);
  ctx.fillStyle = ctx.createPattern(grain, 'repeat');
  ctx.fillRect(0, 0, W + 140, H + 140);
  ctx.restore();
}

function drawBricks(ws) {
  const bh = 34, bw = 92;
  const floorY = H * 0.86;
  for (let row = 0, y = -6; y < floorY; row++, y += bh) {
    const off = (row % 2) * (bw / 2);
    for (let col = -1, x = -off; x < W; col++, x += bw) {
      const h = hash(col + 40, row);
      const warm = 0.82 + h * 0.36;
      // soot darkens bricks near the furnace mouth
      const dx = (x + bw / 2) / W - 0.13, dy = (y + bh / 2) / H - 0.55;
      const soot = Math.max(0, 1 - Math.hypot(dx, dy * 1.4) * 2.6) * 0.45;
      const r = Math.round((74 + h * 30) * warm * (1 - soot));
      const gch = Math.round((50 + h * 20) * warm * (1 - soot));
      const b = Math.round((36 + h * 14) * warm * (1 - soot));
      ctx.fillStyle = `rgba(${r},${gch},${b},.55)`;
      ctx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
      ctx.fillStyle = 'rgba(255,220,180,.05)';
      ctx.fillRect(x + 2, y + 2, bw - 4, 3);
      if (h > 0.93) { // occasional cracked brick
        ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x + bw * 0.3, y + 4);
        ctx.lineTo(x + bw * 0.45, y + bh * 0.5);
        ctx.lineTo(x + bw * 0.38, y + bh - 4);
        ctx.stroke();
      }
    }
  }
  // mortar shadow lines
  ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.lineWidth = 2;
  for (let y = -6; y < floorY; y += bh) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
}

function drawWindow(ws) {
  if (W < 900) return;
  const cx = W * 0.188, cy = H * 0.155, r = Math.min(W, H) * 0.062;
  // cool shaft slanting down toward the bench
  const shaft = ctx.createLinearGradient(cx, cy, cx + r * 3.4, cy + r * 5.2);
  shaft.addColorStop(0, 'rgba(200,220,225,.12)');
  shaft.addColorStop(1, 'rgba(200,220,225,0)');
  ctx.fillStyle = shaft;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.7, cy + r * 0.5); ctx.lineTo(cx + r * 0.8, cy + r * 0.4);
  ctx.lineTo(cx + r * 4.4, cy + r * 5.6); ctx.lineTo(cx + r * 2.2, cy + r * 5.8);
  ctx.closePath(); ctx.fill();
  // stone ring
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const hh = hash(i, 71);
    ctx.fillStyle = `rgb(${Math.round(104 + hh * 30)},${Math.round(70 + hh * 20)},${Math.round(48 + hh * 14)})`;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.22, a, a + Math.PI / 6.4);
    ctx.arc(cx, cy, r * 1.02, a + Math.PI / 6.4, a, true);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(20,10,5,.55)'; ctx.lineWidth = 1.4; ctx.stroke();
  }
  // sky, low sun/moon, rooftops
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  const sky = ctx.createLinearGradient(0, cy - r, 0, cy + r);
  sky.addColorStop(0, ws.sky[0]); sky.addColorStop(1, ws.sky[1]);
  ctx.fillStyle = sky; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.fillStyle = 'rgba(255,240,210,.9)';
  ctx.beginPath(); ctx.arc(cx + r * 0.38, cy - r * 0.28, r * 0.20, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(30,22,26,.6)';
  ctx.beginPath();
  ctx.moveTo(cx - r, cy + r); ctx.lineTo(cx - r, cy + r * 0.52);
  ctx.lineTo(cx - r * 0.42, cy + r * 0.30); ctx.lineTo(cx - r * 0.05, cy + r * 0.58);
  ctx.lineTo(cx + r * 0.45, cy + r * 0.38); ctx.lineTo(cx + r, cy + r * 0.62);
  ctx.lineTo(cx + r, cy + r); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#2a1a10'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy);
  ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy + r);
  ctx.stroke();
}

function drawBeams() {
  const wood = (x, y, w, h) => {
    const grad = ctx.createLinearGradient(x, y, x + w, y);
    grad.addColorStop(0, '#2c1c11'); grad.addColorStop(0.5, '#46301e'); grad.addColorStop(1, '#241609');
    ctx.fillStyle = grad; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(x + (w / 4) * i + hash(i, x) * 4, y);
      ctx.lineTo(x + (w / 4) * i + hash(i, y) * 4, y + h);
      ctx.stroke();
    }
  };
  wood(0, 0, W, Math.max(20, H * 0.045)); // top beam
  if (W >= 900) {
    wood(W * 0.225, 0, 26, H * 0.86);
    wood(W * 0.815, 0, 26, H * 0.86);
    // iron brackets with bolts
    ctx.fillStyle = '#1d1714';
    for (const bx of [W * 0.225, W * 0.815]) {
      ctx.fillRect(bx - 3, H * 0.045, 32, 12);
      ctx.fillStyle = '#6e6258';
      for (const [ox, oy] of [[4, 6], [24, 6]]) {
        ctx.beginPath(); ctx.arc(bx + ox, H * 0.045 + oy, 2.6, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#1d1714';
    }
  }
}

function drawFurnace(ws, dt) {
  const x = W * 0.035, y = H * 0.30, w = W * 0.17, h = H * 0.56;
  const gx = x + w / 2, gy = y + h * 0.52, gr = Math.min(w, h) * 0.30;
  // wall halo from the glory hole
  const flick = save.settings.flash ? 0 : Math.sin(time * 7.3) * 0.04 + Math.sin(time * 13.7) * 0.025;
  const halo = ctx.createRadialGradient(gx, gy, gr * 0.4, gx, gy, gr * (4.6 + flick + flare * 1.6));
  halo.addColorStop(0, `rgba(${ws.glow},${0.34 + flare * 0.25})`);
  halo.addColorStop(1, `rgba(${ws.glow},0)`);
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(gx, gy, gr * 4.8, 0, Math.PI * 2); ctx.fill();
  // chimney + smoke
  ctx.fillStyle = '#3a2618';
  ctx.fillRect(x + w * 0.40, y - h * 0.30, w * 0.20, h * 0.28);
  ctx.fillStyle = '#2a1a10';
  ctx.fillRect(x + w * 0.36, y - h * 0.33, w * 0.28, h * 0.045);
  if (!paused && Math.random() < 0.30) {
    smoke.push({ x: x + w * 0.5 + (Math.random() - 0.5) * 8, y: y - h * 0.34,
      vx: 7 + Math.random() * 9, vy: -20 - Math.random() * 14, r: 7 + Math.random() * 6, life: 3.2 });
  }
  // arched brick body, brick-by-brick inside the silhouette
  const bodyPath = () => {
    ctx.beginPath();
    ctx.moveTo(x, y + h); ctx.lineTo(x, y + h * 0.26);
    ctx.quadraticCurveTo(x + w / 2, y - h * 0.12, x + w, y + h * 0.26);
    ctx.lineTo(x + w, y + h); ctx.closePath();
  };
  ctx.save();
  bodyPath(); ctx.clip();
  ctx.fillStyle = '#4a2f22'; ctx.fillRect(x, y - h * 0.12, w, h * 1.12);
  const bh = 26, bw = 54;
  for (let row = 0, by = y - h * 0.12; by < y + h; row++, by += bh) {
    const off = (row % 2) * (bw / 2);
    for (let col = -1, bx = x - off; bx < x + w; col++, bx += bw) {
      const hh = hash(col + 90, row + 40);
      const heat = Math.max(0, 1 - Math.hypot(bx + bw / 2 - gx, by + bh / 2 - gy) / (gr * 2.5));
      const r = Math.round(96 + hh * 44 + heat * 70);
      const gch = Math.round(58 + hh * 26 + heat * 26);
      const b = Math.round(38 + hh * 16);
      ctx.fillStyle = `rgb(${r},${gch},${b})`;
      ctx.fillRect(bx + 2, by + 2, bw - 4, bh - 4);
      ctx.fillStyle = 'rgba(255,220,180,.07)';
      ctx.fillRect(bx + 2, by + 2, bw - 4, 3);
    }
  }
  // soot wash above the mouth
  const soot = ctx.createRadialGradient(gx, gy - gr * 0.7, 6, gx, gy - gr * 0.7, gr * 2.1);
  soot.addColorStop(0, 'rgba(10,6,4,.55)'); soot.addColorStop(1, 'rgba(10,6,4,0)');
  ctx.fillStyle = soot; ctx.fillRect(x, y - h * 0.12, w, h * 1.12);
  ctx.restore();
  bodyPath();
  ctx.strokeStyle = 'rgba(12,7,4,.8)'; ctx.lineWidth = 3.5; ctx.stroke();
  // voussoir arch stones around the mouth
  for (let i = 0; i < 11; i++) {
    const a = Math.PI + (i / 10) * Math.PI;
    const r1 = gr * 1.02, r2 = gr * 1.34;
    const hh = hash(i, 21);
    ctx.fillStyle = `rgb(${Math.round(118 + hh * 36)},${Math.round(74 + hh * 22)},${Math.round(46 + hh * 14)})`;
    ctx.beginPath();
    ctx.arc(gx, gy, r2, a, a + Math.PI / 10.6);
    ctx.arc(gx, gy, r1, a + Math.PI / 10.6, a, true);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(20,10,5,.6)'; ctx.lineWidth = 1.6; ctx.stroke();
  }
  // iron door frame + rivets
  ctx.strokeStyle = '#241a14'; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.arc(gx, gy, gr * 0.94, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#7a6a58';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.4;
    ctx.beginPath();
    ctx.arc(gx + Math.cos(a) * gr * 0.94, gy + Math.sin(a) * gr * 0.94, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // fire cavity: dark throat, coals, flame tongues, white core
  ctx.save();
  ctx.beginPath(); ctx.arc(gx, gy, gr * 0.88, 0, Math.PI * 2); ctx.clip();
  const cav = ctx.createRadialGradient(gx, gy + gr * 0.25, 4, gx, gy, gr);
  cav.addColorStop(0, '#fff3cf');
  cav.addColorStop(0.38, `rgba(${ws.glow},.96)`);
  cav.addColorStop(0.78, '#8a3418');
  cav.addColorStop(1, '#3c1608');
  ctx.fillStyle = cav; ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
  // coals
  for (let i = 0; i < 14; i++) {
    const cxp = gx + (hash(i, 31) - 0.5) * gr * 1.45;
    const cyp = gy + gr * (0.52 + hash(i, 33) * 0.30);
    const cr = gr * (0.09 + hash(i, 35) * 0.10);
    const pulse = save.settings.flash ? 0.75 : 0.6 + 0.4 * Math.sin(time * 3.1 + i * 1.7);
    ctx.fillStyle = `rgba(255,${Math.round(120 + pulse * 90)},50,${0.55 + pulse * 0.4})`;
    ctx.beginPath(); ctx.ellipse(cxp, cyp, cr, cr * 0.62, hash(i, 37), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(40,16,8,.8)';
    ctx.beginPath(); ctx.ellipse(cxp, cyp - cr * 0.34, cr * 0.8, cr * 0.34, 0, 0, Math.PI * 2); ctx.fill();
  }
  // flame tongues
  const flameScale = 1 + flare * 0.55;
  for (let i = 0; i < 6; i++) {
    const fx0 = gx + (i - 2.5) * gr * 0.24;
    const sway = save.settings.flash ? 0 : Math.sin(time * (5 + i * 0.9) + i * 2.1) * gr * 0.10;
    const fh = gr * (0.95 + hash(i, 41) * 0.5) * flameScale *
      (save.settings.flash ? 1 : 1 + Math.sin(time * 8.3 + i * 1.9) * 0.10);
    const fw = gr * 0.17;
    const fg = ctx.createLinearGradient(0, gy + gr * 0.7, 0, gy + gr * 0.7 - fh);
    fg.addColorStop(0, 'rgba(255,150,60,.0)');
    fg.addColorStop(0.35, 'rgba(255,170,80,.55)');
    fg.addColorStop(1, 'rgba(255,226,170,.9)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(fx0 - fw, gy + gr * 0.72);
    ctx.quadraticCurveTo(fx0 - fw * 0.4, gy + gr * 0.7 - fh * 0.55, fx0 + sway, gy + gr * 0.7 - fh);
    ctx.quadraticCurveTo(fx0 + fw * 0.4, gy + gr * 0.7 - fh * 0.55, fx0 + fw, gy + gr * 0.72);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  // light spill on the floor
  const spill = ctx.createRadialGradient(gx, y + h + 6, 8, gx, y + h + 6, w * 1.15);
  spill.addColorStop(0, `rgba(${ws.glow},${0.30 + flare * 0.2})`);
  spill.addColorStop(1, `rgba(${ws.glow},0)`);
  ctx.save();
  ctx.translate(gx, y + h + 6); ctx.scale(1, 0.30); ctx.translate(-gx, -(y + h + 6));
  ctx.fillStyle = spill;
  ctx.beginPath(); ctx.arc(gx, y + h + 6, w * 1.15, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // iron plaque
  const pw = Math.min(150, w * 0.86), ph = 24;
  ctx.fillStyle = '#2b2019';
  ctx.beginPath(); ctx.roundRect(gx - pw / 2, gy + gr + 26, pw, ph, 5); ctx.fill();
  ctx.strokeStyle = '#a97c2f'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = '#e8cf9e';
  ctx.font = `italic ${Math.max(13, W * 0.011)}px Georgia`;
  ctx.textAlign = 'center';
  ctx.fillText('the glory hole', gx, gy + gr + 26 + ph / 2 + 5);
  // coal scuttle at the base
  const sx = x + w * 0.86, sy = y + h - 4;
  ctx.fillStyle = '#33261e';
  ctx.beginPath();
  ctx.moveTo(sx - 20, sy - 30); ctx.lineTo(sx + 22, sy - 30);
  ctx.lineTo(sx + 15, sy); ctx.lineTo(sx - 13, sy); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(200,170,130,.5)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#17110d';
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.ellipse(sx - 12 + i * 6.5, sy - 31 - hash(i, 43) * 5, 5.5, 4, hash(i, 44), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawShelf() {
  if (W < 900) return;
  const x = W * 0.655, y = H * 0.205, w = W * 0.145;
  const cols = ['#2e7d74', '#b5502a', '#a97c2f', '#7a548c', '#46825a', '#b04040',
    '#406ea0', '#be7832', '#5a9678', '#965aa0', '#c85a5a', '#dcb45a'];
  for (let r = 0; r < 4; r++) {
    const sy = y + 52 + r * 56;
    // brackets
    ctx.fillStyle = '#241609';
    ctx.beginPath();
    ctx.moveTo(x + 6, sy + 8); ctx.lineTo(x + 6, sy + 26); ctx.lineTo(x + 24, sy + 8);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + w - 6, sy + 8); ctx.lineTo(x + w - 6, sy + 26); ctx.lineTo(x + w - 24, sy + 8);
    ctx.closePath(); ctx.fill();
    const grad = ctx.createLinearGradient(0, sy, 0, sy + 9);
    grad.addColorStop(0, '#6b4630'); grad.addColorStop(0.4, '#54382a'); grad.addColorStop(1, '#38241a');
    ctx.fillStyle = grad;
    ctx.fillRect(x, sy, w, 9);
    ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x + 4, sy + 4.5); ctx.lineTo(x + w - 4, sy + 4.5); ctx.stroke();
  }
  P.LEVELS.forEach((level, i) => {
    const sx = x + 28 + (i % 3) * (w * 0.36);
    const sy = y + 52 + Math.floor(i / 3) * 56;
    // contact shadow
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.beginPath(); ctx.ellipse(sx, sy + 2, 15, 3.4, 0, 0, Math.PI * 2); ctx.fill();
    vesselPath(ctx, sx, sy, 7.4, 3.1, level.target);
    if (save.ranks[i]) {
      const grad = ctx.createLinearGradient(sx - 15, 0, sx + 15, 0);
      grad.addColorStop(0, 'rgba(24,14,8,.92)');
      grad.addColorStop(0.38, cols[i]);
      grad.addColorStop(0.55, 'rgba(255,246,230,.92)');
      grad.addColorStop(0.72, cols[i]);
      grad.addColorStop(1, 'rgba(24,14,8,.92)');
      ctx.fillStyle = grad; ctx.fill();
      ctx.strokeStyle = 'rgba(20,12,8,.65)'; ctx.lineWidth = 1.4; ctx.stroke();
      // wax seal dot
      ctx.fillStyle = '#9c3d1e';
      ctx.beginPath(); ctx.arc(sx + 11, sy - 6, 4.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff3e0';
      ctx.font = 'bold 6.5px Georgia'; ctx.textAlign = 'center';
      ctx.fillText(save.ranks[i], sx + 11, sy - 3.8);
    } else {
      ctx.strokeStyle = 'rgba(243,229,203,.30)'; ctx.lineWidth = 1.4;
      ctx.setLineDash([3.5, 3]); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(243,229,203,.42)';
      ctx.font = 'italic 9px Georgia'; ctx.textAlign = 'center';
      ctx.fillText(ROMAN[i], sx, sy - 16);
    }
  });
  ctx.fillStyle = 'rgba(243,229,203,.72)';
  ctx.font = 'italic 13px Georgia'; ctx.textAlign = 'center';
  ctx.fillText('finished work', x + w / 2, y + 52 + 3 * 56 + 28);
}

function drawFloorBench(ws) {
  const floorY = H * 0.86;
  // stone slabs
  const floor = ctx.createLinearGradient(0, floorY, 0, H);
  floor.addColorStop(0, '#2b1d13'); floor.addColorStop(1, '#150d08');
  ctx.fillStyle = floor; ctx.fillRect(0, floorY, W, H - floorY);
  ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = 2;
  for (let i = 0; i <= 10; i++) {
    const x0 = (W / 10) * i;
    ctx.beginPath();
    ctx.moveTo(x0, floorY);
    ctx.lineTo(W / 2 + (x0 - W / 2) * 1.35, H);
    ctx.stroke();
  }
  for (const t of [0.34, 0.68]) {
    ctx.beginPath(); ctx.moveTo(0, floorY + (H - floorY) * t); ctx.lineTo(W, floorY + (H - floorY) * t); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,190,120,.06)';
  ctx.fillRect(0, floorY, W, 3);
  // bench: thick plank top, legs, lower shelf with cullet bin
  const bx = W * 0.235, bw = W * 0.44, by = Math.min(floorY - 10, vesselGeom().baseY + 15);
  ctx.fillStyle = 'rgba(0,0,0,.4)';
  ctx.beginPath(); ctx.ellipse(bx + bw / 2, floorY + (H - floorY) * 0.55, bw * 0.52, 16, 0, 0, Math.PI * 2); ctx.fill();
  for (const lx of [bx + 18, bx + bw - 34]) {
    const leg = ctx.createLinearGradient(lx, 0, lx + 16, 0);
    leg.addColorStop(0, '#2c1c11'); leg.addColorStop(0.5, '#4a3220'); leg.addColorStop(1, '#20140b');
    ctx.fillStyle = leg;
    ctx.fillRect(lx, by + 12, 16, H - by - 12);
  }
  ctx.fillStyle = '#38261a';
  ctx.fillRect(bx + 10, by + (H - by) * 0.52, bw - 20, 8);
  const top = ctx.createLinearGradient(0, by - 4, 0, by + 14);
  top.addColorStop(0, '#7a5236'); top.addColorStop(0.35, '#5d3e28'); top.addColorStop(1, '#3a2618');
  ctx.fillStyle = top;
  ctx.beginPath(); ctx.roundRect(bx, by - 4, bw, 17, 3); ctx.fill();
  ctx.strokeStyle = 'rgba(20,10,5,.55)'; ctx.lineWidth = 1.4;
  for (let i = 1; i < 5; i++) { // plank seams
    ctx.beginPath();
    ctx.moveTo(bx + (bw / 5) * i, by - 3); ctx.lineTo(bx + (bw / 5) * i, by + 12);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,214,170,.14)';
  for (let i = 0; i < 7; i++) { // grain
    const gy2 = by + hash(i, 51) * 10;
    ctx.beginPath();
    ctx.moveTo(bx + hash(i, 53) * bw * 0.5, gy2);
    ctx.bezierCurveTo(bx + bw * 0.4, gy2 + 1.5, bx + bw * 0.6, gy2 - 1.5, bx + bw * (0.55 + hash(i, 57) * 0.4), gy2);
    ctx.stroke();
  }
  // marver plate under the vessel
  const g = vesselGeom();
  const mw = g.unit * 6.4;
  const marver = ctx.createLinearGradient(g.cx - mw / 2, 0, g.cx + mw / 2, 0);
  marver.addColorStop(0, '#2e2a28'); marver.addColorStop(0.45, '#5a5450');
  marver.addColorStop(0.6, '#3c3835'); marver.addColorStop(1, '#211e1c');
  ctx.fillStyle = marver;
  ctx.beginPath(); ctx.roundRect(g.cx - mw / 2, g.baseY + 1, mw, 8, 2); ctx.fill();
  // resting jacks on the bench, left of the marver
  ctx.save();
  ctx.translate(bx + bw * 0.13, by - 6);
  ctx.rotate(-0.06);
  ctx.strokeStyle = '#8b8f94'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-34, 0); ctx.lineTo(30, -3); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-34, 5); ctx.lineTo(30, 2); ctx.stroke();
  ctx.fillStyle = '#4a3220';
  ctx.fillRect(-52, -3.5, 20, 5); ctx.fillRect(-52, 2.5, 20, 5);
  ctx.restore();
  // cullet bin with coloured shards, right of the bench
  const cxp = bx + bw + W * 0.018, cyp = floorY + 2;
  if (W >= 900) {
    ctx.fillStyle = '#33261e';
    ctx.beginPath();
    ctx.moveTo(cxp, cyp - 44); ctx.lineTo(cxp + 58, cyp - 44);
    ctx.lineTo(cxp + 50, cyp + 26); ctx.lineTo(cxp + 8, cyp + 26);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(200,170,130,.45)'; ctx.lineWidth = 2; ctx.stroke();
    const shardCols = ['rgba(46,125,116,.9)', 'rgba(232,135,58,.9)', 'rgba(159,216,204,.9)', 'rgba(181,80,42,.9)'];
    for (let i = 0; i < 9; i++) {
      ctx.fillStyle = shardCols[i % 4];
      const sx = cxp + 8 + hash(i, 61) * 42, sy = cyp - 44 - hash(i, 63) * 7;
      ctx.beginPath();
      ctx.moveTo(sx, sy); ctx.lineTo(sx + 7 + hash(i, 65) * 6, sy + 2);
      ctx.lineTo(sx + 3, sy - 6 - hash(i, 67) * 6);
      ctx.closePath(); ctx.fill();
    }
    // water bucket with steam, left of the bench
    const wx = bx - W * 0.055, wy = floorY + 4;
    ctx.fillStyle = '#3c3835';
    ctx.beginPath();
    ctx.moveTo(wx, wy - 40); ctx.lineTo(wx + 46, wy - 40);
    ctx.lineTo(wx + 40, wy + 24); ctx.lineTo(wx + 6, wy + 24);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(220,230,235,.4)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = 'rgba(120,180,190,.75)';
    ctx.beginPath(); ctx.ellipse(wx + 23, wy - 40, 22, 4.5, 0, 0, Math.PI * 2); ctx.fill();
    if (!paused && Math.random() < 0.16) {
      steam.push({ x: wx + 23 + (Math.random() - 0.5) * 22, y: wy - 46,
        vx: 3 + Math.random() * 5, vy: -16 - Math.random() * 10, r: 5 + Math.random() * 5, life: 2.4 });
    }
  }
}

function drawLamp() {
  const g = vesselGeom();
  const sway = save.settings.flash ? 0 : Math.sin(time * 0.7) * 7;
  const lx = g.cx + sway, ly = H * 0.115;
  // cone of lamplight onto the vessel
  const cone = ctx.createLinearGradient(0, ly, 0, g.baseY);
  cone.addColorStop(0, 'rgba(255,214,150,.20)');
  cone.addColorStop(1, 'rgba(255,190,110,.015)');
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.moveTo(lx - 16, ly + 14); ctx.lineTo(lx + 16, ly + 14);
  ctx.lineTo(g.cx + g.unit * 5.6, g.baseY + 4);
  ctx.lineTo(g.cx - g.unit * 5.6, g.baseY + 4);
  ctx.closePath(); ctx.fill();
  // cord + enamel shade + bulb
  ctx.strokeStyle = '#17110d'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(g.cx, Math.max(20, H * 0.045)); ctx.lineTo(lx, ly - 12); ctx.stroke();
  const shade = ctx.createLinearGradient(lx - 44, 0, lx + 44, 0);
  shade.addColorStop(0, '#123c36'); shade.addColorStop(0.42, '#2e7d74');
  shade.addColorStop(0.58, '#4f9a8c'); shade.addColorStop(1, '#0e2e2a');
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.moveTo(lx - 13, ly - 14);
  ctx.quadraticCurveTo(lx, ly - 22, lx + 13, ly - 14);
  ctx.lineTo(lx + 46, ly + 16);
  ctx.quadraticCurveTo(lx, ly + 25, lx - 46, ly + 16);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(10,6,3,.7)'; ctx.lineWidth = 2; ctx.stroke();
  const bulb = ctx.createRadialGradient(lx, ly + 17, 1, lx, ly + 17, 30);
  bulb.addColorStop(0, 'rgba(255,240,205,.95)');
  bulb.addColorStop(0.35, 'rgba(255,205,130,.55)');
  bulb.addColorStop(1, 'rgba(255,190,110,0)');
  ctx.fillStyle = bulb;
  ctx.beginPath(); ctx.arc(lx, ly + 17, 30, 0, Math.PI * 2); ctx.fill();
}

function drawVessel(dt) {
  const g = vesselGeom();
  // spring the display profile toward the sim profile (overshoot =
  // the glass wobbles like glass, then settles exactly)
  if (dt > 0) {
    for (let i = 0; i < P.BANDS; i++) {
      const accel = (state.profile[i] - displayProfile[i]) * 110 - displayVel[i] * 13;
      displayVel[i] += accel * dt;
      displayProfile[i] += displayVel[i] * dt;
      if (Math.abs(state.profile[i] - displayProfile[i]) < 0.001 && Math.abs(displayVel[i]) < 0.01) {
        displayProfile[i] = state.profile[i]; displayVel[i] = 0;
      }
    }
  }
  const heatT = state.heat / 100;
  const topY = g.baseY - P.BANDS * g.bandH;
  const lipHalf = displayProfile[5] * g.unit;
  // caustic light pool + contact shadow on the marver
  const pool = ctx.createRadialGradient(g.cx, g.baseY + 6, 6, g.cx, g.baseY + 6, g.unit * 5.4);
  const poolCol = heatT > 0.4 ? '255,150,70' : '90,190,175';
  pool.addColorStop(0, `rgba(${poolCol},${0.20 + heatT * 0.16})`);
  pool.addColorStop(1, `rgba(${poolCol},0)`);
  ctx.save();
  ctx.translate(g.cx, g.baseY + 6); ctx.scale(1, 0.16); ctx.translate(-g.cx, -(g.baseY + 6));
  ctx.fillStyle = pool;
  ctx.beginPath(); ctx.arc(g.cx, g.baseY + 6, g.unit * 5.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(0,0,0,.45)';
  ctx.beginPath();
  ctx.ellipse(g.cx, g.baseY + 4, displayProfile[0] * g.unit * 0.95, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  // blowpipe from upper right into the lip, with collar + mouthpiece
  const pipeEndX = W * 0.84, pipeEndY = H * 0.13;
  const tipX = g.cx + lipHalf * 0.18, tipY = topY + 7;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#565b60'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(pipeEndX, pipeEndY); ctx.lineTo(tipX, tipY); ctx.stroke();
  ctx.strokeStyle = '#a8adb2'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(pipeEndX, pipeEndY - 2.4); ctx.lineTo(tipX, tipY - 2.4); ctx.stroke();
  ctx.strokeStyle = '#3c4045'; ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(pipeEndX - 26, pipeEndY + 9); ctx.lineTo(pipeEndX, pipeEndY);
  ctx.stroke();
  // heat halo + rising wisps
  const glow = ctx.createRadialGradient(g.cx, g.baseY - 3 * g.bandH, 10, g.cx, g.baseY - 3 * g.bandH, g.unit * 7.4);
  glow.addColorStop(0, `rgba(255,150,60,${0.36 * heatT + flare * 0.12})`);
  glow.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(g.cx, g.baseY - 3 * g.bandH, g.unit * 7.4, 0, Math.PI * 2); ctx.fill();
  if (heatT > 0.55 && !save.settings.flash) {
    ctx.strokeStyle = `rgba(255,205,150,${0.16 * heatT})`;
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 3; i++) {
      const wx = g.cx + (i - 1) * g.unit * 1.7;
      ctx.beginPath();
      for (let s = 0; s <= 8; s++) {
        const yy = topY - 8 - s * 13;
        const xx = wx + Math.sin(time * 2.6 + s * 0.9 + i * 2) * 7;
        if (s === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
      }
      ctx.stroke();
    }
  }
  // hover / selected band: brass brackets + lit slice
  const hi = screen === 'play' && !paused ? (hoverBand >= 0 ? hoverBand : selectedBand) : -1;
  if (hi >= 0 && tool !== 'blow') {
    const y = g.baseY - (hi + 1) * g.bandH;
    ctx.save();
    vesselPath(ctx, g.cx, g.baseY, g.bandH, g.unit, displayProfile);
    ctx.clip();
    ctx.fillStyle = 'rgba(255,223,170,.30)';
    ctx.fillRect(g.cx - 6 * g.unit, y, 12 * g.unit, g.bandH);
    ctx.restore();
    const half = displayProfile[hi] * g.unit + 16;
    ctx.strokeStyle = '#d9a84e'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (const sgn of [-1, 1]) {
      const bx2 = g.cx + sgn * half;
      ctx.beginPath();
      ctx.moveTo(bx2 - sgn * 13, y + 5); ctx.lineTo(bx2, y + 5); ctx.lineTo(bx2, y + g.bandH - 5);
      ctx.lineTo(bx2 - sgn * 13, y + g.bandH - 5);
      ctx.stroke();
    }
  }
  // vessel body: molten amber cooling toward teal glass
  vesselPath(ctx, g.cx, g.baseY, g.bandH, g.unit, displayProfile);
  const body = ctx.createLinearGradient(g.cx - 5 * g.unit, 0, g.cx + 5 * g.unit, 0);
  const hot = [234, 102, 30], cool = [34, 112, 102];
  const mix = (a, b) => Math.round(b + (a - b) * heatT);
  const mid = `rgb(${mix(hot[0], cool[0])},${mix(hot[1], cool[1])},${mix(hot[2], cool[2])})`;
  body.addColorStop(0, 'rgba(46,20,10,.97)');
  body.addColorStop(0.22, mid);
  body.addColorStop(0.44, heatT > 0.35 ? '#f59a44' : '#43907f');
  body.addColorStop(0.50, heatT > 0.35 ? '#ffc98a' : '#7fc4b4');
  body.addColorStop(0.56, heatT > 0.35 ? '#f59a44' : '#43907f');
  body.addColorStop(0.78, mid);
  body.addColorStop(1, 'rgba(46,20,10,.97)');
  ctx.fillStyle = body; ctx.fill();
  // vertical falloff: darker foot, lit shoulder
  ctx.save();
  vesselPath(ctx, g.cx, g.baseY, g.bandH, g.unit, displayProfile);
  ctx.clip();
  const vgrad = ctx.createLinearGradient(0, topY, 0, g.baseY);
  vgrad.addColorStop(0, 'rgba(255,244,220,.16)');
  vgrad.addColorStop(0.45, 'rgba(255,244,220,0)');
  vgrad.addColorStop(1, 'rgba(24,10,4,.38)');
  ctx.fillStyle = vgrad;
  ctx.fillRect(g.cx - 6 * g.unit, topY, 12 * g.unit, P.BANDS * g.bandH);
  // pigment stripes (patterned)
  state.pigment.forEach((c, i) => {
    if (c) paintStripe(ctx, g.cx, g.baseY - (i + 1) * g.bandH, g.bandH, 6 * g.unit, c, 15);
  });
  // bubbles suspended in the glass, drifting up as it stays hot
  for (const b of BUBBLES) {
    const bandR = displayProfile[b.band];
    const bx3 = g.cx + b.fx * bandR * g.unit * 0.72;
    const rise = heatT > 0.4 && !save.settings.flash ? (time * b.speed + b.fy) % 1 : b.fy;
    const by3 = g.baseY - (b.band + 0.12 + rise * 0.76) * g.bandH;
    ctx.strokeStyle = 'rgba(255,250,238,.5)'; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.arc(bx3, by3, b.r, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.beginPath(); ctx.arc(bx3 - b.r * 0.35, by3 - b.r * 0.35, b.r * 0.32, 0, Math.PI * 2); ctx.fill();
  }
  // inner wall line (glass thickness)
  const inner = displayProfile.map((r) => Math.max(0.55, r - 0.34));
  vesselPath(ctx, g.cx, g.baseY - 3, g.bandH, g.unit, inner);
  ctx.strokeStyle = 'rgba(255,240,215,.20)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
  vesselPath(ctx, g.cx, g.baseY, g.bandH, g.unit, displayProfile);
  ctx.strokeStyle = 'rgba(43,22,10,.88)'; ctx.lineWidth = 2.6; ctx.stroke();
  // foot ring
  ctx.strokeStyle = 'rgba(30,16,8,.75)'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(g.cx, g.baseY - 2, displayProfile[0] * g.unit * 0.84, 6.5, 0, 0.12 * Math.PI, 0.88 * Math.PI);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,240,215,.35)'; ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(g.cx, g.baseY - 5, displayProfile[0] * g.unit * 0.84, 6.5, 0, 0.2 * Math.PI, 0.8 * Math.PI);
  ctx.stroke();
  // lip rim: dark opening, glass rim, pipe blob
  ctx.fillStyle = heatT > 0.35 ? '#5c2c10' : '#173f39';
  ctx.beginPath(); ctx.ellipse(g.cx, topY, lipHalf, Math.max(5, g.bandH * 0.13), 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = heatT > 0.35 ? '#ffd9a0' : '#9fd8cc'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(g.cx, topY, lipHalf, Math.max(5, g.bandH * 0.13), 0, 0.05 * Math.PI, 0.95 * Math.PI);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(43,22,10,.8)'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(g.cx, topY, lipHalf, Math.max(5, g.bandH * 0.13), 0, 1.05 * Math.PI, 1.95 * Math.PI);
  ctx.stroke();
  // sharp-step warning seams (annealing law)
  if (P.LEVELS[levelIdx].rules.annealing) {
    const deadlocked = state.heat < P.STIFF_BELOW;
    const pulse = save.settings.flash ? 0.9 : 0.65 + 0.35 * Math.sin(time * (deadlocked ? 7 : 3.4));
    for (const i of P.annealingCracks(state.profile)) {
      const y = g.baseY - (i + 1) * g.bandH;
      const half = Math.min(displayProfile[i], displayProfile[i + 1]) * g.unit;
      ctx.strokeStyle = `rgba(255,72,44,${pulse})`; ctx.lineWidth = 3;
      ctx.beginPath();
      for (let x = -half; x <= half; x += 13) {
        const yy = y + ((Math.round((x + half) / 13) % 2) ? -4.5 : 4.5);
        if (x === -half) ctx.moveTo(g.cx + x, yy); else ctx.lineTo(g.cx + x, yy);
      }
      ctx.stroke();
      // crack ticks reaching into both bands
      ctx.lineWidth = 1.8;
      for (const fx2 of [-0.5, 0, 0.5]) {
        ctx.beginPath();
        ctx.moveTo(g.cx + fx2 * half, y);
        ctx.lineTo(g.cx + fx2 * half + 6, y - g.bandH * 0.34);
        ctx.moveTo(g.cx + fx2 * half, y);
        ctx.lineTo(g.cx + fx2 * half - 6, y + g.bandH * 0.34);
        ctx.stroke();
      }
    }
  }
  // band seams engraved across the glass
  ctx.strokeStyle = 'rgba(43,22,10,.28)'; ctx.lineWidth = 1.5;
  for (let i = 1; i < P.BANDS; i++) {
    const y = g.baseY - i * g.bandH;
    const half = Math.min(displayProfile[i - 1], displayProfile[i]) * g.unit * 0.97;
    ctx.beginPath();
    ctx.moveTo(g.cx - half, y);
    ctx.quadraticCurveTo(g.cx, y + 4, g.cx + half, y);
    ctx.stroke();
  }
  // specular streaks (two, following the silhouette)
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,.52)'; ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(g.cx - displayProfile[4] * g.unit * 0.55, topY + g.bandH * 0.8);
  ctx.quadraticCurveTo(g.cx - displayProfile[2] * g.unit * 0.72, g.baseY - 3 * g.bandH,
    g.cx - displayProfile[0] * g.unit * 0.5, g.baseY - g.bandH * 0.5);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.20)'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(g.cx + displayProfile[4] * g.unit * 0.62, topY + g.bandH * 0.9);
  ctx.quadraticCurveTo(g.cx + displayProfile[2] * g.unit * 0.78, g.baseY - 3 * g.bandH,
    g.cx + displayProfile[0] * g.unit * 0.58, g.baseY - g.bandH * 0.6);
  ctx.stroke();
  // band name tags with leader lines (left) + brass radius
  // medallions (right, ringed in the band's pigment colour)
  ctx.font = `italic ${Math.max(12.5, W * 0.0105)}px Georgia`;
  for (let i = 0; screen !== 'menu' && i < P.BANDS; i++) {
    const labelY = g.baseY - (i + 0.5) * g.bandH;
    const edgeX = g.cx - displayProfile[i] * g.unit;
    const nameW = ctx.measureText(P.BAND_NAMES[i]).width;
    const tagX = g.cx - 6.35 * g.unit - nameW - 14;
    ctx.strokeStyle = i === hi ? 'rgba(255,217,160,.85)' : 'rgba(243,229,203,.38)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(tagX + nameW + 13, labelY);
    ctx.lineTo(edgeX - 5, labelY);
    ctx.stroke();
    ctx.fillStyle = i === hi ? '#ffd9a0' : 'rgba(243,229,203,.75)';
    ctx.beginPath(); ctx.arc(edgeX - 4, labelY, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(26,16,10,.78)';
    ctx.beginPath(); ctx.roundRect(tagX, labelY - 11.5, nameW + 16, 23, 6); ctx.fill();
    ctx.strokeStyle = i === hi ? 'rgba(217,168,78,.9)' : 'rgba(169,124,47,.5)';
    ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = i === hi ? '#ffd9a0' : '#f3e5cb';
    ctx.textAlign = 'left';
    ctx.fillText(P.BAND_NAMES[i], tagX + 8, labelY + 4.5);
    // medallion
    const mx = g.cx + 6.35 * g.unit + 13;
    const med = ctx.createRadialGradient(mx - 4, labelY - 5, 2, mx, labelY, 15);
    med.addColorStop(0, '#e8cf9e'); med.addColorStop(0.6, '#a97c2f'); med.addColorStop(1, '#6e4f1c');
    ctx.fillStyle = med;
    ctx.beginPath(); ctx.arc(mx, labelY, 13.5, 0, Math.PI * 2); ctx.fill();
    if (state.pigment[i]) {
      ctx.strokeStyle = state.pigment[i] === 1 ? '#2e7d74' : '#c45c1a';
      ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.arc(mx, labelY, 15.5, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(43,26,10,.8)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(mx, labelY, 13.5, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#2b1d12';
    ctx.font = `bold ${Math.max(14.5, W * 0.012)}px Georgia`;
    ctx.textAlign = 'center';
    ctx.fillText(String(state.profile[i]), mx, labelY + 5);
    ctx.font = `italic ${Math.max(12.5, W * 0.0105)}px Georgia`;
  }
  if (state.status === 'ruined') {
    ctx.strokeStyle = 'rgba(20,10,6,.92)'; ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(g.cx - 40, topY + 30); ctx.lineTo(g.cx - 8, g.baseY - 3.4 * g.bandH);
    ctx.lineTo(g.cx + 26, g.baseY - 2.2 * g.bandH); ctx.lineTo(g.cx + 4, g.baseY - 30);
    ctx.moveTo(g.cx - 8, g.baseY - 3.4 * g.bandH); ctx.lineTo(g.cx - 52, g.baseY - 2.6 * g.bandH);
    ctx.moveTo(g.cx + 26, g.baseY - 2.2 * g.bandH); ctx.lineTo(g.cx + 58, g.baseY - 1.7 * g.bandH);
    ctx.stroke();
  }
}

// ---------- action FX: anticipation -> impact -> aftermath ----------
function drawFx() {
  const g = vesselGeom();
  fx = fx.filter((f) => time - f.start < 0.65);
  for (const f of fx) {
    const t = (time - f.start) / 0.65; // 0..1
    const ease = 1 - Math.pow(1 - t, 3);
    ctx.save();
    if (f.kind === 'blow') {
      // breath rings swelling out of the lip
      for (let i = 0; i < 3; i++) {
        const rt = Math.max(0, Math.min(1, t * 1.5 - i * 0.22));
        if (rt <= 0) continue;
        ctx.strokeStyle = `rgba(255,226,180,${0.55 * (1 - rt)})`;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.ellipse(g.cx, g.baseY - 3 * g.bandH, g.unit * (2 + rt * 4.6), g.bandH * (1.6 + rt * 2.2), 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (f.kind === 'pinch' && f.band >= 0) {
      // jack blades closing onto the band from both sides
      const y = g.baseY - (f.band + 0.5) * g.bandH;
      const gap = displayProfile[f.band] * g.unit + 64 * (1 - ease) + 4;
      ctx.fillStyle = '#9aa0a6';
      for (const sgn of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(g.cx + sgn * gap, y - 7);
        ctx.lineTo(g.cx + sgn * (gap + 92), y - 17);
        ctx.lineTo(g.cx + sgn * (gap + 92), y - 8);
        ctx.lineTo(g.cx + sgn * gap, y + 1);
        ctx.closePath(); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(g.cx + sgn * gap, y + 7);
        ctx.lineTo(g.cx + sgn * (gap + 92), y + 17);
        ctx.lineTo(g.cx + sgn * (gap + 92), y + 8);
        ctx.lineTo(g.cx + sgn * gap, y - 1);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#4a3220';
        ctx.fillRect(g.cx + sgn * (gap + 92) - (sgn > 0 ? 0 : 34), y - 16, 34, 9);
        ctx.fillRect(g.cx + sgn * (gap + 92) - (sgn > 0 ? 0 : 34), y + 7, 34, 9);
        ctx.fillStyle = '#9aa0a6';
      }
    } else if (f.kind === 'paddle' && f.band >= 0) {
      // wooden paddle pressing the band and sliding glass upward
      const y0 = g.baseY - (f.band + 0.5) * g.bandH;
      const y = y0 - ease * g.bandH * 0.55;
      const x = g.cx + displayProfile[f.band] * g.unit + 30 - ease * 16;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(0.5 - ease * 0.18);
      const wood = ctx.createLinearGradient(-14, 0, 14, 0);
      wood.addColorStop(0, '#8a6238'); wood.addColorStop(1, '#5d3e28');
      ctx.fillStyle = wood;
      ctx.beginPath(); ctx.roundRect(-15, -g.bandH * 0.62, 30, g.bandH * 1.24, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(30,16,8,.7)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#4a3220';
      ctx.fillRect(-4.5, -g.bandH * 0.62 - 52, 9, 54);
      ctx.restore();
    } else if (f.kind === 'pigment' && f.band >= 0) {
      // pigment rod dipping in from upper right, droplet at the tip
      const y = g.baseY - (f.band + 0.5) * g.bandH;
      const dip = Math.sin(Math.min(1, t * 1.25) * Math.PI);
      const tipX = g.cx + displayProfile[f.band] * g.unit * 0.55 - dip * 12;
      const tipY = y - 26 + dip * 24;
      ctx.strokeStyle = '#6e6258'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tipX + 118, tipY - 104); ctx.lineTo(tipX, tipY);
      ctx.stroke();
      const col = state.pigment[f.band];
      ctx.fillStyle = col === 1 ? '#2e7d74' : col === 2 ? '#e8873a' : '#f3e5cb';
      ctx.beginPath();
      ctx.ellipse(tipX, tipY + 5, 6.5, 9, 0.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (f.kind === 'reheat') {
      // heat ring rolling from the glory hole to the vessel
      const hx = W * 0.13 + (g.cx - W * 0.13) * ease;
      ctx.strokeStyle = `rgba(255,170,90,${0.5 * (1 - t)})`;
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.arc(hx, H * 0.52, 26 + ease * 120, 0, Math.PI * 2);
      ctx.stroke();
    } else if (f.kind === 'anneal') {
      ctx.strokeStyle = `rgba(159,232,220,${0.65 * (1 - t)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(g.cx, g.baseY - 3 * g.bandH, g.unit * (2.4 + ease * 4.4), g.bandH * (2 + ease * 1.8), 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawParticles(dt) {
  // embers from the glory hole
  if (!paused && embers.length < 52 && Math.random() < 0.55) {
    embers.push({ x: W * 0.13 + (Math.random() - 0.5) * W * 0.09, y: H * 0.55,
      vx: 14 + Math.random() * 34, vy: -26 - Math.random() * 48, life: 2.6 + Math.random() * 2,
      r: 1.2 + Math.random() * 1.9 });
  }
  for (const e of [...embers, ...sparks]) {
    e.life -= dt;
    e.x += e.vx * dt; e.y += e.vy * dt;
    if (sparks.includes(e)) e.vy += 260 * dt;
    else { e.vx += Math.sin(time * 2 + e.y * 0.02) * 9 * dt; e.vy -= 6 * dt; }
  }
  embers = embers.filter((e) => e.life > 0);
  sparks = sparks.filter((e) => e.life > 0);
  for (const e of embers) {
    const a = Math.min(0.9, e.life / 2);
    const grad = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, e.r * 3.2);
    grad.addColorStop(0, `rgba(255,220,160,${a})`);
    grad.addColorStop(0.4, `rgba(255,150,70,${a * 0.7})`);
    grad.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(e.x, e.y, e.r * 3.2, 0, Math.PI * 2); ctx.fill();
  }
  for (const e of sparks) {
    ctx.fillStyle = e.color;
    ctx.globalAlpha = Math.min(1, e.life * 2);
    ctx.beginPath(); ctx.arc(e.x, e.y, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  // chimney smoke + bucket steam
  for (const list of [smoke, steam]) {
    for (const p of list) {
      p.life -= dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.r += dt * 7;
    }
  }
  smoke = smoke.filter((p) => p.life > 0);
  steam = steam.filter((p) => p.life > 0);
  for (const p of smoke) {
    ctx.fillStyle = `rgba(190,175,165,${Math.min(0.16, p.life * 0.07)})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  for (const p of steam) {
    ctx.fillStyle = `rgba(225,238,240,${Math.min(0.20, p.life * 0.10)})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
}

let lastT = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  ctx.save();
  if (shake > 0.001 && !save.settings.shake) {
    const s = shake * shake * 26;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    shake *= Math.pow(0.0018, dt);
  }
  drawScene(paused ? 0 : dt);
  ctx.restore();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
// ---------- input ----------
canvas.addEventListener('pointermove', (e) => {
  hoverBand = bandAt(e.clientX, e.clientY);
  if (screen === 'play' && hoverBand >= 0 && tool !== 'blow') {
    setReadout(tool === 'pinch'
      ? `Jacks on the ${P.BAND_NAMES[hoverBand]} (radius ${state.profile[hoverBand]}) — click to narrow it.`
      : tool === 'paddle'
        ? `Paddle the ${P.BAND_NAMES[hoverBand]} — click to push its glass into the ${hoverBand < 5 ? P.BAND_NAMES[hoverBand + 1] : '—'}.`
        : `Pigment rod on the ${P.BAND_NAMES[hoverBand]} (${P.PIGMENT_NAMES[state.pigment[hoverBand]]}) — click to cycle clear, teal, amber.`);
  }
});
canvas.addEventListener('pointerdown', (e) => {
  if (screen !== 'play' || paused) return;
  ensureAudio();
  const band = bandAt(e.clientX, e.clientY);
  if (tool === 'blow') { doAction({ tool: 'blow' }); return; }
  if (band < 0) { showToast('Click a band of the vessel — foot to lip.'); sfx.deny(); return; }
  selectedBand = band;
  doAction({ tool, band });
});

for (const t of P.TOOLS) {
  $('tool-' + t).addEventListener('click', () => {
    ensureAudio();
    if (t === 'blow') { tool = 'blow'; refreshHud(); doAction({ tool: 'blow' }); }
    else {
      tool = t; refreshHud();
      setReadout(t === 'pinch' ? 'Jacks in hand — click a band to narrow it.'
        : t === 'paddle' ? 'Paddle in hand — click a band to push its glass upward.'
        : 'Pigment rod in hand — click a band to cycle its stripe clear, teal, amber.');
    }
  });
}
$('tool-reheat').addEventListener('click', () => doAction({ tool: 'reheat' }));
$('btn-anneal').addEventListener('click', doAnneal);
$('btn-restart').addEventListener('click', () => startLevel(levelIdx));
$('btn-menu').addEventListener('click', toMenu);
$('btn-pause').addEventListener('click', () => setPaused(true));
$('btn-resume').addEventListener('click', () => setPaused(false));
$('btn-mute').addEventListener('click', () => {
  save.settings.sound = !save.settings.sound;
  persist();
  $('btn-mute').textContent = save.settings.sound ? 'Sound ♪' : 'Muted';
  if (save.settings.sound) ensureAudio();
});
$('btn-start').addEventListener('click', () => {
  ensureAudio();
  const first = P.LEVELS.findIndex((_, i) => !save.ranks[i]);
  startLevel(first < 0 ? 0 : first);
});
$('btn-next').addEventListener('click', () => startLevel(Math.min(levelIdx + 1, P.LEVELS.length - 1)));
$('btn-replay').addEventListener('click', () => startLevel(levelIdx));
$('btn-result-menu').addEventListener('click', toMenu);

function setPaused(v) {
  if (screen !== 'play') return;
  paused = v;
  $('paused').hidden = !v;
}

for (const [id, key] of [['set-shake', 'shake'], ['set-flash', 'flash'], ['set-sound', 'sound']]) {
  $(id).addEventListener('change', (e) => { save.settings[key] = e.target.checked; persist(); });
}
$('set-volume').addEventListener('input', (e) => { save.settings.volume = +e.target.value; persist(); });

addEventListener('keydown', (e) => {
  if (e.key === 'm' || e.key === 'M') { $('btn-mute').click(); return; }
  if (screen === 'menu') {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('btn-start').click(); }
    return;
  }
  if (screen === 'result') {
    if (e.key === 'Enter' && !$('btn-next').disabled) $('btn-next').click();
    if (e.key === 'r' || e.key === 'R') startLevel(levelIdx);
    return;
  }
  if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') { setPaused(!paused); return; }
  if (paused) return;
  const level = P.LEVELS[levelIdx];
  if (e.key === '1') { tool = 'blow'; refreshHud(); doAction({ tool: 'blow' }); }
  else if (e.key === '2') { tool = 'pinch'; refreshHud(); }
  else if (e.key === '3' && level.tools.includes('paddle')) { tool = 'paddle'; refreshHud(); }
  else if (e.key === '4' && level.tools.includes('pigment')) { tool = 'pigment'; refreshHud(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); selectedBand = Math.min(5, selectedBand + 1); }
  else if (e.key === 'ArrowDown') { e.preventDefault(); selectedBand = Math.max(0, selectedBand - 1); }
  else if (e.key === ' ' || e.key === 'Spacebar') {
    e.preventDefault();
    if (tool === 'blow') doAction({ tool: 'blow' });
    else doAction({ tool, band: selectedBand });
  }
  else if (e.key === 'h' || e.key === 'H') doAction({ tool: 'reheat' });
  else if (e.key === 'Enter') doAnneal();
  else if (e.key === 'r' || e.key === 'R') startLevel(levelIdx);
});

// ---------- boot / test hook ----------
buildMenu();
const startParam = parseInt(params.get('level') || '', 10);
if (Number.isInteger(startParam) && startParam >= 1 && startParam <= P.LEVELS.length) {
  startLevel(startParam - 1);
}
window.__glassblower = {
  version: P.VERSION,
  state: () => ({
    version: P.VERSION, screen, paused, level: levelIdx + 1,
    profile: [...state.profile], target: [...P.LEVELS[levelIdx].target],
    pigment: [...state.pigment],
    pigmentTarget: P.LEVELS[levelIdx].rules.pigment ? [...P.LEVELS[levelIdx].rules.pigment] : null,
    rules: { ...P.LEVELS[levelIdx].rules }, tool,
    heat: state.heat, moves: state.moves, status: state.status,
    par: PAR[levelIdx], budget: P.LEVELS[levelIdx].budget,
  }),
  startLevel, doAction, doAnneal,
};
