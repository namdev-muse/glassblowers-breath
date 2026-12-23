// The Glassblower's Breath v0.4.0 — furnace light, molten amber,
// a commission card pinned to the bench. Canvas 2D, no build step.
import * as P from './physics.js?v=0.4.0';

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
const PIGMENT_FILL = [null, 'rgba(46,125,116,.78)', 'rgba(232,135,58,.82)'];
// The workshop is relit for every commission: the day turns, the
// furnace light changes colour, finished vessels fill the shelf.
const WORKSHOPS = [
  { name: 'first light', wall: ['#2e2019', '#3d2a1e', '#241812'], glow: '255,138,60' },
  { name: 'morning', wall: ['#2a2422', '#3a2e26', '#201a16'], glow: '255,160,80' },
  { name: 'midday', wall: ['#33261c', '#463322', '#281c12'], glow: '255,176,92' },
  { name: 'afternoon', wall: ['#2c1f24', '#3e2a28', '#211418'], glow: '255,128,72' },
  { name: 'dusk', wall: ['#221e2a', '#312636', '#18121e'], glow: '255,116,64' },
  { name: 'lamplight', wall: ['#1c1a20', '#2a2226', '#120f12'], glow: '255,150,70' },
  // the second day: the same sun, deeper colours, a fuller shelf
  { name: 'second dawn', wall: ['#33231c', '#46301f', '#261a12'], glow: '255,142,62' },
  { name: 'bright morning', wall: ['#2e2a24', '#40342a', '#221c16'], glow: '255,168,84' },
  { name: 'noon glare', wall: ['#3a2c1e', '#4e3a24', '#2c2014'], glow: '255,186,98' },
  { name: 'long afternoon', wall: ['#312028', '#45302c', '#24161c'], glow: '255,132,74' },
  { name: 'ember dusk', wall: ['#261e2e', '#382a3c', '#1a1220'], glow: '255,120,66' },
  { name: 'kiln watch', wall: ['#18161e', '#26202a', '#100d12'], glow: '255,156,72' },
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
let readout = '';
let toastTimer = 0;
let shake = 0;
let embers = [];
let sparks = [];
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
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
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

function burst(x, y, n, color) {
  for (let i = 0; i < n; i++) {
    sparks.push({ x, y, vx: (Math.random() - 0.5) * 160, vy: -Math.random() * 150 - 30,
      life: 0.5 + Math.random() * 0.5, color });
  }
}

function doAction(action) {
  ensureAudio();
  const before = state;
  const r = P.applyAction(state, action);
  if (!r.ok) {
    showToast(r.reason);
    sfx.deny();
    return false;
  }
  state = r.state;
  const g = vesselGeom();
  if (action.tool === 'blow') { sfx.blow(); burst(g.cx, g.baseY - 3 * g.bandH, 10, '#ffd9a0'); }
  if (action.tool === 'pinch') { sfx.pinch(); burst(g.cx, g.baseY - (action.band + 0.5) * g.bandH, 6, '#ffb45e'); }
  if (action.tool === 'paddle') { sfx.paddle(); burst(g.cx, g.baseY - (action.band + 1) * g.bandH, 6, '#ffb45e'); }
  if (action.tool === 'reheat') { sfx.reheat(); burst(W * 0.13, H * 0.52, 22, '#ff9a4e'); }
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
      warn = ` A sharp step between the ${P.BAND_NAMES[cracks[0]]} and the ${P.BAND_NAMES[cracks[0] + 1]} — smooth it before reheating.`;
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
  burst(g.cx, g.baseY - 3 * g.bandH, 42, '#9fe8dc');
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
  $('result').hidden = false;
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
    btn.className = 'menu-card';
    btn.disabled = !unlocked;
    btn.innerHTML = `<div class="num">COMMISSION ${ROMAN[i]}</div>
      <div class="name">${level.name}</div>
      <div class="sub">${level.vessel}</div>
      ${save.ranks[i] ? `<div class="seal">${save.ranks[i]}</div>`
        : unlocked ? '<div class="sub">par ' + PAR[i] + ' moves</div>' : '<div class="sub">sealed</div>'}`;
    btn.addEventListener('click', () => { ensureAudio(); startLevel(i); });
    wrap.appendChild(btn);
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
  const grad = g.createLinearGradient(0, baseY - 6 * bandH, 0, baseY);
  grad.addColorStop(0, 'rgba(46,125,116,.85)');
  grad.addColorStop(1, 'rgba(232,135,58,.9)');
  g.fillStyle = grad;
  g.fill();
  if (level.rules.pigment) {
    g.save();
    vesselPath(g, cx, baseY, bandH, unit, level.target);
    g.clip();
    level.rules.pigment.forEach((c, i) => {
      if (!c) return;
      g.fillStyle = PIGMENT_FILL[c];
      g.fillRect(cx - 6 * unit, baseY - (i + 1) * bandH, 12 * unit, bandH);
    });
    g.restore();
  }
  vesselPath(g, cx, baseY, bandH, unit, level.target);
  g.strokeStyle = '#5c3d1c'; g.lineWidth = 2; g.stroke();
  g.fillStyle = '#6b4a26';
  g.font = 'italic 11px Georgia';
  g.textAlign = 'center';
  g.fillText(level.rules.pigment ? 'match silhouette + stripes' : 'match this silhouette', cx, 14);
}

function vesselPath(g, cx, baseY, bandH, unit, profile) {
  const pts = profile.map((r, i) => [r * unit, baseY - (i + 0.5) * bandH]);
  g.beginPath();
  g.moveTo(cx - pts[0][0] * 0.82, baseY);
  g.quadraticCurveTo(cx - pts[0][0], baseY - bandH * 0.18, cx - pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    const [px, py] = pts[i - 1], [x, y] = pts[i];
    g.quadraticCurveTo(cx - px, (py + y) / 2, cx - x, y);
  }
  const topY = baseY - P.BANDS * bandH;
  g.lineTo(cx - pts[5][0], topY);
  g.lineTo(cx + pts[5][0], topY);
  for (let i = pts.length - 1; i >= 1; i--) {
    const [px, py] = pts[i], [x, y] = pts[i - 1];
    g.quadraticCurveTo(cx + px, (py + y) / 2, cx + x, y);
  }
  g.quadraticCurveTo(cx + pts[0][0], baseY - bandH * 0.18, cx + pts[0][0] * 0.82, baseY);
  g.closePath();
}

// ---------- scene ----------
function drawScene(dt) {
  time += dt;
  // wall
  const ws = workshop();
  const wall = ctx.createLinearGradient(0, 0, 0, H);
  wall.addColorStop(0, ws.wall[0]); wall.addColorStop(0.62, ws.wall[1]); wall.addColorStop(1, ws.wall[2]);
  ctx.fillStyle = wall; ctx.fillRect(0, 0, W, H);
  // brick courses
  ctx.strokeStyle = 'rgba(0,0,0,.22)'; ctx.lineWidth = 2;
  for (let y = 26; y < H * 0.86; y += 34) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    for (let x = (Math.floor(y / 34) % 2) * 46; x < W; x += 92) {
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 34); ctx.stroke();
    }
  }
  drawFurnace();
  drawShelf();
  // floor / bench
  const floorY = H * 0.86;
  ctx.fillStyle = '#1c120c'; ctx.fillRect(0, floorY, W, H - floorY);
  ctx.fillStyle = '#54382a'; ctx.fillRect(W * 0.24, floorY - 8, W * 0.42, 12);
  ctx.fillStyle = '#3d281c';
  ctx.fillRect(W * 0.27, floorY + 4, 14, H - floorY);
  ctx.fillRect(W * 0.60, floorY + 4, 14, H - floorY);
  drawVessel();
  drawEmbers(dt);
}

function drawFurnace() {
  const x = W * 0.035, y = H * 0.30, w = W * 0.17, h = H * 0.56;
  ctx.fillStyle = '#4a2f22';
  ctx.beginPath();
  ctx.moveTo(x, y + h); ctx.lineTo(x, y + h * 0.24);
  ctx.quadraticCurveTo(x + w / 2, y - h * 0.10, x + w, y + h * 0.24);
  ctx.lineTo(x + w, y + h); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 3; ctx.stroke();
  // chimney
  ctx.fillStyle = '#3d281c'; ctx.fillRect(x + w * 0.40, y - h * 0.30, w * 0.20, h * 0.26);
  // glory hole
  const gx = x + w / 2, gy = y + h * 0.52, gr = Math.min(w, h) * 0.30;
  const flicker = save.settings.flash ? 0 : Math.sin(time * 7) * 0.05 + Math.sin(time * 13.7) * 0.03;
  const glow = ctx.createRadialGradient(gx, gy, gr * 0.1, gx, gy, gr * (1.9 + flicker));
  glow.addColorStop(0, 'rgba(255,214,150,.95)');
  glow.addColorStop(0.35, `rgba(${workshop().glow},.75)`);
  glow.addColorStop(1, `rgba(${workshop().glow},0)`);
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(gx, gy, gr * 1.9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe0ae';
  ctx.beginPath(); ctx.arc(gx, gy, gr * 0.72, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#241812'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(gx, gy, gr * 0.82, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(243,229,203,.85)';
  ctx.font = `italic ${Math.max(13, W * 0.011)}px Georgia`;
  ctx.textAlign = 'center';
  ctx.fillText('the glory hole', gx, y + h + 24);
}

function drawShelf() {
  if (W < 900) return;
  const x = W * 0.665, y = H * 0.205, w = W * 0.135;
  ctx.fillStyle = '#54382a';
  for (let r = 0; r < 4; r++) ctx.fillRect(x, y + 52 + r * 56, w, 8);
  const cols = ['rgba(46,125,116,.85)', 'rgba(181,80,42,.85)', 'rgba(169,124,47,.9)',
    'rgba(122,84,140,.85)', 'rgba(70,130,90,.85)', 'rgba(176,64,64,.85)',
    'rgba(64,110,160,.85)', 'rgba(190,120,50,.9)', 'rgba(90,150,120,.85)',
    'rgba(150,90,160,.85)', 'rgba(200,90,90,.85)', 'rgba(220,180,90,.92)'];
  P.LEVELS.forEach((level, i) => {
    const sx = x + 26 + (i % 3) * (w * 0.36);
    const sy = y + 52 + Math.floor(i / 3) * 56;
    vesselPath(ctx, sx, sy, 7.4, 3.1, level.target);
    if (save.ranks[i]) {
      ctx.fillStyle = cols[i]; ctx.fill();
      ctx.strokeStyle = 'rgba(20,12,8,.6)'; ctx.lineWidth = 1.5; ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(243,229,203,.28)'; ctx.lineWidth = 1.5; ctx.stroke();
    }
  });
  ctx.fillStyle = 'rgba(243,229,203,.7)';
  ctx.font = 'italic 13px Georgia'; ctx.textAlign = 'center';
  ctx.fillText('finished work', x + w / 2, y + 52 + 3 * 56 + 26);
}

function drawVessel() {
  const g = vesselGeom();
  // ease display profile toward sim profile
  for (let i = 0; i < P.BANDS; i++) {
    displayProfile[i] += (state.profile[i] - displayProfile[i]) * 0.22;
  }
  const heatT = state.heat / 100;
  const topY = g.baseY - P.BANDS * g.bandH;
  // blowpipe from upper right to the lip
  ctx.strokeStyle = '#8b8f94'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(W * 0.82, H * 0.14);
  ctx.lineTo(g.cx + displayProfile[5] * g.unit * 0.4, topY + 6);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W * 0.82, H * 0.14 - 2);
  ctx.lineTo(g.cx + displayProfile[5] * g.unit * 0.4, topY + 4);
  ctx.stroke();
  // heat glow
  const glow = ctx.createRadialGradient(g.cx, g.baseY - 3 * g.bandH, 10, g.cx, g.baseY - 3 * g.bandH, g.unit * 7);
  glow.addColorStop(0, `rgba(255,150,60,${0.34 * heatT})`);
  glow.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(g.cx, g.baseY - 3 * g.bandH, g.unit * 7, 0, Math.PI * 2); ctx.fill();
  // hover / selected band highlight
  const hi = screen === 'play' && !paused ? (hoverBand >= 0 ? hoverBand : selectedBand) : -1;
  if (hi >= 0 && tool !== 'blow') {
    ctx.fillStyle = 'rgba(255,217,160,.20)';
    const y = g.baseY - (hi + 1) * g.bandH;
    ctx.fillRect(g.cx - 6 * g.unit, y, 12 * g.unit, g.bandH);
    ctx.strokeStyle = 'rgba(255,217,160,.65)'; ctx.lineWidth = 1.5;
    ctx.strokeRect(g.cx - 6 * g.unit, y, 12 * g.unit, g.bandH);
  }
  // vessel body: molten amber cooling toward teal glass
  vesselPath(ctx, g.cx, g.baseY, g.bandH, g.unit, displayProfile);
  const body = ctx.createLinearGradient(g.cx - 5 * g.unit, 0, g.cx + 5 * g.unit, 0);
  const hot = [232, 116, 44], cool = [46, 125, 116];
  const mix = (a, b) => Math.round(b + (a - b) * heatT);
  const mid = `rgb(${mix(hot[0], cool[0])},${mix(hot[1], cool[1])},${mix(hot[2], cool[2])})`;
  body.addColorStop(0, 'rgba(52,24,12,.96)');
  body.addColorStop(0.22, mid);
  body.addColorStop(0.42, heatT > 0.35 ? '#ffb45e' : '#4f9a8c');
  body.addColorStop(0.52, heatT > 0.35 ? '#ffd9a0' : '#79bcae');
  body.addColorStop(0.64, mid);
  body.addColorStop(1, 'rgba(52,24,12,.96)');
  ctx.fillStyle = body; ctx.fill();
  if (state.pigment.some((c) => c > 0)) {
    ctx.save();
    vesselPath(ctx, g.cx, g.baseY, g.bandH, g.unit, displayProfile);
    ctx.clip();
    state.pigment.forEach((c, i) => {
      if (!c) return;
      ctx.fillStyle = PIGMENT_FILL[c];
      ctx.fillRect(g.cx - 6 * g.unit, g.baseY - (i + 1) * g.bandH, 12 * g.unit, g.bandH);
      ctx.fillStyle = 'rgba(255,243,224,.35)';
      ctx.fillRect(g.cx - 6 * g.unit, g.baseY - (i + 1) * g.bandH, 12 * g.unit, 3);
    });
    ctx.restore();
    vesselPath(ctx, g.cx, g.baseY, g.bandH, g.unit, displayProfile);
  }
  ctx.strokeStyle = 'rgba(43,22,10,.85)'; ctx.lineWidth = 2.5; ctx.stroke();
  // sharp-step warning seams (annealing law)
  if (P.LEVELS[levelIdx].rules.annealing) {
    ctx.strokeStyle = 'rgba(255,84,60,.9)'; ctx.lineWidth = 2.5;
    for (const i of P.annealingCracks(state.profile)) {
      const y = g.baseY - (i + 1) * g.bandH;
      const half = Math.min(displayProfile[i], displayProfile[i + 1]) * g.unit;
      ctx.beginPath();
      for (let x = -half; x <= half; x += 14) {
        const yy = y + ((Math.round((x + half) / 14) % 2) ? -4 : 4);
        if (x === -half) ctx.moveTo(g.cx + x, yy); else ctx.lineTo(g.cx + x, yy);
      }
      ctx.stroke();
    }
  }
  // band seams + names
  ctx.strokeStyle = 'rgba(43,22,10,.30)'; ctx.lineWidth = 1.5;
  ctx.font = `italic ${Math.max(12, W * 0.0105)}px Georgia`;
  for (let i = 0; i < P.BANDS; i++) {
    const y = g.baseY - i * g.bandH;
    if (i > 0) { ctx.beginPath(); ctx.moveTo(g.cx - displayProfile[i] * g.unit, y); ctx.lineTo(g.cx + displayProfile[i] * g.unit, y); ctx.stroke(); }
    const labelY = y - g.bandH / 2;
    ctx.fillStyle = 'rgba(24,14,8,.72)';
    const nameW = ctx.measureText(P.BAND_NAMES[i]).width;
    ctx.beginPath();
    ctx.roundRect(g.cx - 6.3 * g.unit - nameW - 10, labelY - 11, nameW + 16, 22, 6);
    ctx.roundRect(g.cx + 6.3 * g.unit - 6, labelY - 11, 26, 22, 6);
    ctx.fill();
    ctx.fillStyle = i === hi ? '#ffd9a0' : '#f3e5cb';
    ctx.textAlign = 'right';
    ctx.fillText(P.BAND_NAMES[i], g.cx - 6.3 * g.unit, labelY + 4);
    ctx.font = `bold ${Math.max(14, W * 0.012)}px Georgia`;
    ctx.textAlign = 'left';
    ctx.fillText(String(state.profile[i]), g.cx + 6.3 * g.unit + 1, labelY + 5);
    ctx.font = `italic ${Math.max(12, W * 0.0105)}px Georgia`;
  }
  // specular streak
  ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(g.cx - displayProfile[4] * g.unit * 0.55, topY + g.bandH * 0.8);
  ctx.quadraticCurveTo(g.cx - displayProfile[2] * g.unit * 0.72, g.baseY - 3 * g.bandH,
    g.cx - displayProfile[0] * g.unit * 0.5, g.baseY - g.bandH * 0.5);
  ctx.stroke();
  if (state.status === 'ruined') {
    ctx.strokeStyle = 'rgba(20,10,6,.9)'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(g.cx - 40, topY + 30); ctx.lineTo(g.cx - 8, g.baseY - 3.4 * g.bandH);
    ctx.lineTo(g.cx + 26, g.baseY - 2.2 * g.bandH); ctx.lineTo(g.cx + 4, g.baseY - 30);
    ctx.stroke();
  }
}

function drawEmbers(dt) {
  if (embers.length < 46 && Math.random() < 0.5) {
    embers.push({ x: W * 0.13 + (Math.random() - 0.5) * W * 0.1, y: H * 0.55,
      vx: 14 + Math.random() * 30, vy: -26 - Math.random() * 44, life: 2.6 + Math.random() * 2 });
  }
  for (const e of [...embers, ...sparks]) {
    e.life -= dt;
    e.x += e.vx * dt; e.y += e.vy * dt;
    if (e.vy < 0 && sparks.includes(e)) e.vy += 260 * dt;
  }
  embers = embers.filter((e) => e.life > 0);
  sparks = sparks.filter((e) => e.life > 0);
  for (const e of embers) {
    ctx.fillStyle = `rgba(255,${150 + Math.floor(Math.random() * 60)},70,${Math.min(0.85, e.life / 2)})`;
    ctx.beginPath(); ctx.arc(e.x, e.y, 2.1, 0, Math.PI * 2); ctx.fill();
  }
  for (const e of sparks) {
    ctx.fillStyle = e.color;
    ctx.globalAlpha = Math.min(1, e.life * 2);
    ctx.beginPath(); ctx.arc(e.x, e.y, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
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
