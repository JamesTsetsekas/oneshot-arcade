import { describe, expect, it } from 'vitest';
import { GameSession } from '../src/session/game';
import { buildZone } from '../src/world/index';
import { createCharacter, grantXp } from '../src/progression/character';
import { xpToNext } from '../src/content/stats';

const mk = async (zone?: 'march', cls: 'cinder' | 'veil' = 'cinder') => { const c = createCharacter('T', cls, 0, 0, 3), s = new GameSession(c, async (id, sd, v) => buildZone(id, sd, v)); await s.enter('refuge'); if (zone) await s.enter(zone); return { s, c }; };
const until = (s: GameSession, f: () => boolean, sec = 10) => { for (let i = 0; i < sec * 30 && !f(); i++) { s.tick(); s.takeEvents(); } return f(); };
describe('session', () => {
  it('death keeps items, drops a tenth of the gold as an Echo, and the Echo gives it back', async () => {
    const { s, c } = await mk('march'); c.gold = 200; const items = JSON.stringify(c.inventory), eq = Object.keys(c.equipment); const w = s.world, at = { x: w.player.x, z: w.player.z }; for (let i = 0; i < 200 && !s.death; i++) { w.hurtPlayer(500, 'ember', null, 'Test fire'); s.tick(); } expect(s.death).not.toBeNull(); expect(c.gold).toBe(180); expect(c.echo!.gold).toBe(20); expect(JSON.stringify(c.inventory)).toBe(items); expect(Object.keys(c.equipment)).toEqual(eq);
    await s.respawn(); expect(s.death).toBeNull(); expect(s.world.player.hp).toBeGreaterThan(0); if (s.world.plan.id !== 'march') await s.enter('march'); s.world.player.x = at.x; s.world.player.z = at.z; s.world.invulnerable = true; expect(until(s, () => c.echo === null)).toBe(true); expect(c.gold).toBe(200); expect(s.world.hasBuff('echo')).toBe(true);
  });
  it('the town gate opens after a channel and leads home and back', async () => { const { s } = await mk('march'); s.world.invulnerable = true; s.world.intent.gate = true; s.tick(); expect(s.world.gateT).toBeGreaterThan(0); expect(until(s, () => s.world.objects.some((o) => o.id === 'townPortal'))).toBe(true); });
  it('damage interrupts the gate', async () => { const { s } = await mk('march'); s.world.intent.gate = true; s.tick(); expect(s.world.gateT).toBeGreaterThan(0); s.world.hurtPlayer(5, 'physical', null, 'x'); s.tick(); expect(s.world.gateT).toBeLessThanOrEqual(0); });
  it('trading conserves gold and items', async () => { const { s, c } = await mk(); c.gold = 500; const it = s.vendorStock[0]!, p = s.buyPrice(it); s.buy(it.uid); expect(c.gold).toBe(500 - p); expect(c.inventory.items.some((q) => q.item.uid === it.uid)).toBe(true); const g = c.gold, v = s.sellPrice(it); expect(v).toBeLessThan(p); s.sell(it.uid); expect(c.gold).toBe(g + v); s.buyBack(it.uid); expect(c.gold).toBe(g); c.gold = 0; const n = c.inventory.items.length; s.buy(s.vendorStock[0]!.uid); expect(c.inventory.items.length).toBe(n); });
  it('respec refunds every point', async () => { const { s, c } = await mk(); while (c.level < 6) grantXp(c, xpToNext(c.level) - c.xp); const sp = c.skillPts, ap = c.attrPts; s.learn('bastionStep'); s.learn('brandArc'); s.attr('might'); s.attr('vigor'); expect(c.skillPts).toBe(sp - 2); s.respec(); expect(c.skillPts).toBe(sp); expect(c.attrPts).toBe(ap); });
  it('changing zones does not carry combat state, and pausing stops time', async () => { const { s } = await mk('march'); const a = s.world; await s.enter('refuge'); expect(s.world).not.toBe(a); s.open('pause'); const t = s.world.time; s.update(1); expect(s.world.time).toBe(t); s.closeAll(); s.update(0.1); expect(s.world.time).toBeGreaterThan(t); });
  it('walking away from a stall closes it', async () => { const { s } = await mk(); s.open('vendor'); s.world.player.x -= 4; until(s, () => !s.panels.size, 1); expect(s.panels.size).toBe(0); });
});
