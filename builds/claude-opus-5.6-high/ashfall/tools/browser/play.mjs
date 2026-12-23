// Real mouse and keyboard walkthrough. usage: node play.mjs [url]
import { open } from './lib.mjs';
const url = process.argv[2] ?? 'http://localhost:5910/?dev';
const o = await open(1280, 720, url), { p } = o;
const ev = (f, a) => p.evaluate(f, a), R = {}, wait = (n) => p.waitForTimeout(n), step = (n, v) => { R[n] = v; };
const st = () => ev(() => { const s = window.__ashfall.rt.session, w = s.world, c = s.char; return { x: +w.player.x.toFixed(1), z: +w.player.z.toFixed(1), hp: Math.round(w.player.hp), fo: Math.round(w.focus), kills: c.stats.kills, items: c.inventory.items.length, lvl: c.level, zone: w.plan.id, panels: [...s.panels], gold: c.gold }; });
const foe = () => ev(() => {
  const { session: s, view: v } = window.__ashfall.rt, w = s.world, pl = w.player; let b = null, bd = 1e9;
  for (const a of w.actors) { if (a.dead || a.untargetable || a.def.ai === 'inert') continue; const d = Math.hypot(a.x - pl.x, a.z - pl.z); if (d < bd) { bd = d; b = a; } }
  if (!b) return null; const q = v.project(b.x, b.height * b.scale * 0.5, b.z); return { d: bd, sx: q.x, sy: q.y, ok: q.ok, x: b.x, z: b.z };
});
const toward = (f) => ev((f) => { const { session: s, view: v } = window.__ashfall.rt, pl = s.world.player, path = s.world.nav.path(pl.x, pl.z, f.x, f.z) ?? [f]; let q = path[0]; for (const c of path) { q = c; if (Math.hypot(c.x - pl.x, c.z - pl.z) > 2) break; } const d = Math.hypot(q.x - pl.x, q.z - pl.z) || 1, k = Math.min(4.5, d) / d; return v.project(pl.x + (q.x - pl.x) * k, 0, pl.z + (q.z - pl.z) * k); }, f);
const hold = async (x, y, ms, button = 'left') => { await p.mouse.move(x, y); await p.mouse.down({ button }); await wait(ms); await p.mouse.up({ button }); };
try {
  await o.menu(); await p.click('text=Create Warden'); await p.fill('input[type=text]', 'Isolde'); await p.click('text=Step into the ash'); await o.game(); await wait(400);
  await p.click('.lab:has-text("Prioress Hale")'); await p.waitForSelector('.dialogue', { timeout: 9000 });
  for (let i = 0; i < 9 && await p.$('.dialogue'); i++) { await p.click('.dialogue .btn'); await wait(120); }
  step('quest accepted', (await ev(() => window.__ashfall.rt.session.char.quests.main)) === 1);
  let a = await st(); await hold(420, 330, 900); let b = await st(); step('walk m', Math.hypot(a.x - b.x, a.z - b.z).toFixed(1));
  a = await st(); await p.mouse.move(700, 200); await p.keyboard.press('Space'); await wait(350); b = await st(); step('evade m', Math.hypot(a.x - b.x, a.z - b.z).toFixed(1));
  for (let i = 0; i < 20 && (await st()).zone === 'refuge'; i++) { const l = await p.$('.lab:has-text("The Soot March")'), bb = l && await l.boundingBox().catch(() => null); if (bb) { await hold(bb.x + bb.width / 2, bb.y + bb.height / 2, 50); await wait(700); } else await hold(380, 230, 500); }
  await wait(700); await o.game(); step('zone by exit', (await st()).zone);
  const t0 = Date.now(); let last = await st();
  while (Date.now() - t0 < 34000 && last.kills < 14) {
    const f = await foe(); if (!f) break;
    if (f.ok && f.d < 11 && f.sx > 10 && f.sx < 1270 && f.sy > 10 && f.sy < 580) { if (last.fo > 30 && f.d < 3.2) { await hold(f.sx, f.sy, 60, 'right'); await wait(200); } else await hold(f.sx, f.sy, 260); }
    else { const l = await toward(f); await hold(l.x, l.y, 350); }
    last = await st(); if (last.hp < 45) await p.keyboard.press('1');
    const lab = await p.$('.lab.worn, .lab.tempered, .lab.inscribed, .lab.relic');
    if (lab && Math.random() < 0.6) { const bb = await lab.boundingBox().catch(() => null); if (bb) { await hold(bb.x + bb.width / 2, bb.y + bb.height / 2, 50); await wait(650); } }
  }
  step('fight', await st()); await o.shot('p_fight');
  await ev(() => { window.__ashfall.rt.session.world.invulnerable = true; });
  await p.keyboard.press('k'); await wait(250); const node = await p.$('.node.open:not(.have)');
  if (node) { await node.click(); await wait(80); await p.click('.sk-r .gold-b'); await wait(150); }
  step('hotbar', await ev(() => window.__ashfall.rt.session.char.hotbar.join())); await o.shot('p_skill'); await p.keyboard.press('k');
  await p.keyboard.press('i'); await wait(250); const eq = () => ev(() => Object.keys(window.__ashfall.rt.session.char.equipment).join()); const n0 = await eq();
  const cells = await p.$$('.cell-item:not(.bad)'); step('usable items', cells.length);
  if (cells[0]) {
    const bb = await cells[0].boundingBox(), gr = await (await p.$('.grid')).boundingBox();
    await p.mouse.move(bb.x + 12, bb.y + 12); await p.mouse.down(); await p.mouse.move(gr.x + gr.width - 60, gr.y + 40, { steps: 6 }); await o.shot('p_drag'); await p.mouse.up(); await wait(150);
    step('dragged', await ev(() => window.__ashfall.rt.session.char.inventory.items.map((q) => `${q.x},${q.y}`).join(' ')));
    const c2 = await p.$('.cell-item:not(.bad)'); if (c2) await c2.click({ button: 'right' }); await wait(200);
  }
  step('equipment', `${n0} -> ${await eq()}`); await p.keyboard.press('Escape');
  await p.keyboard.press('t'); await wait(3200); step('gate', await ev(() => window.__ashfall.rt.session.world.objects.filter((q) => q.id === 'townPortal').length)); await o.shot('p_gate');
  await ev(() => { window.__ashfall.rt.session.world.invulnerable = false; }); const td = Date.now();
  while (Date.now() - td < 9000 && !(await p.$('.death'))) { await ev(() => { const w = window.__ashfall.rt.session.world; w.player.hp = Math.min(w.player.hp, 1); }); const f = await foe(); if (f) { const l = await toward(f); await hold(l.x, l.y, 400); } }
  step('death screen', !!(await p.$('.death'))); await wait(300); await o.shot('p_death'); if (await p.$('.death')) { await p.click('.death .btn'); await wait(1500); } step('respawned', await st());
  await p.keyboard.press('Escape'); await wait(200); await p.click('text=Save and quit to menu'); await p.click('text=Save and leave to the menu?'); await o.menu(); await wait(300); await o.shot('p_menu2'); step('continue label', await p.textContent('.mi.first'));
  await p.reload(); await o.menu(); await p.click('.mi.first'); await o.game(); await wait(500); step('after reload', await st());
} catch (e) { console.log('FAILED', e.message.slice(0, 400)); await o.shot('p_err'); }
console.log(JSON.stringify(R, null, 1)); await o.done();
