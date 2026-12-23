import { driver, open, ready, recorder, until } from './lib.mjs';

const NAMES = {
  helix: { hq: 'corerelay', supply: 'gridpylon', bay: 'assemblybay', line: 'bulwark', count: 6, foeHq: 'heartgrove' },
  chorus: { hq: 'heartgrove', supply: 'rootnode', bay: 'broodhollow', line: 'thornling', count: 9, foeHq: 'corerelay' },
};

/** Plays every tutorial step with mouse and keyboard, following only what the lesson asks for. */
export async function tutorial(browser, base, out, side = 'helix') {
  const { list, check } = recorder(`tutorial ${side}`);
  const N = NAMES[side];
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const p = await open(ctx, `${base}?check`, 3);
  const d = driver(p);
  await ready(p);
  if (side === 'helix') await p.getByRole('button', { name: /^Tutorial/ }).click();
  else {
    await p.getByRole('button', { name: /^Play/ }).click();
    await p.getByRole('radio', { name: /Verdant Chorus/ }).click();
    await p.getByRole('button', { name: /in the tutorial/ }).click();
  }
  await d.sleep(1200);
  const index = () => p.evaluate(() => (window.shardfront.ui.get().banner ? 99 : window.shardfront.tutorial.get()?.index ?? -1));
  let failed = false;
  const pass = async (n, name, ms = 8000) => {
    if (failed) return;
    if (!check(name, await until(async () => (await index()) > n, ms))) { failed = true; await d.shot(`${out}/fail-tutorial-${side}.jpg`); }
  };
  const first = async (sel) => (await d.find(sel)).find((v) => v.on);

  await p.keyboard.down('ArrowRight');
  await d.sleep(250);
  await p.keyboard.up('ArrowRight');
  await d.look(30, 130);
  await d.key('Home');
  await pass(0, 'move the camera');
  await d.sleep(400);
  await d.box(await d.find({ worker: 1 }), 24);
  await pass(1, 'select workers with a box');
  await d.clickAt(33, 137, { button: 'right' });
  await pass(2, 'move');
  if (side === 'helix') await d.shot(`${out}/tutorial.jpg`);
  await d.click((await d.find({ id: 'ore' })).filter((o) => o.on)[2], { button: 'right' });
  await pass(3, 'gather');
  await d.click(await first({ id: N.hq }));
  await d.key('q');
  await pass(4, 'produce a worker');
  await d.speed(4);
  await d.click(await first({ worker: 1 }));
  await d.key('b');
  await d.key('w');
  await d.clickAt(33, 130);
  await pass(5, 'build a supply structure', 14000);
  await until(async () => (await d.hud()).ore >= 150, 15000);
  await d.speed(1);
  await d.sleep(200);
  await d.click((await d.find({ worker: 1 }))[1]);
  await d.key('b');
  await d.key('e');
  await d.clickAt(34, 137);
  await d.speed(4);
  await pass(6, 'build a production structure', 20000);
  await d.click(await first({ id: N.bay }));
  await d.key('r');
  await d.clickAt(38, 131);
  for (let i = 0; i < 50 && !failed && (await d.find({ id: N.line })).length < N.count; i++) {
    const h = await d.hud();
    if (h.used >= h.cap - 2 && h.ore >= 80 && (await d.find({ id: N.supply })).every((x) => x.done)) {
      await d.click(await first({ worker: 1 }));
      await d.key('b');
      await d.key('w');
      await d.clickAt(24 + (i % 3) * 3.2, 125);
    } else { await d.click(await first({ id: N.bay })); await d.key('w'); await d.key('w'); }
    await d.sleep(600);
  }
  await pass(7, 'produce a squad', 15000);
  await d.speed(1);
  await d.key(',');
  await d.key('Control+1');
  await d.sleep(150);
  await d.key('1');
  await pass(8, 'assign and recall a control group');
  await d.key('Home');
  await d.sleep(450);
  if (side === 'helix') { await d.click(await first({ id: N.line })); await d.key('q'); await d.sleep(400); await d.key('q'); } else { await d.click(await first({ worker: 1 })); await d.key('q'); await d.click(await first({ id: N.supply })); }
  await pass(9, 'use an ability', 20000);
  await d.key('1');
  await d.key('a');
  await d.map(82, 87);
  await pass(10, 'attack-move by minimap');
  await d.speed(3);
  if (!failed) await until(async () => { await d.key('1'); await d.key('a'); await d.map(88.5, 80.5); return (await index()) === 99 || (await d.ui()).screen === 'post'; }, 60000, 1200);
  check('destroy the objective and win', await until(async () => (await d.ui()).screen === 'post' && p.evaluate(() => { const s = window.shardfront.post.get().summary; return s.winner === s.human; }), 8000));
  check('completion is recorded', await p.evaluate(() => window.shardfront.profile.get().tutorialDone));
  check('no console errors', p.errors.length === 0, p.errors.slice(0, 3).join(' | '));
  await ctx.close();
  return list;
}
export const chorusTutorial = (b, base, out) => tutorial(b, base, out, 'chorus');
