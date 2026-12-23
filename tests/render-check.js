// The Glassblower's Breath v0.1.0 — headless render check.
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
  check('hook reports version 0.1.0', s.version === '0.1.0', s.version);
  check('menu first', s.screen === 'menu');
  check('menu title visible', await page.locator('#menu h1').isVisible());
  check('twelve commission cards', await page.locator('.menu-card').count() === 12);
  await shot(path.join(shotDir, 'menu-1280x720.png'));

  await goto('?level=1');
  s = await page.evaluate(() => window.__glassblower.state());
  check('commission 1 starts in play', s.screen === 'play' && s.level === 1);
  check('gather profile', s.profile.join() === '2,2,2,2,2,2', s.profile.join());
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

  // size sweep: menu + play must not clip
  for (const [w, h] of [[2560, 1080], [1080, 2340]]) {
    await page.setViewportSize({ width: w, height: h });
    await goto();
    const menuBox = await page.locator('#menu-board').boundingBox();
    check(`menu fits ${w}x${h}`, menuBox && menuBox.x >= -2 && menuBox.x + menuBox.width <= w + 2,
      JSON.stringify(menuBox));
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
