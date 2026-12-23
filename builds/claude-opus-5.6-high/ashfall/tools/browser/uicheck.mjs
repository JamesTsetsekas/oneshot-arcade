// Settings, vendor, forge, salvage, points and respec through the real interface. usage: node uicheck.mjs [url]
import { open } from './lib.mjs';
const url = process.argv[2] ?? 'http://localhost:5910/?dev';
const o = await open(1280, 720, url), { p } = o, ev = (f, a) => p.evaluate(f, a), wait = (n) => p.waitForTimeout(n), R = {};
const inv = () => ev(() => window.__ashfall.rt.session.char.inventory.items.length);
const panels = (l) => ev((l) => { const s = window.__ashfall.rt.session; s.closeAll(); for (const q of l) s.open(q); }, l);
try {
  await o.menu(); await p.click('text=Settings'); await p.click('text=Low'); await p.click('text=Controls');
  await p.click('.binds .opt:nth-child(1) .key'); await p.keyboard.press('z'); await wait(80); R.rebound = await p.textContent('.binds .opt:nth-child(1) .key');
  await p.click('text=Accessibility'); await p.click('text=Patterned danger marks'); await wait(300); await p.reload(); await o.menu();
  R.persisted = await ev(() => { const s = window.__ashfall.rt.settings; return [s.quality, s.binds.skill0, s.colorblind].join(); });
  await p.click('text=Settings'); await p.click('text=Controls'); await p.click('text=Left-handed');
  R.left = await ev(() => `${window.__ashfall.rt.settings.binds.skill0} swap ${window.__ashfall.rt.settings.swapMouse}`);
  await p.click('text=Default keys'); await p.keyboard.press('Escape'); await o.menu();

  await ev(() => window.__ashfall.start('cinder', 21)); await o.game();
  await ev(() => { const s = window.__ashfall.rt.session, c = s.char; c.gold = 3000; c.dust = 300; c.level = 9; c.skillPts = 8; c.attrPts = 4; c.flags.artificer = true; c.glyphs = { 'ember:0': 4 }; s.bump(); });
  await panels(['vendor', 'inventory']); await wait(150); const n0 = await inv();
  for (let i = 0; i < 3; i++) { await p.click('.ware >> nth=0'); await wait(60); } R.bought = (await inv()) - n0;
  await p.click('.panel.inv .cell-item >> nth=1', { button: 'right' }); await wait(100); R.afterSell = (await inv()) - n0; R.buyback = (await p.$$('text=Buy back')).length;

  await panels(['artificer', 'inventory']); await wait(150); await (await p.$$('.pi.r-tempered'))[0].click(); await wait(100);
  const line = await p.$('.work .line');
  if (line) { const t0 = await line.textContent(); await line.click(); await p.click('.work .btn:has-text("Rework")'); await wait(120); R.rework = `${t0} => ${await p.textContent('.work .line >> nth=0')}`; }
  const cut = await p.$('.work .btn:has-text("Cut a socket")'); if (cut) { await cut.click(); await wait(100); }
  const g = await p.$('.work .gl'); if (g) { await g.click(); await wait(100); }
  R.glyphs = await ev(() => JSON.stringify(window.__ashfall.rt.session.char.glyphs)); await o.shot('u_forge');

  await panels(['inventory']); await wait(150); await (await p.$('.panel.inv .cell-item.r-tempered')).click(); await wait(80);
  await p.click('text=★ Mark'); await wait(80); R.favLocked = await p.isDisabled('.acts .btn:has-text("Salvage")'); await p.click('text=Unmark'); await wait(80);
  const n1 = await inv(); await p.click('.acts .btn:has-text("Salvage")'); await wait(80); R.salvaged = n1 - (await inv());
  await p.keyboard.press('Escape'); await p.keyboard.press('c'); await p.click('.plus >> nth=0'); await wait(60); R.attrPts = await ev(() => window.__ashfall.rt.session.char.attrPts); await o.shot('u_char'); await p.keyboard.press('c');
  await p.keyboard.press('k'); await p.dblclick('.node:has-text("Cinder Ring")'); await p.click('.node:has-text("Furnace")'); await p.click('.sk-r .gold-b'); await wait(80); await o.shot('u_skills'); R.bar = await ev(() => window.__ashfall.rt.session.char.hotbar.join()); await p.keyboard.press('k');
  await panels(['healer']); await wait(100); await p.click('text=Unlearn everything'); await p.click('text=Yes, unlearn everything'); await wait(80); R.respec = await ev(() => `${window.__ashfall.rt.session.char.skillPts}/${window.__ashfall.rt.session.char.attrPts}`); await p.keyboard.press('Escape');
  await p.keyboard.press('Tab'); await wait(400); await o.shot('u_automap');
} catch (e) { console.log('FAILED', e.message.slice(0, 500)); await o.shot('u_err'); }
console.log(JSON.stringify(R, null, 1)); await o.done();
