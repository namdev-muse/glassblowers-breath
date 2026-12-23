// The Glassblower's Breath v1.0.0 — headless render check.
// Drives the real game: menu, shaping to par on commission I,
// named denials, heat/stiff/reheat, anneal, pause, size sweep.
import path from 'node:path';
import { launchGame, makeChecker, GAME_DIR } from './browser-harness.js';

const { check, summary } = makeChecker('render-check');
const shotDir = path.join(GAME_DIR, 'docs', 'screenshots');

const { page, errors, goto, shot, close } = await launchGame({ width: 1280, height: 720 });
try {
  await goto();
  let s = await page.evaluate(() => window.__glassblower.state());
  check('hook reports version 1.0.0', s.version === '1.0.0', s.version);
  check('menu first', s.screen === 'menu');
  check('menu title visible', await page.locator('#menu h1').isVisible());
  check('twelve commission cards', await page.locator('.menu-card').count() === 12);
  check('twelve mini vessel sketches', await page.locator('.card-mini').count() === 12);
  await shot(path.join(shotDir, 'menu-1280x720.png'));

  await goto('?level=1');
  s = await page.evaluate(() => window.__glassblower.state());
  check('commission 1 starts in play', s.screen === 'play' && s.level === 1);
  check('gather profile', s.profile.join() === '2,2,2,2,2,2', s.profile.join());
  check('stripe legend hidden before pigment', await page.locator('#card-legend').isHidden());
  await shot(path.join(shotDir, 'commission1-1280x720.png'));

  // solver par path for commission I: blow blow pinch0 pinch3 reheat pinch4 pinch4
  const path1 = [{ tool: 'blow' }, { tool: 'blow' }, { tool: 'pinch', band: 0 },
    { tool: 'pinch', band: 3 }, { tool: 'reheat' }, { tool: 'pinch', band: 4 }, { tool: 'pinch', band: 4 }];
  for (const a of path1) await page.evaluate((act) => window.__glassblower.doAction(act), a);
  s = await page.evaluate(() => window.__glassblower.state());
  check('par path reaches target in 7 moves', s.profile.join() === s.target.join() && s.moves === 7,
    s.profile.join() + ' moves=' + s.moves);
  await page.waitForTimeout(600);
  await shot(path.join(shotDir, 'commission1-shaped-1280x720.png'));
  await page.evaluate(() => window.__glassblower.doAnneal());
  s = await page.evaluate(() => window.__glassblower.state());
  check('anneal settles vessel', s.status === 'annealed' && s.screen === 'result');
  check('result seal shows S at par', (await page.locator('#result-seal').textContent()) === 'S');
  await page.waitForTimeout(700); // let the wax-seal stamp land
  await shot(path.join(shotDir, 'win-1280x720.png'));

  // heat / stiff / reheat + named denial on commission II
  await goto('?level=2');
  for (let i = 0; i < 4; i++) {
    await page.evaluate((band) => window.__glassblower.doAction({ tool: 'pinch', band }), i);
  }
  s = await page.evaluate(() => window.__glassblower.state());
  check('four moves stiffen glass', s.heat === 20, s.heat);
  await page.evaluate(() => window.__glassblower.doAction({ tool: 'blow' }));
  check('stiff denial named in toast', /too stiff/.test(await page.locator('#toast').textContent()));
  await page.keyboard.press('h');
  s = await page.evaluate(() => window.__glassblower.state());
  check('H reheats', s.heat === 100, s.heat);
  await page.keyboard.press('p');
  check('pause overlay', await page.locator('#paused').isVisible());
  await page.keyboard.press('p');

  // commission III paddle unlocked
  await goto('?level=3');
  check('paddle enabled on commission III', await page.locator('#tool-paddle').isEnabled());
  await page.evaluate(() => window.__glassblower.doAction({ tool: 'paddle', band: 1 }));
  s = await page.evaluate(() => window.__glassblower.state());
  check('paddle pushes glass up', s.profile.join() === '3,2,3,2,2,2', s.profile.join());
  await page.waitForTimeout(500);
  await shot(path.join(shotDir, 'commission3-1280x720.png'));

  // commission VI (M2 hardest): paddle-only lip, relit workshop,
  // low-heat glass stays saturated, solver path anneals at par
  await goto('?level=6');
  s = await page.evaluate(() => window.__glassblower.state());
  check('commission 6 starts in play', s.screen === 'play' && s.level === 6 && s.par === 13);
  await shot(path.join(shotDir, 'commission6-1280x720.png'));
  const path6 = [{ tool: 'blow' }, { tool: 'blow' }, { tool: 'blow' }, { tool: 'reheat' },
    { tool: 'pinch', band: 1 }, { tool: 'pinch', band: 1 }, { tool: 'pinch', band: 2 },
    { tool: 'pinch', band: 2 }, { tool: 'reheat' }, { tool: 'pinch', band: 2 },
    { tool: 'pinch', band: 3 }, { tool: 'paddle', band: 4 }, { tool: 'paddle', band: 4 }];
  for (const a of path6.slice(0, 3)) await page.evaluate((act) => window.__glassblower.doAction(act), a);
  s = await page.evaluate(() => window.__glassblower.state());
  check('commission 6 cooling after three blows', s.moves === 3 && s.heat === 40, s.moves + '/' + s.heat);
  await page.waitForTimeout(500);
  await shot(path.join(shotDir, 'commission6-shaped-1280x720.png'));
  for (const a of path6.slice(3)) await page.evaluate((act) => window.__glassblower.doAction(act), a);
  s = await page.evaluate(() => window.__glassblower.state());
  check('commission 6 par path reaches target', s.profile.join() === s.target.join() && s.moves === 13,
    s.profile.join() + ' moves=' + s.moves);

  // commission XII (M4 climax): sag + pigment + annealing together,
  // solver path anneals at par 19 with stripes matched
  await goto('?level=12');
  s = await page.evaluate(() => window.__glassblower.state());
  check('commission 12 starts in play', s.screen === 'play' && s.level === 12 && s.par === 19);
  check('commission 12 carries all three systems',
    s.rules.sag && s.rules.annealing && Array.isArray(s.rules.pigment));
  check('pigment rod enabled on commission XII', await page.locator('#tool-pigment').isEnabled());
  check('stripe legend shown on commission XII', await page.locator('#card-legend').isVisible());
  await page.evaluate(() => window.__glassblower.doAnneal());
  check('anneal refusal names bands', /the (foot|belly|shoulder|neck|collar|lip)/.test(await page.locator('#toast').textContent()),
    await page.locator('#toast').textContent());
  check('all three system chips lit on card',
    await page.locator('#card-systems .chip.lit').count() === 3);
  await shot(path.join(shotDir, 'commission12-1280x720.png'));
  await page.evaluate(() => window.__glassblower.doAction({ tool: 'blow' }));
  await page.waitForTimeout(130);
  await shot(path.join(shotDir, 'fx-blow-early-1280x720.png'));
  await page.waitForTimeout(240);
  await shot(path.join(shotDir, 'fx-blow-late-1280x720.png'));
  await goto('?level=12'); // reset after the FX blow, par path follows clean
  const path12 = [{ tool: 'pinch', band: 0 }, { tool: 'paddle', band: 3 },
    { tool: 'paddle', band: 4 }, { tool: 'pigment', band: 1 }, { tool: 'reheat' },
    { tool: 'pigment', band: 1 }, { tool: 'pigment', band: 2 }, { tool: 'pigment', band: 4 },
    { tool: 'pigment', band: 4 }, { tool: 'reheat' }, { tool: 'blow' }, { tool: 'blow' },
    { tool: 'pinch', band: 0 }, { tool: 'paddle', band: 4 }, { tool: 'reheat' },
    { tool: 'pinch', band: 1 }, { tool: 'pinch', band: 2 }, { tool: 'paddle', band: 3 },
    { tool: 'pigment', band: 5 }];
  for (const a of path12.slice(0, 9)) await page.evaluate((act) => window.__glassblower.doAction(act), a);
  s = await page.evaluate(() => window.__glassblower.state());
  check('commission 12 stripes laid mid-path', s.pigment.join() === '0,2,1,0,2,0', s.pigment.join());
  await page.waitForTimeout(500);
  await shot(path.join(shotDir, 'commission12-shaped-1280x720.png'));
  for (const a of path12.slice(9)) await page.evaluate((act) => window.__glassblower.doAction(act), a);
  s = await page.evaluate(() => window.__glassblower.state());
  check('commission 12 par path reaches target + stripes',
    s.profile.join() === s.target.join() && s.pigment.join() === s.pigmentTarget.join() && s.moves === 19,
    s.profile.join() + ' pig=' + s.pigment.join() + ' moves=' + s.moves);
  await page.evaluate(() => window.__glassblower.doAnneal());
  s = await page.evaluate(() => window.__glassblower.state());
  check('commission 12 anneals at par', s.status === 'annealed' &&
    (await page.locator('#result-seal').textContent()) === 'S');

  // M4 systems taught alone: VII sag, VIII pigment, IX annealing
  await goto('?level=7');
  s = await page.evaluate(() => window.__glassblower.state());
  check('commission 7 carries sag alone', s.rules.sag && !s.rules.pigment && !s.rules.annealing);
  check('pigment rod sealed on commission VII', await page.locator('#tool-pigment').isDisabled());
  const gather7 = s.profile.join();
  for (const a of [{ tool: 'blow' }, { tool: 'blow' }, { tool: 'blow' }, { tool: 'blow' }]) {
    await page.evaluate((act) => window.__glassblower.doAction(act), a);
  }
  await page.evaluate(() => window.__glassblower.doAction({ tool: 'reheat' }));
  check('sag readout names the slump', /slumps wider/.test(await page.locator('#readout').textContent()));
  await shot(path.join(shotDir, 'commission7-1280x720.png'));

  await goto('?level=8');
  s = await page.evaluate(() => window.__glassblower.state());
  check('commission 8 carries pigment alone', !!s.rules.pigment && !s.rules.sag && !s.rules.annealing);
  check('pigment rod enabled on commission VIII', await page.locator('#tool-pigment').isEnabled());
  await page.keyboard.press('4');
  await page.keyboard.press('ArrowDown'); // selected band 2 -> 1 (belly, teal stripe)
  await page.keyboard.press(' ');
  s = await page.evaluate(() => window.__glassblower.state());
  check('keyboard pigment lays teal on belly', s.pigment[1] === 1 && s.moves === 1, s.pigment.join());
  await page.waitForTimeout(400);
  await shot(path.join(shotDir, 'commission8-1280x720.png'));

  await goto('?level=9');
  s = await page.evaluate(() => window.__glassblower.state());
  check('commission 9 carries annealing alone', s.rules.annealing && !s.rules.sag && !s.rules.pigment);
  for (const a of [{ tool: 'blow' }, { tool: 'blow' }, { tool: 'blow' },
    { tool: 'pinch', band: 3 }]) {
    await page.evaluate((act) => window.__glassblower.doAction(act), a);
  }
  s = await page.evaluate(() => window.__glassblower.state());
  check('sharp step crafted on commission IX', s.profile.join() === '5,5,5,4,5,2', s.profile.join());
  await page.waitForTimeout(400);
  await shot(path.join(shotDir, 'commission9-sharp-1280x720.png'));
  await page.evaluate(() => window.__glassblower.doAction({ tool: 'reheat' }));
  check('annealing denial named in toast', /sharp step/.test(await page.locator('#toast').textContent()));
  s = await page.evaluate(() => window.__glassblower.state());
  check('annealing denial is free', s.moves === 4 && s.heat === 20, s.moves + '/' + s.heat);
  check('deadlock readout names free restart',
    /restart \(R\) is free/.test(await page.locator('#readout').textContent()),
    await page.locator('#readout').textContent());
  await shot(path.join(shotDir, 'commission9-deadlock-1280x720.png'));

  // seed coherent progress (I-VI annealed) for the menu captures
  await goto();
  await page.evaluate(() => {
    const save = JSON.parse(localStorage.getItem('glassblowers-breath') || '{}');
    save.ranks = { 0: 'S', 1: 'S', 2: 'S', 3: 'S', 4: 'S', 5: 'S' };
    localStorage.setItem('glassblowers-breath', JSON.stringify(save));
  });

  // size sweep: menu + play must not clip
  for (const [w, h] of [[1280, 720], [2560, 1080], [1080, 2340]]) {
    await page.setViewportSize({ width: w, height: h });
    await goto();
    const menuBox = await page.locator('#menu-board').boundingBox();
    check(`menu fits ${w}x${h}`, menuBox && menuBox.x >= -2 && menuBox.x + menuBox.width <= w + 2,
      JSON.stringify(menuBox));
    const lastCard = await page.locator('.menu-card').last().boundingBox();
    check(`twelve cards no-scroll ${w}x${h}`,
      menuBox && menuBox.y >= -2 && menuBox.y + menuBox.height <= h + 2 &&
      lastCard && lastCard.y + lastCard.height <= h + 2,
      JSON.stringify({ menuBox, lastCard }));
    await shot(path.join(shotDir, `menu-${w}x${h}.png`));
    await goto('?level=3');
    const bar = await page.locator('#controls-bar').boundingBox();
    check(`controls fit ${w}x${h}`, bar && bar.x >= -2 && bar.x + bar.width <= w + 2, JSON.stringify(bar));
    await shot(path.join(shotDir, `commission3-${w}x${h}.png`));
  }
  check('no console errors', errors.length === 0, errors.join(' | '));
} finally {
  await close();
}
summary();
