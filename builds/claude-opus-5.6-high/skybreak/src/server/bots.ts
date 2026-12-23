import { angleDelta, clamp, dist2, hash32, lookDir, Rng, type Vec3 } from '../shared/math';
import { I_BEACON, I_CELL, I_FLASK, I_GRAPPLE, I_MED, I_MIST, I_ORB, I_TRAUMA, ITEMS, type Stack } from '../shared/content/items';
import { AMMO_CAPS, W_GALE, weaponStats, WEAPONS } from '../shared/content/weapons';
import { MOVE } from '../shared/content/movement';
import type { Difficulty } from '../shared/protocol';
import { pivotHeight } from '../shared/sim/aim';
import { B, MODE, type Cmd } from '../shared/sim/state';
import { PLACES, type Pad } from '../shared/world/terrain';
import type { NavPoint } from '../shared/world/nav';
import type { Actor, Box, Match, WorldLoot } from './match';

export const BOT_NAMES = [
  'Marrow', 'Tully', 'Sable Finch', 'Oxbow', 'Pim', 'Quill', 'Hestia', 'Brack', 'Juniper', 'Corvo', 'Dray', 'Lark', 'Moss', 'Nettle', 'Osprey', 'Pike', 'Rook', 'Sorrel', 'Thane', 'Umber', 'Vesper', 'Wick', 'Yarrow', 'Zinc',
  'Cinder', 'Bramble', 'Fathom', 'Galley', 'Hollis', 'Ibis', 'Kestrel', 'Lantern',
];

export type BotState = 'ChooseDrop' | 'Freefall' | 'Loot' | 'Rotate' | 'SeekAdvantage' | 'Engage' | 'DisengageHeal' | 'LootKill' | 'FinalField' | 'Investigate';

interface Contact { id: number; x: number; y: number; z: number; vx: number; vz: number; seenAt: number; since: number; visible: boolean }

/**
 * Bot decision making. Everything here works from legal knowledge: what it can see (vision cone + line of sight),
 * what it can hear, damage direction, public map pings and the storm. It outputs the same Cmd a human client sends.
 */
export class BotBrain {
  state: BotState = 'ChooseDrop';
  readonly rng: Rng;
  // Personality. Difficulty changes these, never health, damage or vision.
  readonly reaction: number; readonly aimErr: number; readonly aggression: number; readonly greed: number; readonly turn: number;
  drop: Pad | null = null; private land: Vec3 | null = null; private jumpAt = 0;
  readonly contacts = new Map<number, Contact>();
  private target: Contact | null = null;
  private seq = 0; private slot = 0; private yaw = 0; private pitch = 0;
  private path: NavPoint[] = []; private route: NavPoint[] = []; private goal: Vec3 | null = null; private repath = 0;
  private stuckT = 0; private sx = 0; private sz = 0; private dodge = 0; private dodgeDir = 1; private jump = 0;
  private strafe = 1; private strafeT = 0; private crouchT = 0; private burst = 0; private burstRest = 0;
  private noiseX = 0; private noiseY = 0; private onTarget = 0;
  private lootTarget: { kind: 'loot' | 'box'; id: number; x: number; y: number; z: number } | null = null;
  private ignore = new Map<number, number>();
  private exploreGoal: Vec3 | null = null; private visited = new Set<string>();
  private cover: Vec3 | null = null; private coverT = 0; private lookYaw = 0; private lookT = 0;
  private alert: { x: number; z: number; t: number } | null = null;
  private healing = false; private healCd = 0; private utilCd = 0; private heardIdx = 0; private actCd = 0; private lastFire = 0; private wantReload = false;
  private readonly phaseOff: number;

  constructor(private readonly m: Match, private readonly me: Actor, difficulty: Difficulty, seed: number) {
    this.rng = new Rng(seed);
    const r = this.rng;
    const skill = clamp({ relaxed: 0.2, standard: 0.45, fierce: 0.75 }[difficulty] + r.range(-0.2, 0.22), 0, 1);
    this.reaction = 0.62 - skill * 0.36 + r.range(0, 0.12);
    this.aimErr = 0.084 - skill * 0.05;
    this.turn = 4.2 + skill * 4;
    this.aggression = r.range(0.2, 0.95); this.greed = r.range(0.5, 1.4);
    this.yaw = me.sim.yaw; this.phaseOff = me.id;
    this.sx = me.sim.x; this.sz = me.sim.z;
  }

  // ------------------------------------------------------------ insertion

  chooseDrop(): void {
    const k = this.m.skiff!, L = Math.hypot(k.x1 - k.x0, k.z1 - k.z0), dx = (k.x1 - k.x0) / L, dz = (k.z1 - k.z0) / L;
    const chosen = new Map<string, number>();
    for (const a of this.m.actors) if (a.bot?.drop) chosen.set(a.bot.drop.id, (chosen.get(a.bot.drop.id) ?? 0) + 1);
    const opts = PLACES.map((p) => {
      const lat = Math.abs((p.x - k.x0) * dz - (p.z - k.z0) * dx), along = (p.x - k.x0) * dx + (p.z - k.z0) * dz;
      if (lat > 330 || along < 60) return [p, 0.0001] as const;
      const crowd = chosen.get(p.id) ?? 0, cap = p.major ? 3 : 1;
      const w = (p.major ? 3 : 1.1) * (1 + p.tier * 0.6 * (0.4 + this.aggression)) * (1.15 - lat / 420) * (crowd >= cap ? 0.07 : 1 / (1 + crowd * (1 - this.aggression) * 0.6));
      return [p, Math.max(0.0001, w)] as const;
    });
    const p = this.rng.weighted(opts);
    this.drop = p; this.state = 'ChooseDrop';
    // Aim at open ground near one of the location's buildings.
    const socks = this.m.world.layout.sockets.filter((s) => s.ground && dist2(s.x, s.z, p.x, p.z) < Math.max(70, p.r + 20) && this.m.nav.reachable(s.x, s.z));
    const base = socks.length ? this.rng.pick(socks) : p;
    let best = this.m.nav.nearestFree(base.x, base.z, 25);
    for (let i = 0; i < 24; i++) {
      const a = this.rng.range(0, 6.28), r = this.rng.range(5, 15), x = base.x + Math.sin(a) * r, z = base.z + Math.cos(a) * r;
      if (!this.m.nav.reachable(x, z) || this.m.nav.isWater(x, z)) continue;
      if (this.m.world.col.ceiling(x, z, this.m.nav.heightAt(x, z) + 1.5, 1) < 1e8) continue;
      best = this.m.nav.nearestFree(x, z, 2); break;
    }
    this.land = best >= 0 ? this.m.nav.point(best) : { x: p.x, y: p.h, z: p.z };
    const along = (this.land.x - k.x0) * dx + (this.land.z - k.z0) * dz;
    const speed = L / (k.t1 - k.t0);
    this.jumpAt = clamp(k.t0 + (along - this.rng.range(20, 70)) / speed, k.open + this.rng.range(0, 1.2), k.t1 - 0.3);
  }
  wantsJump(): boolean { return this.m.time >= this.jumpAt; }

  // ------------------------------------------------------------ main update

  update(dt: number): Cmd {
    const s = this.me.sim, m = this.m;
    const c: Cmd = { seq: ++this.seq, dt, mx: 0, mz: 0, yaw: this.yaw, pitch: this.pitch, b: 0, slot: this.slot, vt: m.time };
    if (m.phase === 'staging') { this.stagingIdle(c, dt); return this.finish(c); }
    if (s.mode === MODE.FREEFALL || s.mode === MODE.GLIDE) { this.fly(c); return this.finish(c); }
    if (s.mode === MODE.SKIFF || s.mode === MODE.DEAD) return this.finish(c);
    if ((m.tick + this.phaseOff) % 5 === 0) this.perceive();
    if ((m.tick + this.phaseOff) % 6 === 0) this.decide();
    this.healCd -= dt; this.utilCd -= dt; this.actCd -= dt;
    this.act(c, dt);
    return this.finish(c);
  }
  private finish(c: Cmd): Cmd { c.yaw = this.yaw; c.pitch = this.pitch; c.slot = this.slot; return c; }

  private stagingIdle(c: Cmd, dt: number): void {
    this.lookT -= dt;
    if (this.lookT <= 0) {
      this.lookT = this.rng.range(1.2, 4); this.dodge = this.rng.chance(0.55) ? 1 : 0;
      const p = this.m.world.layout.pier, s = this.me.sim;
      const lz = (s.x - p.x) * Math.sin(p.yaw) + (s.z - p.z) * Math.cos(p.yaw), lx = (s.x - p.x) * Math.cos(p.yaw) - (s.z - p.z) * Math.sin(p.yaw);
      const tx = this.rng.range(-12, 12), tz = this.rng.range(-44, 10);
      this.lookYaw = p.yaw + Math.atan2(tx - lx, tz - lz);
      if (this.rng.chance(0.15)) c.b |= B.JUMP;
    }
    this.yaw += clamp(angleDelta(this.yaw, this.lookYaw), -4 * dt, 4 * dt); this.pitch = 0;
    c.mz = this.dodge ? 0.8 : 0;
  }

  private fly(c: Cmd): void {
    const s = this.me.sim, t = this.land!;
    this.state = 'Freefall';
    const d = dist2(s.x, s.z, t.x, t.z), alt = s.y - t.y;
    this.yaw = d > 1.5 ? Math.atan2(t.x - s.x, t.z - s.z) : this.yaw;
    if (s.mode === MODE.FREEFALL) {
      const glideReach = (alt / MOVE.glideSink) * MOVE.glideSpeed * 0.8;
      this.pitch = d < alt * 0.25 ? -1.1 : -0.35;
      c.mz = d > 6 ? 1 : 0;
      if (d > glideReach * 0.62 && s.modeT > 0.8) c.b |= B.SAIL;
    } else {
      const need = d / Math.max(1, alt / MOVE.glideSink);
      this.pitch = need < 5 ? -0.9 : need < 10 ? -0.4 : 0;
      c.mz = d < 3 ? 0 : need < 7 ? -0.5 : 1;
      if (d < 3) { c.mz = -1; }
    }
    this.sx = s.x; this.sz = s.z; this.stuckT = 0;
    if (this.state === 'Freefall') this.lootTarget = null;
  }

  // ------------------------------------------------------------ perception

  private perceive(): void {
    const s = this.me.sim, m = this.m, col = m.world.col;
    if (s.grounded && this.state === 'Freefall') this.state = 'Loot';
    const ex = s.x, ey = s.y + pivotHeight(s), ez = s.z, now = m.time;
    for (const a of m.actors) {
      if (a === this.me || a.dummy) continue;
      const k = this.contacts.get(a.id);
      if (!a.alive) { if (k) { this.contacts.delete(a.id); if (this.target === k) this.target = null; } continue; }
      const q = a.sim;
      if (q.mode === MODE.SKIFF) continue;
      const dx = q.x - ex, dz = q.z - ez, d = Math.hypot(dx, dz);
      let vis = false;
      if (d < 165) {
        const ang = Math.abs(angleDelta(this.yaw, Math.atan2(dx, dz)));
        const recentlyHurt = now - this.me.hurtAt < 1.5 && this.me.hurtBy === a.id;
        // Peripheral vision fades with distance; crouched targets are harder to spot.
        const cone = d < 20 ? 1.3 : 0.9, range = q.crouch ? 60 : Math.hypot(q.vx, q.vz) > 1 ? 130 : 95;
        if ((ang < cone || recentlyHurt) && d < range) {
          const ty = q.y + (q.crouch ? 0.85 : 1.25);
          vis = !m.throughMist({ x: ex, y: ey, z: ez }, { x: q.x, y: ty, z: q.z }) && (col.clear(ex, ey, ez, q.x, ty, q.z) || col.clear(ex, ey, ez, q.x, q.y + 1.65, q.z));
        }
      }
      if (vis) {
        if (k) { if (!k.visible) k.since = now - (now - k.seenAt < 1.2 ? this.reaction * 0.6 : 0); k.visible = true; k.seenAt = now; k.x = q.x; k.y = q.y; k.z = q.z; k.vx = q.vx; k.vz = q.vz; }
        else this.contacts.set(a.id, { id: a.id, x: q.x, y: q.y, z: q.z, vx: q.vx, vz: q.vz, seenAt: now, since: now, visible: true });
      } else if (k) { k.visible = false; if (now - k.seenAt > 9) { this.contacts.delete(a.id); if (this.target === k) this.target = null; } }
    }
    // Hearing: position is only known approximately.
    for (const h of m.heard) {
      if (h.id === this.me.id || now - h.t > 0.2) continue;
      const d = dist2(h.x, h.z, s.x, s.z);
      if (d > h.r) continue;
      const err = d * 0.14;
      if (!this.alert || now - this.alert.t > 2 || d < dist2(this.alert.x, this.alert.z, s.x, s.z)) this.alert = { x: h.x + this.rng.range(-err, err), z: h.z + this.rng.range(-err, err), t: now };
    }
    if (this.me.hurtBy && now - this.me.hurtAt < 0.25 && !this.contacts.get(this.me.hurtBy)?.visible) {
      const [hx, hz] = this.me.hurtDir; this.alert = { x: s.x + hx * 25, z: s.z + hz * 25, t: now };
    }
  }

  private vitality(): number { const s = this.me.sim; return s.hp + s.aegis + s.reserve; }

  private pickTarget(): Contact | null {
    const s = this.me.sim, now = this.m.time;
    let best: Contact | null = null, bs = -1e9;
    for (const k of this.contacts.values()) {
      if (now - k.seenAt > 4) continue;
      const d = dist2(k.x, k.z, s.x, s.z);
      const score = -d * 0.9 + (k.visible ? 55 : 0) + (this.me.hurtBy === k.id && now - this.me.hurtAt < 3 ? 45 : 0) + (this.target === k ? 18 : 0);
      if (score > bs) { bs = score; best = k; }
    }
    return best;
  }

  // ------------------------------------------------------------ strategy

  private bestWeapon(dist: number): { slot: number; score: number } {
    const s = this.me.sim;
    let slot = -1, score = -1e9;
    s.slots.forEach((k, i) => {
      if (!k || k.k !== 0) return;
      const st = weaponStats(k.id, k.r), d = st.def;
      if (k.n + s.ammo[d.ammo]! <= 0) return;
      const [a, b] = d.best;
      let v = 10 + k.r * 1.6 + (dist >= a && dist <= b ? 10 : -Math.min(12, Math.abs(dist < a ? a - dist : dist - b) * 0.22));
      if (d.range < dist) v -= 30;
      if (k.n === 0) v -= dist < 25 ? 9 : 4;
      if (k.id === W_GALE) v -= 8;
      if (i === s.slot) v += 2.5;
      if (v > score) { score = v; slot = i; }
    });
    return { slot, score };
  }

  private armed(): boolean { return this.bestWeapon(20).slot >= 0; }
  private weaponCount(): number { return this.me.sim.slots.filter((k) => k?.k === 0).length; }
  private findItem(...ids: number[]): number { for (const id of ids) { const i = this.me.sim.slots.findIndex((k) => k?.k === 1 && k.id === id); if (i >= 0) return i; } return -1; }

  private healSlot(): number {
    const s = this.me.sim;
    if (s.hp < 35) { const i = this.findItem(I_TRAUMA); if (i >= 0) return i; }
    if (s.hp < 72) { const i = this.findItem(I_MED); if (i >= 0) return i; }
    if (s.hp < 50) { const i = this.findItem(I_TRAUMA); if (i >= 0) return i; }
    if (s.reserve < 30) { const i = this.findItem(I_FLASK); if (i >= 0) return i; }
    if (s.aegis < 12 && s.aegisDelay > 2) { const i = this.findItem(I_CELL); if (i >= 0) return i; }
    return -1;
  }

  private stormUrgency(): { urgent: boolean; outside: boolean; gx: number; gz: number; gr: number; r: number } {
    const st = this.m.storm!, now = this.m.time, s = this.me.sim, i = st.index(now), l = st.legs[i]!, c = st.circle(now);
    const dNext = dist2(s.x, s.z, l.bx, l.bz) - l.br, dCur = dist2(s.x, s.z, c.x, c.z) - c.r;
    const travel = Math.max(0, dNext) / 5.2 * 1.35 + 9;
    return { urgent: dNext > -2 && (l.t1 + (l.t2 - l.t1) * 0.45 - now < travel), outside: dCur > -5 && c.active, gx: l.bx, gz: l.bz, gr: l.br, r: c.r };
  }

  private decide(): void {
    const s = this.me.sim, m = this.m, now = m.time;
    this.target = this.pickTarget();
    const T = this.target, storm = this.stormUrgency(), vit = this.vitality(), armed = this.armed();
    const dT = T ? dist2(T.x, T.z, s.x, s.z) : 1e9;
    const threatened = T !== null && (T.visible || now - T.seenAt < 2.5);
    const underFire = now - this.me.hurtAt < 2.2 && this.me.hurtBy !== 0;
    const healable = this.healSlot() >= 0;
    // Fresh landings and the quiet middle game favour looting over long chases.
    const since = now - m.skiff!.t1, calm = since < 100 ? 0.42 : since < 260 ? 0.72 : 1;
    // Healing in progress finishes unless a threat appears.
    if (s.useT > 0 && this.healing && !(threatened && T!.visible && dT < 30)) return;
    this.healing = false;

    if (storm.outside && !(threatened && dT < 18 && armed)) { this.setState('Rotate'); return; }
    if (threatened && armed) {
      const low = vit < 70 + (1 - this.aggression) * 45;
      if (low && (healable || vit < 40) && dT > 6) { this.setState('DisengageHeal'); return; }
      const best = this.bestWeapon(dT);
      const reach = best.slot >= 0 ? WEAPONS[s.slots[best.slot]!.id]!.best[1] * 1.6 : 0;
      // Fights are optional: distant enemies who have not noticed us are often left alone.
      if (dT < reach && (underFire || this.state === 'Engage' || dT < (16 + this.aggression * 38) * calm || (storm.r < 120 && dT < 70))) { this.setState('Engage'); return; }
      if (calm === 1 && dT < 95 && dT < reach * 2 && this.aggression > 0.82 && !storm.urgent) { this.setState('Engage'); return; }
    }
    if (threatened && !armed && dT < 40) {
      // Unarmed: a gun within a short dash beats hiding, otherwise break line of sight.
      const quick = this.lootTarget && this.lootStillThere() ? this.lootTarget : this.pickLoot(28);
      if (quick && dist2(quick.x, quick.z, s.x, s.z) < Math.max(9, dT * 0.8)) { this.lootTarget = quick; this.setState('Loot'); return; }
      if (T!.visible || dT < 15) { this.setState('DisengageHeal'); return; }
    }
    if (healable && !threatened && !underFire && this.healCd <= 0) { this.setState('DisengageHeal'); return; }
    if (storm.urgent) { this.setState('Rotate'); return; }
    if (this.lootTarget && this.lootStillThere()) return;
    this.lootTarget = null;
    const radius = storm.r;
    const found = this.pickLoot(radius < 80 ? 14 : 48);
    if (found) { this.lootTarget = found; this.setState(this.state === 'LootKill' ? 'LootKill' : 'Loot'); return; }
    const kitted = this.weaponCount() >= 2 && s.slots.filter(Boolean).length >= 3;
    if (radius <= 78) { this.setState('FinalField'); return; }
    if (this.alert && now - this.alert.t < 8 && armed && this.aggression > 0.74 && calm === 1 && vit > 120) {
      const d = dist2(this.alert.x, this.alert.z, s.x, s.z);
      if (d > 18 && d < 40 + this.aggression * 60) { this.setState('Investigate'); return; }
    }
    if (!kitted) { this.setState('Loot'); return; }
    this.setState('SeekAdvantage');
  }

  private setState(n: BotState): void {
    if (n === this.state) return;
    this.state = n; this.path = []; this.route = []; this.goal = null; this.cover = null; this.coverT = 0; this.exploreGoal = null;
    if (n !== 'Loot' && n !== 'LootKill') this.lootTarget = null;
  }

  onKill(v: Actor): void { this.ignore.clear(); this.alert = null; if (this.vitality() > 70) { this.setState('LootKill'); this.exploreGoal = { x: v.sim.x, y: v.sim.y, z: v.sim.z }; } }

  /** Worth of picking up a stack given the current slots. */
  private valueOf(k: Stack): number {
    const s = this.me.sim;
    if (k.k === 2) {
      const uses = s.slots.some((q) => q?.k === 0 && WEAPONS[q.id]!.ammo === k.id);
      const have = s.ammo[k.id]!, cap = AMMO_CAPS[k.id as 0]!;
      if (have >= cap) return 0;
      return uses ? (have < cap * 0.3 ? 26 : 9) : have < cap * 0.15 ? 4 : 0;
    }
    if (k.k === 0) {
      const mine = s.slots.filter((q): q is Stack => q?.k === 0), d = WEAPONS[k.id]!;
      const score = weaponScore(k);
      if (mine.length === 0) return 70 + score;
      if (mine.some((q) => q.id === k.id && q.r >= k.r)) return 0;
      if (mine.length < 2) return 38 + score + (mine.some((q) => WEAPONS[q.id]!.cls === d.cls) ? -10 : 8);
      const worst = Math.min(...mine.map(weaponScore));
      if (s.slots.includes(null) && mine.length < 3 && score > 12) return 12 + score * 0.6;
      return score > worst + 3 ? 14 + (score - worst) * 2 : 0;
    }
    const it = ITEMS[k.id]!, own = s.slots.find((q) => q?.k === 1 && q.id === k.id);
    if (own && own.n >= it.stack) return 0;
    if (!own && !s.slots.includes(null)) return 0;
    return k.id === I_MED || k.id === I_FLASK ? 30 : k.id === I_TRAUMA || k.id === I_CELL ? 24 : k.id === I_MIST || k.id === I_ORB ? 12 : 5;
  }

  private pickLoot(radius: number): { kind: 'loot' | 'box'; id: number; x: number; y: number; z: number } | null {
    const s = this.me.sim, m = this.m, now = m.time, st = this.stormUrgency();
    const cands: { v: number; kind: 'loot' | 'box'; o: WorldLoot | Box }[] = [];
    const ok = (x: number, y: number, z: number): boolean => {
      if (st.r < 400) { const c = m.storm!.circle(now); if (dist2(x, z, c.x, c.z) > c.r - 6) return false; }
      return Math.abs(m.nav.heightAt(x, z) - y) < 1.3 && m.nav.nearestFree(x, z, 2) >= 0;
    };
    for (const l of m.loot.values()) {
      const d = dist2(l.x, l.z, s.x, s.z);
      if (d > radius || (this.ignore.get(l.id) ?? 0) > now || Math.abs(l.y - s.y) > 9) continue;
      const v = this.valueOf(l.s); if (v <= 0) continue;
      cands.push({ v: (v * this.greed) / (d + 7), kind: 'loot', o: l });
    }
    for (const b of m.boxes.values()) {
      if (b.open || b.vy !== 0) continue;
      const d = dist2(b.x, b.z, s.x, s.z), ping = b.type === 'capsule' && this.aggression > 0.4;
      if (d > (ping ? 170 : radius) || (this.ignore.get(b.id) ?? 0) > now) continue;
      const kitted = this.weaponCount() >= 2 && s.slots.every(Boolean);
      const v = b.type === 'capsule' ? 120 : b.type === 'caravan' ? 90 : b.type === 'cache' ? 36 : b.type === 'chest' ? (kitted ? 16 : 52) : kitted ? 6 : 24;
      cands.push({ v: (v * this.greed) / (d + 7), kind: 'box', o: b });
    }
    cands.sort((a, b) => b.v - a.v);
    for (const c of cands.slice(0, 5)) {
      if (!ok(c.o.x, c.o.y, c.o.z)) { this.ignore.set(c.o.id, now + 40); continue; }
      // Loose items must be seen; chests and lockers sit at spots any returning player would know.
      if (c.kind === 'loot' && dist2(c.o.x, c.o.z, s.x, s.z) > 6 && !m.world.col.clear(s.x, s.y + 1.5, s.z, c.o.x, c.o.y + 0.4, c.o.z)) { this.ignore.set(c.o.id, now + 1.5); continue; }
      return { kind: c.kind, id: c.o.id, x: c.o.x, y: c.o.y, z: c.o.z };
    }
    return null;
  }
  private lootStillThere(): boolean {
    const t = this.lootTarget!;
    if ((this.ignore.get(t.id) ?? 0) > this.m.time) return false;
    return t.kind === 'loot' ? this.m.loot.has(t.id) && this.valueOf(this.m.loot.get(t.id)!.s) > 0 : !(this.m.boxes.get(t.id)?.open ?? true);
  }

  // ------------------------------------------------------------ acting

  private act(c: Cmd, dt: number): void {
    const s = this.me.sim, m = this.m, now = m.time;
    this.wantReload = false;
    const T = this.target;
    switch (this.state) {
      case 'Engage': if (T) { this.engage(c, dt, T); break; } this.setState('SeekAdvantage'); break;
      case 'DisengageHeal': this.disengage(c, dt); break;
      case 'Loot': case 'LootKill': this.loot(c, dt); break;
      case 'Rotate': {
        const st = this.stormUrgency();
        if (!this.goal) this.goal = this.safePoint(st.gx, st.gz, Math.max(4, st.gr * 0.72), true);
        this.travel(c, dt, this.goal, true);
        if (this.goal && dist2(s.x, s.z, this.goal.x, this.goal.z) < 3) { this.goal = null; if (!st.outside && !st.urgent) this.setState('SeekAdvantage'); }
        break;
      }
      case 'Investigate': { if (!this.alert) { this.setState('SeekAdvantage'); break; } this.goal ??= this.safePoint(this.alert.x, this.alert.z, 14, false); this.travel(c, dt, this.goal, true); if (this.goal && dist2(s.x, s.z, this.goal.x, this.goal.z) < 6) { this.alert = null; this.setState('SeekAdvantage'); } break; }
      case 'SeekAdvantage': case 'FinalField': {
        const st = this.stormUrgency();
        if (!this.goal || (this.coverT -= dt) <= 0) {
          const small = this.state === 'FinalField';
          this.goal = this.coverPoint(st.gx, st.gz, small ? Math.max(3, st.gr * 0.7) : Math.min(90, st.gr * 0.7)); this.coverT = small ? this.rng.range(7, 14) : this.rng.range(14, 30); this.path = []; this.route = [];
        }
        const d = dist2(s.x, s.z, this.goal.x, this.goal.z);
        if (d > 2.2) this.travel(c, dt, this.goal, d > 14 && this.state !== 'FinalField'); else { this.scan(dt); c.b |= B.CROUCH; }
        break;
      }
      default: this.setState('Loot');
    }
    if (this.wantReload || (s.sinceShot > 2.2 && !T?.visible && this.m.tick % 20 === this.phaseOff % 20)) this.maintenance(c);
    this.unstick(c, dt);
    if (now - this.lastFire > 1 && s.useT <= 0 && this.state !== 'Engage' && this.state !== 'DisengageHeal') { const w = this.bestWeapon(25); if (w.slot >= 0) this.slot = w.slot; }
  }

  private maintenance(c: Cmd): void {
    const s = this.me.sim, k = s.slots[s.slot];
    if (k?.k === 0 && k.n < weaponStats(k.id, k.r).mag * 0.75 && s.reloadT <= 0) c.b |= B.RELOAD;
  }

  private scan(dt: number): void {
    this.lookT -= dt;
    if (this.lookT <= 0) { this.lookT = this.rng.range(0.9, 2.4); this.lookYaw = this.alert && this.m.time - this.alert.t < 5 ? Math.atan2(this.alert.x - this.me.sim.x, this.alert.z - this.me.sim.z) : this.yaw + this.rng.range(-1.7, 1.7); }
    this.turnTo(this.lookYaw, 0, dt, 2.6);
  }
  private turnTo(yaw: number, pitch: number, dt: number, rate: number): void {
    this.yaw += clamp(angleDelta(this.yaw, yaw), -rate * dt, rate * dt);
    this.pitch += clamp(pitch - this.pitch, -rate * dt, rate * dt);
  }

  /** Convert a world-space direction into strafe/forward relative to the current view. */
  private walk(c: Cmd, dx: number, dz: number, mag = 1): void {
    const l = Math.hypot(dx, dz); if (l < 1e-4) return;
    dx /= l; dz /= l;
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    c.mx = (dx * cy - dz * sy) * mag; c.mz = (dx * sy + dz * cy) * mag;
  }

  /** Follow the two-level path toward a goal. */
  private travel(c: Cmd, dt: number, goal: Vec3 | null, sprint: boolean, face = true): boolean {
    if (!goal) return false;
    const s = this.me.sim, m = this.m, nav = m.nav;
    const d = dist2(s.x, s.z, goal.x, goal.z);
    if (d < 0.9) return true;
    const off = s.y > nav.heightAt(s.x, s.z) + 1.4;
    this.repath -= dt;
    if (off) this.path = [{ x: goal.x, y: goal.y, z: goal.z }];
    else if ((this.path.length === 0 || this.repath <= 0) && m.pathBudget > 0) {
      m.pathBudget--; this.repath = this.rng.range(2.2, 3.4);
      let leg: { x: number; z: number } = goal;
      if (d > 34) {
        const st = m.storm!.circle(m.time);
        if (!this.route.length || this.route[this.route.length - 1]!.x !== goal.x) {
          const r = nav.route(s.x, s.z, goal.x, goal.z, (x, z) => (st.active && dist2(x, z, st.x, st.z) > st.r - 4 ? 0.8 : 0) + (this.alert && m.time - this.alert.t < 10 && this.aggression < 0.6 && dist2(x, z, this.alert.x, this.alert.z) < 40 ? 1.2 : 0));
          this.route = r ? [...r.slice(1), goal] : [goal];
        }
        // Resume from the closest upcoming point: detours and fights can carry us past several.
        let near = 0, nd = 1e9; for (let i = 0; i < Math.min(10, this.route.length); i++) { const q = this.route[i]!, e = dist2(q.x, q.z, s.x, s.z); if (e < nd) { nd = e; near = i; } }
        if (near > 0) this.route.splice(0, near);
        while (this.route.length > 1 && dist2(this.route[0]!.x, this.route[0]!.z, s.x, s.z) < 12) this.route.shift();
        leg = this.route[Math.min(3, this.route.length - 1)]!;
      }
      const p = nav.local(s.x, s.z, leg.x, leg.z);
      if (p) this.path = p; else { this.path = [{ x: leg.x, y: 0, z: leg.z }]; if (this.lootTarget && d < 34) { this.ignore.set(this.lootTarget.id, m.time + 30); this.lootTarget = null; this.path = []; return false; } this.route = []; }
    }
    const w = this.path[0];
    if (!w) return false;
    if (dist2(w.x, w.z, s.x, s.z) < (this.path.length > 1 ? 0.75 : 0.6)) { this.path.shift(); return this.travelStep(c, this.path[0], sprint, dt, face); }
    return this.travelStep(c, w, sprint, dt, face);
  }
  private travelStep(c: Cmd, w: NavPoint | undefined, sprint: boolean, dt: number, face: boolean): boolean {
    if (!w) return false;
    const s = this.me.sim, dx = w.x - s.x, dz = w.z - s.z, want = Math.atan2(dx, dz);
    if (face) this.turnTo(want + (this.alert && this.m.time - this.alert.t < 3 ? 0 : Math.sin(this.m.time * 0.8 + this.phaseOff) * 0.16), 0, dt, 6.5);
    this.walk(c, dx, dz);
    if (sprint && Math.abs(angleDelta(this.yaw, want)) < 0.5 && s.energy > 0.6) c.b |= B.SPRINT;
    // Low obstacles and swim exits.
    if (s.mode === MODE.SWIM && Math.hypot(s.vx, s.vz) < 1.2) c.b |= this.m.tick % 8 < 4 ? B.JUMP : 0;
    return false;
  }

  private unstick(c: Cmd, dt: number): void {
    const s = this.me.sim, moving = Math.hypot(c.mx, c.mz) > 0.2;
    if (this.dodge > 0 && s.mode === MODE.FOOT) { this.dodge -= dt; const a = this.yaw + this.dodgeDir * 1.35; this.walk(c, Math.sin(a), Math.cos(a)); }
    if (this.jump > 0) { this.jump -= dt; c.b |= this.m.tick % 6 < 3 ? B.JUMP : 0; }
    if (!moving) { this.stuckT = 0; this.sx = s.x; this.sz = s.z; return; }
    this.stuckT += dt;
    if (this.stuckT > 1.1) {
      if (dist2(s.x, s.z, this.sx, this.sz) < 0.9) { this.jump = 0.7; this.dodge = this.rng.range(0.3, 0.8); this.dodgeDir = this.rng.chance(0.5) ? 1 : -1; this.path = []; this.repath = 0; if (this.lootTarget && this.rng.chance(0.5)) { this.ignore.set(this.lootTarget.id, this.m.time + 25); this.lootTarget = null; } if (this.rng.chance(0.3)) this.goal = null; }
      this.stuckT = 0; this.sx = s.x; this.sz = s.z;
    }
  }

  private loot(c: Cmd, dt: number): void {
    const s = this.me.sim, m = this.m, t = this.lootTarget;
    if (!t) {
      // Walk toward the next promising cluster.
      if (!this.exploreGoal || dist2(s.x, s.z, this.exploreGoal.x, this.exploreGoal.z) < 4) this.exploreGoal = this.nextCluster();
      if (this.exploreGoal) this.travel(c, dt, this.exploreGoal, true); else this.setState('SeekAdvantage');
      return;
    }
    const d = dist2(s.x, s.z, t.x, t.z);
    if (d < 2.3 && this.actCd <= 0) {
      this.actCd = 0.3 + (1 - this.greed * 0.4) * 0.25;
      let ok = false;
      if (t.kind === 'box') { const b = m.boxes.get(t.id); ok = !!b && m.openBox(this.me, b); }
      else {
        const l = m.loot.get(t.id);
        if (l && l.s.k === 0 && !s.slots.includes(null)) { // replace the weakest weapon
          let wi = -1, ws = 1e9; s.slots.forEach((k, i) => { if (k?.k === 0 && weaponScore(k) < ws) { ws = weaponScore(k); wi = i; } });
          if (wi >= 0 && s.slot !== wi) { this.slot = wi; this.actCd = 0.12; return; }
        }
        ok = !!l && m.pickup(this.me, l, l.s.k === 0);
      }
      if (!ok) { this.ignore.set(t.id, m.time + 20); }
      this.lootTarget = ok ? this.pickLoot(24) : null;
      this.path = [];
      return;
    }
    this.travel(c, dt, t, d > 12);
  }

  private nextCluster(): Vec3 | null {
    const s = this.me.sim, m = this.m, st = this.stormUrgency();
    let best: Vec3 | null = null, bv = 0;
    for (const k of m.world.layout.sockets) {
      if (!k.ground || k.place === 'pier') continue;
      const id = `${k.cluster}`; if (this.visited.has(id)) continue;
      const d = dist2(k.x, k.z, s.x, s.z); if (d > 260) continue;
      const inNext = dist2(k.x, k.z, st.gx, st.gz) < st.gr ? 1.6 : 0.6;
      const v = ((1 + k.tier * 0.5) * inNext * this.rng.range(0.7, 1.3)) / (d + 25);
      if (v > bv && m.nav.reachable(k.x, k.z)) { bv = v; best = { x: k.x, y: k.y, z: k.z }; }
    }
    if (best) { const b = best; const near = m.world.layout.sockets.find((k) => k.x === b.x && k.z === b.z); if (near) this.visited.add(`${near.cluster}`); }
    return best;
  }

  private safePoint(x: number, z: number, r: number, keepNear: boolean): Vec3 {
    const s = this.me.sim, nav = this.m.nav;
    let best: Vec3 = { x, y: 0, z }, bs = 1e9;
    for (let i = 0; i < 14; i++) {
      const a = this.rng.range(0, 6.28), q = Math.sqrt(this.rng.next()) * r, px = x + Math.sin(a) * q, pz = z + Math.cos(a) * q;
      if (!nav.reachable(px, pz) || nav.isWater(px, pz)) continue;
      const v = (keepNear ? dist2(px, pz, s.x, s.z) : 0) + this.rng.range(0, 25);
      if (v < bs) { bs = v; const p = nav.point(nav.nearestFree(px, pz, 2)); best = p; }
    }
    return best;
  }

  /** A nearby spot with solid cover on the threat side. */
  private coverPoint(x: number, z: number, r: number): Vec3 {
    const s = this.me.sim, m = this.m;
    const tx = this.alert?.x ?? s.x, tz = this.alert?.z ?? s.z;
    let best: Vec3 | null = null, bs = -1e9;
    for (let i = 0; i < 12; i++) {
      const p = this.safePoint(x, z, r, false);
      const dx = tx - p.x, dz = tz - p.z, l = Math.hypot(dx, dz) || 1;
      const h = m.world.col.raycast(p.x, m.nav.heightAt(p.x, p.z) + 0.8, p.z, dx / l, 0, dz / l, 4);
      const v = (h ? 14 : 0) - dist2(p.x, p.z, s.x, s.z) * 0.12 + this.rng.range(0, 6);
      if (v > bs) { bs = v; best = p; }
    }
    return best ?? this.safePoint(x, z, r, true);
  }

  private hideFrom(k: { x: number; y: number; z: number }): Vec3 | null {
    const s = this.me.sim, m = this.m, col = m.world.col;
    let best: Vec3 | null = null, bs = 1e9;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * 6.283 + this.rng.range(0, 0.3), r = 4 + (i % 4) * 4, x = s.x + Math.sin(a) * r, z = s.z + Math.cos(a) * r;
      if (!m.nav.reachable(x, z) || m.nav.isWater(x, z)) continue;
      const y = m.nav.heightAt(x, z);
      if (col.clear(k.x, k.y + 1.5, k.z, x, y + 1, z)) continue;
      const v = r + (dist2(x, z, k.x, k.z) < 8 ? 14 : 0);
      if (v < bs) { bs = v; best = { x, y, z }; }
    }
    return best;
  }

  private disengage(c: Cmd, dt: number): void {
    const s = this.me.sim, m = this.m, now = m.time, T = this.target;
    const exposed = T !== null && T.visible;
    if (exposed) {
      // Break sight with mist, then run for cover while returning fire when cornered.
      const mi = this.findItem(I_MIST);
      const d = dist2(T.x, T.z, s.x, s.z);
      if (mi >= 0 && this.utilCd <= 0 && d > 8) { this.slot = mi; this.turnTo(Math.atan2(T.x - s.x, T.z - s.z), -0.35, dt, 9); if (s.slot === mi && s.equipT <= 0) { c.b |= B.FIRE; if (s.useT > 0) this.utilCd = 9; } return; }
      if (!this.cover || (this.coverT -= dt) <= 0) { this.cover = this.hideFrom(T); this.coverT = 1.4; this.path = []; this.route = []; }
      if (!this.cover && this.armed()) { this.engage(c, dt, T); return; }
      if (d < 14 && this.armed()) { this.engage(c, dt, T); return; }
      if (this.cover) this.travel(c, dt, this.cover, true); else { this.turnTo(Math.atan2(s.x - T.x, s.z - T.z), 0, dt, 7); c.mz = 1; c.b |= B.SPRINT; }
      return;
    }
    if (T && this.cover && dist2(s.x, s.z, this.cover.x, this.cover.z) > 1.2 && this.coverT > 0) { this.coverT -= dt; this.travel(c, dt, this.cover, true); return; }
    const h = this.healSlot();
    if (h < 0 || now - this.me.hurtAt < 0.9) {
      this.healing = false;
      if (h < 0) this.healCd = 1.5;
      if (T) this.turnTo(Math.atan2(T.x - s.x, T.z - s.z), 0, dt, 5); else this.scan(dt);
      if (this.stormUrgency().outside) this.setState('Rotate'); else if (h < 0 && !T) this.setState('Loot');
      c.b |= B.CROUCH;
      return;
    }
    this.slot = h; c.b |= B.CROUCH; this.healing = true;
    if (s.slot === h && s.equipT <= 0 && s.useT <= 0) c.b |= m.tick % 4 < 2 ? B.FIRE : 0;
    this.scan(dt);
  }

  private engage(c: Cmd, dt: number, T: Contact): void {
    const s = this.me.sim, m = this.m, now = m.time;
    const d = dist2(T.x, T.z, s.x, s.z);
    const best = this.bestWeapon(d);
    if (best.slot < 0) { this.disengage(c, dt); return; }
    // Utility: wind orbs flush close targets.
    const orb = this.findItem(I_ORB);
    const throwing = orb >= 0 && T.visible && d > 7 && d < 20 && this.utilCd <= 0 && s.useT <= 0 && this.aggression > 0.3 && this.vitality() > 60 && now - T.since > 0.8;
    if (s.useT > 0) { /* finishing a throw */ } else if (throwing) { this.slot = orb; } else if (s.sinceShot > 0.35 || s.slots[s.slot]?.k !== 0 || s.slots[s.slot]?.n === 0) this.slot = best.slot;

    const k = s.slots[s.slot], st = k?.k === 0 ? weaponStats(k.id, k.r) : null;
    // Lead only by what was observed; error shrinks while tracking.
    const age = T.visible ? 0.07 : now - T.seenAt;
    let px = T.x + T.vx * Math.min(0.5, age), pz = T.z + T.vz * Math.min(0.5, age);
    const S = { x: s.x + Math.cos(s.yaw) * 0.5 * s.shoulder, y: s.y + pivotHeight(s) + 0.28, z: s.z - Math.sin(s.yaw) * 0.5 * s.shoulder };
    let py = T.y + 1.05;
    if (st?.projSpeed) { const tt = d / st.projSpeed; px += T.vx * tt; pz += T.vz * tt; py += 0.5 * (st.def.projectile?.gravity ?? 0) * tt * tt; if (st.def.id === W_GALE) py -= 0.7; }
    if (throwing) py += d * 0.12;
    const wantYaw = Math.atan2(px - S.x, pz - S.z), wantPitch = Math.atan2(py - S.y, Math.hypot(px - S.x, pz - S.z));
    this.onTarget = T.visible ? this.onTarget + dt : 0;
    // Ornstein-Uhlenbeck aim wander.
    const speed = Math.hypot(T.vx, T.vz), sig = this.aimErr * (0.5 + 1.1 * Math.exp(-this.onTarget * 0.9)) * (0.75 + speed * 0.07) * (d < 9 ? 1.5 : 1) * (d > 70 ? 0.8 : 1);
    this.noiseX += (-this.noiseX * 3.2) * dt + sig * Math.sqrt(dt * 6.4) * this.rng.gauss() * 1.7; this.noiseY += (-this.noiseY * 3.2) * dt + sig * 0.6 * Math.sqrt(dt * 6.4) * this.rng.gauss() * 1.7;
    const recoilComp = 0.72;
    this.turnTo(wantYaw + this.noiseX - s.recY * recoilComp, wantPitch + this.noiseY - s.recP * recoilComp, dt, this.turn);
    const off = Math.hypot(angleDelta(this.yaw + s.recY, wantYaw), this.pitch + s.recP - wantPitch);

    if (throwing) { if (s.slot === orb && s.equipT <= 0 && off < 0.15) { c.b |= B.FIRE; this.utilCd = 7; } }
    else if (st && k && T.visible && now - T.since > this.reaction + (d > 60 ? 0.15 : 0)) {
      const tol = Math.max(0.035, 0.75 / Math.max(3, d)) + (st.def.pellets > 1 ? 0.05 : 0);
      if (k.n === 0) { c.b |= B.RELOAD; } else if (off < tol && this.burstRest <= 0) {
        if (st.auto || st.def.mode === 'charge') c.b |= B.FIRE; else c.b |= s.prevB & B.FIRE ? 0 : B.FIRE;
        this.lastFire = now; this.burst += dt;
        if (st.auto && this.burst > (d < 22 ? 1.4 : d < 50 ? 0.55 : 0.32)) { this.burst = 0; this.burstRest = this.rng.range(0.16, 0.42); }
      } else if (st.def.mode === 'charge' && s.charge > 0) c.b |= B.FIRE;
    }
    if (this.burstRest > 0) this.burstRest -= dt;
    if (st && d > 14 && T.visible) c.b |= B.ADS;

    // Footwork: hold preferred range, strafe unpredictably, use nearby cover while reloading.
    this.strafeT -= dt;
    if (this.strafeT <= 0) { this.strafeT = this.rng.range(0.45, 1.5); this.strafe = this.rng.chance(0.18) ? 0 : this.rng.chance(0.5) ? 1 : -1; if (this.rng.chance(0.14) && d < 25) c.b |= B.JUMP; if (this.rng.chance(0.22)) this.crouchT = this.rng.range(0.4, 1.2); }
    if (this.crouchT > 0) { this.crouchT -= dt; c.b |= B.CROUCH; }
    const [lo, hi] = st ? st.def.best : [5, 30];
    if (!T.visible || (s.reloadT > 0 && d > 6)) {
      if (s.reloadT > 0 || !(this.aggression > 0.55)) { if (!this.cover || (this.coverT -= dt) <= 0) { this.cover = this.hideFrom(T); this.coverT = 1.6; this.path = []; } if (this.cover) { this.travel(c, dt, this.cover, false, false); return; } }
      else if (now - T.seenAt > 0.7) { this.travel(c, dt, { x: T.x, y: T.y, z: T.z }, d > 25); return; }
    }
    const ux = (T.x - s.x) / (d || 1), uz = (T.z - s.z) / (d || 1);
    const push = d > hi * 0.85 ? 1 : d < lo + 2 ? -1 : st?.def.cls === 'Shotgun' && d > 6 ? 1 : 0;
    let wx = ux * push + uz * this.strafe, wz = uz * push - ux * this.strafe;
    const l = Math.hypot(wx, wz);
    if (l > 0.01) {
      wx /= l; wz /= l;
      if (!m.nav.reachable(s.x + wx * 1.8, s.z + wz * 1.8) && s.y < m.nav.heightAt(s.x, s.z) + 1.4) { this.strafe = -this.strafe; if (push > 0) { this.travel(c, dt, { x: T.x, y: T.y, z: T.z }, false, false); return; } wx = -wx; wz = -wz; }
      const cr = m.storm!.circle(now);
      if (cr.active && dist2(s.x + wx * 3, s.z + wz * 3, cr.x, cr.z) > cr.r - 1) { wx = cr.x - s.x; wz = cr.z - s.z; }
      this.walk(c, wx, wz);
    }
    if (d < 2.2 && s.reloadT > 0) c.b |= B.MELEE;
  }
}

export function weaponScore(k: Stack): number {
  const base = [15, 14.5, 13, 11.5, 13.5, 13, 9, 6.5, 3][k.id]!;
  return base + k.r * 3.2;
}
export { hash32, lookDir, I_BEACON, I_GRAPPLE };
