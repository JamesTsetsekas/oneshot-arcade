import { driver, open, ready, recorder, until } from './lib.mjs';

/**
 * A whole Skirmish against Easy, played with mouse and keyboard as Helix: both resources, a supply
 * block, research, an expansion, 40+ units, the enemy Heartgrove, results, rematch, then the replay.
 * The match runs at 1x while input is being given and faster in between.
 */
const PYLONS = [[18.5, 130.5], [21, 141.5], [25, 142], [27.5, 121], [33.5, 124.5], [38, 143.5], [40, 140.5], [39.5, 135.5], [24, 122], [13.5, 145], [19, 149.5], [15, 148.5], [29, 116.5], [36, 119], [41, 131]];
const BAYS = [[31, 133], [28, 127.5], [34, 138.5], [36.5, 130]];
const HOME = [24.5, 135.5];
const NATURAL = [23.5, 90.5];
/** Where the enemy can be, nearest guess first: start, natural, side and centre bases. */
const SITES = [[135.5, 24.5], [136.5, 69.5], [129, 139], [31, 21], [80.5, 80.5]];

export async function skirmish(browser, base, out, watch) {
  const { list, check } = recorder('skirmish');
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const p = await open(ctx, `${base}?check&debug`, 7);
  const d = driver(p);
  await ready(p);
  // Fixed quality, so other load on the machine cannot change what is captured.
  await p.evaluate(() => window.shardfront.changeSettings({ preset: 'high', autoQuality: false }));
  const stopWatching = await watch?.(p);
  await p.getByRole('button', { name: /^(Skirmish|Play|Fight)/ }).click();
  await p.locator('.rules').getByRole('button', { name: 'Chorus', exact: true }).click();
  await p.locator('.rules').getByRole('button', { name: 'Easy', exact: true }).click();
  // The seed is drawn at this moment. Pin it: this one starts the player in the southwest.
  await p.evaluate(() => { window.freeRandom = Math.random; Math.random = () => 0.25; });
  await p.getByRole('button', { name: 'Start match' }).click();
  await until(async () => (await d.hud()).workers >= 6);
  // Effects draw from the same source: left pinned, every spark and puff would land on one spot.
  await p.evaluate(() => { Math.random = window.freeRandom; });
  check('match starts from the setup screen', (await d.ui()).screen === 'game');

  const seen = { blocked: false, block0: 0, resolved: false, army: 0, research: false, flux: false, ore: false, expansion: false, shotFight: false, stats: { calls: 0, tris: 0 } };
  let pylons = 0;
  let bays = 0;
  let marched = 0;
  let foundry = false;
  let tap = 0;
  let nat = 0;
  let tries = 0;
  let site = 0;
  let assault = 0;
  let fluxAt = 0;
  let flux0 = 0;
  const wait = async (ms) => { await d.speed(16); await d.sleep(ms); await d.speed(1); await d.sleep(60); };
  const worker = async () => {
    await d.look(...HOME);
    for (let i = 0; i < 4; i++) {
      const w = (await d.find({ worker: 1 })).filter((v) => v.on && (v.order === 7 || v.order === 8) && v.y > 80 && v.y < 760 && Math.hypot(v.wx - HOME[0], v.wz - HOME[1]) > 4.6);
      if (!w.length) { await wait(120); continue; }
      await d.click(w[(i * 3) % w.length]);
      const s = (await d.hud()).sel;
      if (s.length === 1 && s[0] === 'fabricator') return true;
    }
    return false;
  };
  const build = async (key, id, x, z) => {
    if (!(await worker())) return false;
    const n = (await d.find({ id })).length;
    await d.key('b');
    await d.key(key);
    await d.clickAt(x, z);
    await d.key('Shift+Escape').catch(() => {});
    if ((await d.ui()).pause) await d.key('Escape');
    await wait(420);
    return (await d.find({ id })).length > n;
  };
  // Put the first six workers on ore and send new ones there.
  await d.look(...HOME);
  await d.sleep(500);
  await d.box(await d.find({ worker: 1 }), 40);
  const seam = (await d.find({ id: 'ore' })).filter((o) => o.on).sort((a, b) => Math.hypot(a.wx - 24, a.wz - 135) - Math.hypot(b.wx - 24, b.wz - 135));
  await d.click(seam[0], { button: 'right' });
  // Look before assigning, like a player would.
  await until(async () => { await d.clickAt(...HOME); return (await d.hud()).sel[0] === 'corerelay'; }, 5000);
  await d.key('Control+5');
  await d.click(seam[1], { button: 'right' });

  // The scout opens the natural expansion, so that ground can be built on later.
  const scout = (await d.find({ id: 'kestrel' }))[0];
  if (scout) { await d.click(scout); await d.map(NATURAL[0] + 4, NATURAL[1] + 5, { button: 'right' }); }

  const t0 = Date.now();
  let over = false;
  let pass = 0;
  const cap = Number(process.env.CAP ?? 170) * 1000;
  while (Date.now() - t0 < cap) {
    pass++;
    const ui = await d.ui();
    if (ui.banner || ui.screen === 'post') { over = true; break; }
    const h = await d.hud();
    seen.army = Math.max(seen.army, h.army);
    if (process.env.TRACE) console.log(((Date.now() - t0) / 1000).toFixed(0), JSON.stringify({ ...h, card: h.card.length, sel: h.sel.slice(0, 2), pylons, bays, tap, nat, foundry, marched }));
    if (h.used >= h.cap && !seen.blocked) { seen.blocked = true; seen.block0 = h.cap; }
    if (seen.blocked && h.cap > seen.block0) seen.resolved = true;
    const relays = await d.find({ id: 'corerelay' });
    // workers
    if (h.workers < 22 && h.ore >= 50 && h.used < h.cap) { await d.key('5'); await d.key('q'); if (h.workers > 10 && h.ore > 200) await d.key('q'); }
    // Technology comes before more rifles.
    if (bays && !foundry && tap === 2 && h.ore >= 150 && h.flux >= 60) { foundry = await build('a', 'signalfoundry', 18, 124); continue; }
    if (foundry && !seen.research && h.flux >= 75 && h.ore >= 100) {
      await d.look(...HOME);
      const f = (await d.find({ id: 'signalfoundry' })).find((v) => v.done);
      if (f) { await d.click(f); await d.key('q'); seen.research = (await until(async () => (await d.hud()).queue > 0, 1500)); continue; }
    }
    // Army
    if (bays && h.ore >= 80 && h.used < h.cap - 1 && h.queue < 90) { await d.key('6'); const n = Math.min(8, Math.floor(h.ore / 80)); if (seen.research && h.flux >= 35) { for (let i = 0; i < Math.min(3, Math.floor(h.flux / 35)); i++) await d.key('e'); if (pass % 5 === 0) await d.key('a'); } for (let i = 0; i < n; i++) await d.key('w'); }
    // Supply: the first block is allowed to happen, afterwards stay ahead.
    const ahead = seen.blocked ? 6 + bays * 4 : 0;
    if (h.cap - h.used <= ahead && h.ore >= 80 && h.cap < 120) {
      const have = await d.find({ id: 'gridpylon' });
      const open = PYLONS.filter(([x, z]) => !have.some((v) => Math.hypot(v.wx - x, v.wz - z) < 2));
      if (open.length) { await build('w', 'gridpylon', ...open[pylons++ % open.length]); continue; }
    }
    if (pylons > 0 && bays < 1 && h.ore >= 150) { if (await build('e', 'assemblybay', ...BAYS[0])) { bays = 1; await until(async () => { await d.clickAt(...BAYS[0]); return (await d.hud()).sel[0] === 'assemblybay'; }, 3000); await d.key('Control+6'); await d.key('r'); await d.clickAt(36, 124); } continue; }
    if (bays && tap < 1 && h.ore >= 60) { if (await build('r', 'fluxtap', 11.5, 127.5)) tap = 1; continue; }
    if (tap === 1 && !(await d.find({ id: 'fluxtap' })).some((v) => v.done)) { await wait(150); }
    if (tap === 1 && (await d.find({ id: 'fluxtap' })).some((v) => v.done)) {
      for (let i = 0; i < 3; i++) if (await worker()) { const v = (await d.find({ id: 'fluxtap' }))[0]; await d.click(v, { button: 'right' }); await wait(60); }
      tap = 2;
      fluxAt = pass;
      flux0 = (await d.hud()).flux;
      continue;
    }
    // Builders are often borrowed from the tap; staff it again when the flow stops.
    if (tap === 2 && !seen.research && pass - fluxAt > 5) { if (h.flux - flux0 < 12) tap = 1; fluxAt = pass; flux0 = h.flux; if (tap === 1) continue; }
    if (bays && nat < 3 && h.workers >= 14) {
      if (h.ore < 400) { await wait(250); continue; }
      nat++;
      if (await worker()) {
        await d.look(...NATURAL);
        await d.key('b');
        await d.key('q');
        await d.clickAt(...NATURAL);
        if ((await d.ui()).pause) await d.key('Escape');
        await wait(700);
        if ((await d.find({ id: 'corerelay' })).length > 1 || (await d.hud()).ore < h.ore - 300) nat = 9;
      }
      continue;
    }
    if (nat && bays < 4 && h.ore >= 170 && tries < 7) { const at = BAYS[1 + (tries++ % 3)]; if (await build('e', 'assemblybay', ...at)) { bays++; await d.clickAt(...at); await d.key('Shift+6'); await d.key('6'); await d.key('r'); await d.clickAt(36, 124); } continue; }
    // Idle workers go back to mining.
    if (h.idle > 2 && pass % 4 === 0) { await d.look(...HOME); await d.key('.'); const o = (await d.find({ id: 'ore' })).filter((v) => v.on && v.y < 760); if ((await d.hud()).sel[0] === 'fabricator') { await d.look(...HOME); const q = (await d.find({ id: 'ore' })).filter((v) => v.on && v.y < 760); await d.click((q.length ? q : o)[0], { button: 'right' }); } }
    if (relays.length > 1 && relays.every((r) => r.done) && !seen.expansion) { seen.expansion = true; await d.look(...NATURAL); await d.shot(`${out}/skirmish-expansion.jpg`); }
    // March with the first upgrade in hand, or without it if the flux came late.
    if (marched || (h.army >= 40 && (h.techs > 0 || Date.now() - t0 > cap * 0.62))) {
      if (!marched) { await d.key(','); await d.key('Control+1'); await d.look(38, 120); await d.shot(`${out}/skirmish-army.jpg`); }
      await d.key(',');
      await d.key('a');
      // Known enemy structures first; once a place is cleared, look at the next base site.
      const army = (await d.find({ army: 1 }));
      const known = await p.evaluate(() => { const g = window.shardfront; const l = []; for (const v of g.world.views.values()) if (v.def?.kind === 'structure' && v.owner === 1 - g.world.me) l.push({ x: v.x, z: v.z, hq: v.def.dropoff }); return l; });
      const c = { x: army.reduce((t, v) => t + v.wx, 0) / (army.length || 1), z: army.reduce((t, v) => t + v.wz, 0) / (army.length || 1) };
      const near = (l) => l.sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z))[0];
      if (army.some((v) => Math.hypot(v.wx - SITES[site][0], v.wz - SITES[site][1]) < 7) && !known.length) site = (site + 1) % SITES.length;
      const goal = near(known.filter((k) => k.hq)) ?? near(known) ?? { x: SITES[site][0], z: SITES[site][1] };
      await d.map(goal.x, goal.z);
      marched++;
      const foes = (await d.find({ army: 1, foe: 1 }));
      const grove = known.find((k) => k.hq && k.z < 45);
      if (grove && assault < 3 && army.filter((v) => Math.hypot(v.wx - grove.x, v.wz - grove.z) < 17).length > 10) { await d.look(grove.x - 4, grove.z + 6); for (let i = 0; i < 4; i++) await p.mouse.wheel(0, -120); await d.sleep(450); await d.shot(`${out}/skirmish-assault${assault++ || ''}.png`); for (let i = 0; i < 4; i++) await p.mouse.wheel(0, 120); }
      const f = foes.find((a) => army.some((b) => Math.hypot(a.wx - b.wx, a.wz - b.wz) < 9));
      if (f) {
        await d.look(f.wx, f.wz);
        const near = (await d.find({ army: 1 })).filter((v) => v.on).length;
        if (near > 12 && !seen.shotFight) { seen.shotFight = true; for (let i = 0; i < 4; i++) await p.mouse.wheel(0, -120); await d.sleep(450); await d.shot(`${out}/skirmish-battle.jpg`); for (let i = 0; i < 4; i++) await p.mouse.wheel(0, 120); }
      }
      const s = await p.evaluate(() => window.shardfront.renderer.stats);
      seen.stats.calls = Math.max(seen.stats.calls, s.calls);
      seen.stats.tris = Math.max(seen.stats.tris, s.tris);
    }
    await wait(marched ? 500 : 380);
  }
  const h = await d.hud();
  if (!over) await d.shot(`${out}/fail-skirmish.jpg`);
  check('enemy headquarters destroyed', over, `banner ${(await d.ui()).banner || 'none'} at ${(h.tick / 1200).toFixed(1)} min of match time, ${Math.round((Date.now() - t0) / 1000)} s of real time`);
  check('supply block reached and resolved', seen.blocked && seen.resolved, `blocked at ${seen.block0}`);
  check('research queued', seen.research);
  check('expansion finished', seen.expansion);
  check('commanded at least 40 combat units', seen.army >= 40, `peak ${seen.army}`);
  if (over) {
    await d.shot(`${out}/skirmish-victory.jpg`);
    check('results screen opens', await until(async () => (await d.ui()).screen === 'post', 8000));
    await d.sleep(500);
    await d.shot(`${out}/results.jpg`);
    if (watch) { await d.sleep(1500); await stopWatching(); }
    const s = await p.evaluate(() => { const q = window.shardfront.post.get().summary; return { me: q.players[q.human].stats, techs: q.players[q.human].timeline.filter((e) => e.k === 'tech').length, won: q.winner === q.human }; });
    check('match won with both resources collected', s.won && s.me.oreMined > 1000 && s.me.fluxMined > 100, `${s.me.oreMined} ore, ${s.me.fluxMined} flux`);
    check('research completed', s.techs > 0, `${s.techs}`);
    await p.getByRole('button', { name: 'Rematch' }).click();
    check('rematch starts a fresh match', await until(async () => { const u = await d.ui(); const q = await d.hud(); return u.screen === 'game' && q.workers === 6 && q.tick < 400; }, 6000));
    // Everything below survives a reload, so it also proves persistence.
    p.on('dialog', (x) => void x.accept());
    await p.reload();
    await ready(p);
    await p.getByRole('button', { name: /^Replays/ }).click();
    await d.sleep(400);
    await d.shot(`${out}/history.jpg`);
    await p.getByRole('button', { name: /Watch/ }).first().click();
    await until(async () => (await d.ui()).mode === 'replay' && (await d.hud()).tick > 0);
    const total = await p.evaluate(() => window.shardfront.replay.get().ticks);
    await p.evaluate((t) => window.shardfront.replayControl({ seek: Math.round(t * 0.93) }), total);
    await until(async () => (await d.hud()).tick >= total * 0.93, 60000);
    await d.look(128, 32);
    await d.shot(`${out}/replay.jpg`);
    await p.evaluate((t) => window.shardfront.replayControl({ seek: t }), total);
    const verdict = await until(() => p.evaluate(() => window.shardfront.replay.get()?.verdict), 60000);
    check('stored replay reproduces every state hash after a reload', verdict === 'match', `${await p.evaluate(() => window.shardfront.replay.get()?.checks)} checkpoints, ${total} ticks`);
  }
  check('draw calls stay under 400 in battle', seen.stats.calls > 0 && seen.stats.calls <= 400, `peak ${seen.stats.calls} calls, ${(seen.stats.tris / 1e6).toFixed(2)}M triangles at 1080p High`);
  check('no console errors', p.errors.length === 0, p.errors.slice(0, 3).join(' | '));
  await ctx.close();
  return list;
}
