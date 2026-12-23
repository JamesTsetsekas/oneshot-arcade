// Death, echo, summary, flames close-up and the left-over menus.
import { open } from './lib.mjs';
const o = await open(1280, 720, process.argv[2] ?? 'http://localhost:5910/?dev'), { p } = o, ev = (f, a) => p.evaluate(f, a), wait = (n) => p.waitForTimeout(n);
try {
  await o.menu(); await ev(() => window.__ashfall.start('cinder')); await o.game(); await wait(300);
  await ev(() => { window.__ashfall.rt.view.zoomWant = 9; const w = window.__ashfall.rt.session.world; w.player.x = w.player.px = 23; w.player.z = w.player.pz = 27.5; }); await wait(1200); await o.shot('d_hearth');
  await ev(async () => { const s = window.__ashfall.rt.session; s.char.gold = 100; s.char.quests.main = 1; await s.enter('march'); }); await wait(500);
  for (let i = 0; i < 14 && !(await p.$('.death')); i++) { await ev(() => { const s = window.__ashfall.rt.session, w = s.world; const f = w.actors.find((a) => !a.dead && a.def.ai !== 'inert' && !a.elite); w.player.hp = 1; if (Math.hypot(f.x - w.player.x, f.z - w.player.z) > 3) { w.player.x = w.player.px = f.x + 1.2; w.player.z = w.player.pz = f.z + 1.2; } }); await wait(500); }
  await wait(500); await o.shot('d_death'); console.log('gold', await ev(() => window.__ashfall.rt.session.char.gold), 'echo', JSON.stringify(await ev(() => window.__ashfall.rt.session.char.echo)));
  await p.click('.death .btn'); await wait(1200); console.log('respawn', await ev(() => { const s = window.__ashfall.rt.session; return s.world.plan.id + ' hp ' + s.world.player.hp; }));
  await ev(async () => { const s = window.__ashfall.rt.session; await s.enter('march'); const e = s.char.echo; s.world.player.x = s.world.player.px = e.x + 3; s.world.player.z = s.world.player.pz = e.z; s.world.invulnerable = true; }); await wait(900); await o.shot('d_echo');
  await ev(() => { const s = window.__ashfall.rt.session, e = s.char.echo; if (e) { s.world.player.x = e.x; s.world.player.z = e.z; } }); await wait(400); console.log('gold back', await ev(() => window.__ashfall.rt.session.char.gold));
  await ev(() => { const s = window.__ashfall.rt.session; s.char.stats.bySkill = { brandArc: 5200, ironLitany: 2100, cinderRing: 1800, burn: 900 }; s.summary = { boss: 'engine', timeMs: 91000, kills: 40, veteranUnlocked: true, hunt: false, best: false }; s.showSummary(); }); await wait(400); await o.shot('d_summary');
} catch (e) { console.log('FAILED', e.message.slice(0, 400)); await o.shot('d_err'); }
await o.done();
