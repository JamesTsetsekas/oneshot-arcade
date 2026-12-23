// Candidate captures from the production build. The scripted Warden plays; nothing in the frame is staged or edited.
// usage: node capture.mjs <name> <cls> <zone> <level> <quest> <shots> <everyMs> [bossStart]
import { open } from './lib.mjs';
const [name, cls, zone, level, quest, shots, every, boss] = process.argv.slice(2);
const o = await open(1920, 1080, 'http://localhost:5912/games/ashfall/v1/?dev'), { p } = o, ev = (f, a) => p.evaluate(f, a);
try {
  await o.menu(); if (name === 'menu') { await p.waitForTimeout(3000); await o.shot('z_menu0'); await o.done(); process.exit(0); }
  await ev((c) => window.__ashfall.start(c, 21), cls); await o.game();
  await ev(async ([zone, level, quest, cls, boss]) => {
    const A = window.__ashfall, s = A.rt.session, c = s.char; c.name = cls === 'cinder' ? 'Isolde' : 'Corvin'; c.level = level; c.skillPts = level - 1; c.attrPts = Math.floor(level / 2) * 3; c.quests.main = quest; c.flags.hunter = true; for (const h of ['move', 'fight', 'evade', 'potion', 'loot', 'skill', 'gate']) c.flags[`hint:${h}`] = true; if (quest > 3) c.flags.artificer = c.flags.forge = true;
    c.gold = 900; for (let i = 0; i < 40; i++) { for (const it of [...s.vendorStock]) { if (s.buyPrice(it) < c.gold / 3) { s.buy(it.uid); s.equip(it.uid); } } break; }
    await s.enter(zone); s.hint = null; s.hintT = 0;
    if (boss) { await new Promise((q) => setTimeout(q, 700)); const w = s.world, b = w.actors.find((a) => a.boss); for (const g of w.objects.filter((q) => q.plan.type === 'gate')) w.openGate(g.plan.gate); const path = w.nav.path(w.player.x, w.player.z, b.x, b.z) ?? []; let q = { x: b.x, z: b.z + 7 }; for (const k of [...path].reverse()) { q = k; if (Math.hypot(k.x - b.x, k.z - b.z) > 7) break; } w.player.x = w.player.px = q.x; w.player.z = w.player.pz = q.z; }
    A.bot(true, 1);
  }, [zone, +level, +quest, cls, !!boss]);
  await p.waitForTimeout(4500); for (let i = 0; i < +shots; i++) { await p.waitForTimeout(+every); await o.shot(`z_${name}${i}`); }
} catch (e) { console.log('FAILED', e.message.slice(0, 300)); }
await o.done();
