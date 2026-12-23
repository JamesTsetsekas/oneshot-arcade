import { angleTo, dist, segDist } from '../core/math';
import { KINDS, BASES } from '../content/items';
import { SKILLS, PASSIVES, skillsOf, passivesOf } from '../content/skills';
import { canLearn, compareEquip } from '../progression/character';
import { equipError, slotFor } from '../items/inventory';
import { inArc } from '../sim/abilities';
import type { GameSession } from './game';

/** Scripted Warden used by the automated playthrough tests and the in-browser benchmark. It only issues player intents and session commands. */
export class Bot {
  private stuck = 0; private lx = 0; private lz = 0; private side = 1; private lootBan = new Set<string>(); log: string[] = []; private zoneT = 0; build: string[];
  constructor(public s: GameSession, build?: string[], public clearing = true) {
    this.build = build ?? (s.char.cls === 'cinder'
      ? ['bastionStep', 'cinderRing', 'temperedFaith', 'brandArc', 'oneHandDiscipline', 'vowChain', 'kindling', 'brandArc', 'ashenStandard', 'cinderRing', 'livingCrucible', 'brandArc', 'cinderRing', 'answeringIron', 'deepDraught']
      : ['ghostline', 'snareBloom', 'longerShadow', 'splinterVolley', 'stillBreath', 'ghostline', 'backstepFlask', 'horizonCall', 'splinterVolley', 'thousandTrails', 'ghostline', 'lightfoot', 'rotTipped', 'stillBreath']);
  }
  private manage() {
    const s = this.s, c = s.char;
    while (c.skillPts > 0) {
      const id = this.build.find((b, i) => !canLearn(c, b) && (c.skills[b] ?? 0) < this.build.slice(0, i + 1).filter((q) => q === b).length + (SKILLS[b]?.kind === 'core' ? 1 : 0)) ?? [...skillsOf(c.cls), ...passivesOf(c.cls)].map((q) => q.id).find((q) => !canLearn(c, q) && !PASSIVES[q]?.capstone);
      if (!id) break; s.learn(id);
    }
    while (c.attrPts > 0) s.attr(c.attrPts % 3 === 0 ? 'vigor' : c.cls === 'cinder' ? 'might' : 'finesse');
    for (const p of [...c.inventory.items]) {
      const it = p.item; if (!it.identified && c.gold > 120) s.identify(it);
      if (equipError(it, c.cls, c.level)) continue;
      const k = KINDS[BASES[it.base]!.kind]; if (k.twoHand && c.cls === 'cinder') continue;
      const slot = slotFor(it, c.equipment), d = compareEquip(c, it, slot);
      if (d.dps + d.hp / 150 + d.armor / 200 > 0.02) s.equip(it.uid, slot);
    }
    if (c.inventory.items.length > 12) { for (const p of [...c.inventory.items]) s.salvage(p.item.uid, true); }
  }
  /** Fill the world's intent for one simulation tick. */
  think() {
    const s = this.s, w = s.world, p = w.player, it = w.intent, c = s.char;
    it.primary = 'none'; it.skill = -1; it.hover = 0; it.stand = false; it.evade = false; it.interact = null; it.potion = -1;
    if (p.dead) return;
    if (w.tick % 60 === 0) this.manage();
    this.zoneT += 1 / 30;
    if (p.hp < w.d.maxHp * 0.5 && w.potionCd <= 0 && w.hot.t <= 0 && c.belt[0]!.count > 0) it.potion = 0;
    else if (w.focus < 15 && w.potionCd <= 0 && c.belt[1]!.count > 1) it.potion = 1;
    // leave marked ground
    if (w.evadeN >= 1 && !w.dash) for (const t of w.telegraphs) {
      if (t.friendly || t.dur - t.t > 0.42 || t.dur - t.t < 0) continue;
      const me = { x: p.x, z: p.z, radius: 0.4 };
      const inside = t.shape === 'circle' ? dist(t.x, t.z, p.x, p.z) < t.r + 0.4 && t.r < 9 : t.shape === 'arc' ? inArc(t.x, t.z, t.a, t.r, t.angle, me) : t.shape === 'quad' ? inArc(t.x, t.z, t.a, t.r, 95, me) : segDist(p.x, p.z, t.x, t.z, t.x + Math.sin(t.a) * t.len, t.z + Math.cos(t.a) * t.len)[0] < t.width / 2 + 0.5;
      if (!inside) continue;
      if (this.skill < 1) { if (!this.ignored.has(t.id)) this.ignored.set(t.id, w.rng.next() > this.skill); if (this.ignored.get(t.id)) continue; }
      let a = angleTo(t.x, t.z, p.x, p.z); if (t.shape === 'line' || t.shape === 'quad') a = t.a + (Math.PI / 2) * this.side; 
      if (!w.nav.walkable(p.x + Math.sin(a) * 3, p.z + Math.cos(a) * 3)) { a += Math.PI / 2; this.side *= -1; }
      it.evade = true; it.cx = p.x + Math.sin(a) * 5; it.cz = p.z + Math.cos(a) * 5; return;
    }
    const foes = w.actors.filter((a) => !a.dead && !a.untargetable && a.spawnT <= 0 && a.def!.id !== 'dummy' && (a.alert || a.def!.role === 'object') && dist(a.x, a.z, p.x, p.z) < 15 && w.nav.sight(p.x, p.z, a.x, a.z));
    const boss = w.bossActive;
    for (const q of w.pools) { // walk out of lingering ground
      const quad = q.look.startsWith('quad:'); if (q.friendly || p.action || !(quad ? inArc(q.x, q.z, Number(q.look.slice(5)), q.r, 96, { x: p.x, z: p.z, radius: 0.3 }) : dist(q.x, q.z, p.x, p.z) < q.r + 0.3)) continue;
      let a = quad ? Number(q.look.slice(5)) + (Math.PI / 2) * this.side : angleTo(q.x, q.z, p.x, p.z); if (!w.nav.walkable(p.x + Math.sin(a) * 2, p.z + Math.cos(a) * 2)) { this.side *= -1; a += 2; }
      it.primary = 'press'; it.cx = p.x + Math.sin(a) * 4; it.cz = p.z + Math.cos(a) * 4; return;
    }
    if (boss && boss.boss!.beam > 0 && boss.boss!.beam < 9) { // walk with the beam
      const b = boss.boss!, me = angleTo(boss.x, boss.z, p.x, p.z); let near = 9; for (let i = 0; i < b.beams; i++) { let d = (me - b.beamA - (i / b.beams) * 6.28318) * b.beamDir; d = ((d % 6.28318) + 6.28318) % 6.28318; near = Math.min(near, d); }
      if (near < 0.7) { const a = me + b.beamDir * 0.5, r = 4.2; it.primary = 'press'; it.cx = boss.x + Math.sin(a) * r; it.cz = boss.z + Math.cos(a) * r; return; }
    }
    if (foes.length && this.skill < 1) { this.hesitate--; if (this.hesitate < -20) this.hesitate = w.rng.chance(1 - this.skill) ? w.rng.int(5, 22) : 0; if (this.hesitate > 0) return; }
    if (foes.length) {
      const score = (a: (typeof foes)[number]) => dist(a.x, a.z, p.x, p.z) - (a.def!.id === 'ward' ? 4 : 0) - (a.def!.id === 'conduit' ? 6 : 0) - (a.def!.ai === 'support' ? 3 : 0) + (a.boss ? 2 : 0);
      const t = foes.sort((a, b) => score(a) - score(b))[0]!, far = dist(t.x, t.z, p.x, p.z) - t.radius * t.scale;
      it.cx = t.x; it.cz = t.z; it.hover = t.id;
      if (!p.action && !w.dash) {
        const near = foes.filter((f) => dist(f.x, f.z, p.x, p.z) < 4.5).length;
        for (let i = 4; i >= 0; i--) {
          const id = c.hotbar[i]; if (!id) continue; const d = SKILLS[id]!; if (w.castBlock(d)) continue;
          const ok = d.kind === 'core' ? far < d.range * 0.9 && w.focus > d.cost + 5 : id === 'cinderRing' ? near >= 2 || (t.boss && far < 3) || (!!t.elite && far < 3) : id === 'bastionStep' ? far > 3 || p.hp < w.d.maxHp * 0.6 : id === 'vowChain' ? far > 4 && far < 9 : id === 'ashenStandard' ? near >= 3 || (t.boss && far < 4) : id === 'furnaceHeart' ? w.heat > 60 && !w.hasBuff('furnace') : id === 'ghostline' ? t.marks >= 2 || near > 2 : id === 'snareBloom' ? far < 8 : id === 'backstepFlask' ? far < 2.4 : id === 'mothcloak' ? p.hp < w.d.maxHp * 0.4 : id === 'horizonCall' ? foes.length > 3 || !!t.boss || !!t.elite : true;
          if (ok) { it.skill = i; return; }
        }
      }
      // rangers keep their distance
      if (c.cls === 'veil' && far < 3.6 && !p.action && w.tick % 24 < 14) { let a = angleTo(t.x, t.z, p.x, p.z) + 0.5 * this.side; if (!w.nav.clearLine(p.x, p.z, p.x + Math.sin(a) * 3, p.z + Math.cos(a) * 3)) { this.side *= -1; a += 1.2 * this.side; } it.hover = 0; it.cx = p.x + Math.sin(a) * 4; it.cz = p.z + Math.cos(a) * 4; it.primary = 'press'; w.order = { t: 'none' }; return; }
      it.primary = w.order.t === 'attack' && w.order.id === t.id ? 'hold' : 'press'; this.stuck = 0; return;
    }
    if (p.hp < w.d.maxHp * 0.7 && !w.plan.safe && w.combatT <= 0 && this.zoneT < 400 && !boss) return; // catch breath
    // loot, containers, then the objective
    const loot = w.pickups.find((k) => k.kind === 'item' && k.t > 0.5 && !this.lootBan.has(`p:${k.id}`) && dist(k.x, k.z, p.x, p.z) < 12);
    if (loot) { it.interact = `p:${loot.id}`; if (w.order.t === 'interact') it.interact = null; if (this.track()) this.lootBan.add(`p:${loot.id}`); return; }
    const ob = w.objects.find((o) => o.state === 'idle' && !this.lootBan.has(o.id) && (['chest', 'shrine', 'lever', 'camp', 'cage'].includes(o.plan.type) || (o.plan.type === 'waypoint' && !c.waypoints.includes(o.plan.wp!))) && dist(o.x, o.z, p.x, p.z) < (o.plan.type === 'waypoint' || o.plan.type === 'cage' ? 16 : 9) && w.nav.nearest(o.x, o.z, w.nav.compNear(p.x, p.z), 2.2));
    if (ob) { if (w.order.t !== 'interact') it.interact = ob.id; if (this.track()) this.lootBan.add(ob.id); return; }
    const g = this.goal(); if (!g) return;
    if (dist(g.x, g.z, p.x, p.z) < 3.4 && g.key) { if (w.order.t !== 'interact') it.interact = g.key; this.track(); return; }
    it.cx = g.x; it.cz = g.z; it.primary = w.order.t === 'move' ? 'hold' : 'press';
    if (this.track()) { it.cx = p.x + w.rng.range(-5, 5); it.cz = p.z + w.rng.range(-5, 5); w.order = { t: 'none' }; it.primary = 'press'; }
  }
  private track() { const p = this.s.world.player; if (dist(p.x, p.z, this.lx, this.lz) < 0.04) this.stuck++; else this.stuck = 0; this.lx = p.x; this.lz = p.z; if (this.stuck > 60) { this.stuck = 0; return true; } return false; }
  private seen = new Set<string>();
  /** 1 = perfect play; lower values miss dodges and hesitate, to approximate a person. */
  skill = 1; private ignored = new Map<number, boolean>(); private hesitate = 0;
  private goal(): { x: number; z: number; key?: string } | null {
    const s = this.s, w = s.world, p = w.player;
    if (this.clearing && !w.plan.safe) { // sweep reachable packs before moving on
      const c = w.nav.compNear(p.x, p.z), pk = w.plan.packs.filter((k) => k.tag !== 'boss' && !this.seen.has(w.plan.id + k.id) && w.actors.some((a) => a.pack === k.id && !a.dead) && w.nav.nearest(k.x, k.z, c, 2)).sort((a, b) => dist(a.x, a.z, p.x, p.z) - dist(b.x, b.z, p.x, p.z))[0];
      if (pk) { if (dist(pk.x, pk.z, p.x, p.z) < 2) this.seen.add(w.plan.id + pk.id); return pk; }
    }
    const o = s.objective() as { x: number; z: number; id?: string; plan?: unknown } | null;
    return o ? { x: o.x, z: o.z, ...(o.plan && o.id ? { key: o.id } : {}) } : null;
  }
  onZone() { this.zoneT = 0; }
}
