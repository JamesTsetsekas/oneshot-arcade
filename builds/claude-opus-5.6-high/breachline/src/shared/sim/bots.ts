/**
 * Bot decision making. Bots see through a view cone with occlusion and smoke, hear noises, share pings, and act only by
 * producing the same InputCmd a human sends. Difficulty changes reaction, aim and discipline, never health or damage.
 */
import { tacPoints, type TacPoint } from '../content/map';
import { EQUIPMENT, SUPPORTS } from '../content/loadout';
import { DT, MOVE, type BotSkill } from '../content/rules';
import { clamp, DEG, damp, pitchTo, wrapAngle, yawTo, type Rng } from '../math';
import { chestY, headY } from './hitbox';
import { aimSupport, type MatchSim, type SimPlayer } from './match';
import { BTN, emptyCmd, eyeHeight, WS, type InputCmd } from './player';

export const BOT_NAMES = ['Marrow', 'Tern', 'Solenne', 'Okafor', 'Brisk', 'Halloran', 'Vesper', 'Quill', 'Drumlin', 'Isolde', 'Kestral', 'Nakoa', 'Petrel', 'Rusk', 'Sable', 'Tamsin', 'Umber', 'Varga', 'Wick', 'Yarrow', 'Ansel', 'Birch', 'Corrie', 'Dunlin'] as const;

interface SkillDef { react: number; noise: number; settle: number; turn: number; track: number; head: number; burst: number; pause: number; comp: number; fov: number; nade: number; lead: number }
export const SKILLS: Record<BotSkill, SkillDef> = {
  easy: { react: 0.62, noise: 5.2, settle: 1.5, turn: 3.6, track: 6, head: 0.04, burst: 0.6, pause: 0.5, comp: 0.3, fov: 50, nade: 0.25, lead: 0.3 },
  normal: { react: 0.38, noise: 3.7, settle: 1.0, turn: 5.6, track: 8.5, head: 0.12, burst: 0.85, pause: 0.32, comp: 0.55, fov: 58, nade: 0.55, lead: 0.6 },
  hard: { react: 0.23, noise: 2.3, settle: 0.6, turn: 8.5, track: 12, head: 0.28, burst: 1.1, pause: 0.2, comp: 0.8, fov: 64, nade: 0.9, lead: 0.9 },
};
export type BotState = 'Spawn' | 'Route' | 'Seek Contact' | 'Hold Angle' | 'Push Threat' | 'Flank' | 'Regroup' | 'Use Support' | 'Retreat' | 'Engage';

interface Contact { x: number; y: number; z: number; t: number; w: number }

export class BotBrain {
  state: BotState = 'Spawn'; target = -1; visible = false;
  readonly aware = new Map<number, number>();
  private readonly cmd: InputCmd = emptyCmd(); private readonly k: SkillDef; private readonly react: number;
  private yaw = 0; private pitch = 0; private nx = 0; private ny = 0; private acquired = 0; private seenAt = -9; private last: Contact | null = null; private contact: Contact | null = null;
  private path: number[] | null = null; private pi = 0; private steer = -1; private goalUntil = 0; private goal: TacPoint | null = null; private lane = 0; private wantPath = false; private gx = 0; private gy = 0; private gz = 0;
  private strafe = 1; private strafeAt = 0; private crouchUntil = 0; private burst = 0; private pauseUntil = 0; private headAim = false; private retreatUntil = 0;
  private stuckT = 0; private lx = 0; private lz = 0; private jumpAt = 0; private nadeAt = 0; private nade: { yaw: number; pitch: number; until: number; btn: number } | null = null; private supAt = 0; private sup: { x: number; y: number; z: number; tier: number; until: number } | null = null;
  private scan = 0; private semiGate = 0; private fireLag = 0; private shotsSeen = 0;

  constructor(private readonly p: SimPlayer, skill: BotSkill, private readonly rng: Rng) {
    const b = SKILLS[skill]; this.k = b; this.react = b.react * rng.range(0.85, 1.2); this.reset();
  }

  reset() {
    this.state = 'Spawn'; this.target = -1; this.visible = false; this.aware.clear(); this.path = null; this.goal = null; this.last = null; this.contact = null; this.nade = null; this.sup = null; this.retreatUntil = 0;
    this.yaw = this.p.s.yaw; this.pitch = 0; this.stuckT = 0;
    // Route diversity: each life leans on a lane, weighted by role.
    const cls = this.p.kit.weapons[0].cls, r = this.rng.next();
    this.lane = cls === 'Marksman' ? (r < 0.6 ? 0 : 1) : cls === 'Shotgun' ? (r < 0.45 ? 3 : 1) : cls === 'Compact' ? (r < 0.2 ? 3 : r < 0.5 ? 2 : 1) : r < 0.28 ? 0 : r < 0.74 ? 1 : r < 0.92 ? 2 : 3;
  }
  onDeath() { this.target = -1; this.path = null; }
  onHurt(sim: MatchSim, att: SimPlayer | null, yaw: number) {
    // Being shot tells you roughly where from, not exactly who.
    if (!att || att === this.p) return;
    const s = this.p.s, d = Math.min(26, Math.hypot(att.s.x - s.x, att.s.z - s.z)), a = yaw + this.rng.gauss() * 0.16;
    this.contact = { x: s.x + Math.sin(a) * d, y: s.y, z: s.z + Math.cos(a) * d, t: sim.time, w: 3 };
    this.aware.set(att.id, Math.max(this.aware.get(att.id) ?? 0, 0.45)); if (this.state === 'Hold Angle') this.goalUntil = 0;
  }
  hint(sim: MatchSim, x: number, y: number, z: number) { if (Math.hypot(x - this.p.s.x, z - this.p.s.z) < 45) this.contact = { x, y, z, t: sim.time, w: 3 }; }
  onIntel(sim: MatchSim, v: SimPlayer) { const d = Math.hypot(v.s.x - this.p.s.x, v.s.z - this.p.s.z); if (d < 40 && (!this.contact || sim.time - this.contact.t > 1.5)) this.contact = { x: v.s.x, y: v.s.y, z: v.s.z, t: sim.time, w: 1 }; }

  private perceive(sim: MatchSim, dt: number) {
    const p = this.p, s = p.s, now = sim.time, ey = s.y + eyeHeight(s), blind = p.blindUntil > now + 0.25;
    let best = -1, bs = -1e9, vis = false;
    for (const q of sim.players) {
      if (q.team === p.team) continue;
      let a = this.aware.get(q.id) ?? 0;
      if (!q.alive) { this.aware.delete(q.id); continue; }
      const dx = q.s.x - s.x, dz = q.s.z - s.z, d = Math.hypot(dx, dz, q.s.y - s.y);
      const ang = Math.abs(wrapAngle(yawTo(dx, dz) - s.yaw)), cone = d < 5 ? 1.9 : this.k.fov * DEG;
      let see = false;
      if (!blind && d < 95 && ang < cone && !sim.smoked(s.x, ey, s.z, q.s.x, q.s.y + chestY(q.s.crouch), q.s.z))
        see = sim.world.los(s.x, ey, s.z, q.s.x, q.s.y + headY(q.s.crouch), q.s.z) || sim.world.los(s.x, ey, s.z, q.s.x, q.s.y + chestY(q.s.crouch), q.s.z);
      if (see) {
        const speed = Math.hypot(q.s.vx, q.s.vz), f = (1.35 - 0.75 * (ang / cone)) * (d < 12 ? 1.35 : d > 45 ? 0.55 : 1) * (speed > 3 ? 1.15 : speed < 0.5 && q.s.crouch > 0.5 ? 0.65 : 1) * (q.loudUntil > now ? 1.3 : 1);
        a = Math.min(1.6, a + (dt / this.react) * f);
      } else a = Math.max(0, a - dt * 0.7);
      this.aware.set(q.id, a);
      if (see && a >= 1) {
        const sc = -d + (q.id === this.target ? 9 : 0) + (q.health < 50 ? 3 : 0) - ang * 6;
        if (sc > bs) { bs = sc; best = q.id; vis = true; }
      }
    }
    if (best >= 0) {
      if (best !== this.target || now - this.seenAt > 1.2) { this.acquired = now; this.headAim = this.rng.chance(this.k.head); this.burst = 0; const n = this.k.noise; this.nx = this.rng.gauss() * n; this.ny = this.rng.gauss() * n * 0.6; }
      this.target = best; this.seenAt = now; const q = sim.player(best)!; this.last = { x: q.s.x, y: q.s.y, z: q.s.z, t: now, w: 4 };
      // Callout to nearby teammates.
      if (sim.tick % 30 < 6) for (const m of sim.players) if (m.brain && m !== p && m.team === p.team && m.alive && Math.hypot(m.s.x - s.x, m.s.z - s.z) < 24) m.brain.onIntel(sim, q);
    } else if (now - this.seenAt > 0.9) this.target = -1;
    this.visible = vis;
    // Hearing
    for (const n of sim.sounds) {
      if (n.team === p.team) continue;
      const d = Math.hypot(n.x - s.x, n.z - s.z) + Math.abs(n.y - s.y) * 2; if (d > n.r) continue;
      if (!this.contact || now - this.contact.t > 0.8 || d < Math.hypot(this.contact.x - s.x, this.contact.z - s.z)) { const e = d * 0.14; this.contact = { x: n.x + this.rng.gauss() * e, y: n.y, z: n.z + this.rng.gauss() * e, t: now, w: n.r > 30 ? 2 : 1 }; }
    }
  }

  private goTo(x: number, y: number, z: number) { this.gx = x; this.gy = y; this.gz = z; this.wantPath = true; }
  private solvePath(sim: MatchSim) {
    if (!this.wantPath || sim.pathBudget <= 0) return;
    sim.pathBudget--; this.wantPath = false;
    const nav = sim.nav, s = this.p.s, heat = nav.heat[this.p.team], cy = this.lane === 0 ? 34 : this.lane === 2 ? -28 : 0;
    const a = nav.nearest(s.x, s.y, s.z), b = nav.nearest(this.gx, this.gy, this.gz, true);
    this.path = nav.path(a, b, (n) => heat[n]! * 1.4 + (this.lane === 3 ? (nav.y[n]! < -1 ? -0.35 : 0.1) : Math.min(1.3, Math.abs(nav.z[n]! - cy) * 0.03)) + ((n * 2654435761 + this.p.id * 97) >>> 0) % 100 * 0.002);
    this.pi = 0; this.steer = -1; if (!this.path) this.goalUntil = 0;
  }

  private pickGoal(sim: MatchSim) {
    const p = this.p, s = p.s, now = sim.time, w = p.kit.weapons[0], fwd = p.team === 0 ? 1 : -1;
    if (this.contact && now - this.contact.t < 5 && this.rng.chance(w.cls === 'Marksman' ? 0.25 : 0.6)) { this.state = 'Seek Contact'; this.goal = null; this.goTo(this.contact.x, this.contact.y, this.contact.z); this.goalUntil = now + 9; return; }
    let best: TacPoint | null = null, bs = -1e9;
    for (const t of tacPoints) {
      const d = Math.hypot(t.x - s.x, t.z - s.z); if (d < 9 || t === this.goal) continue;
      const front = t.x * fwd; // Positive = enemy half.
      let sc = this.rng.next() * 26 - Math.abs(d - 26) * 0.35 - Math.abs(front - 4) * 0.42;
      if (t.lane === this.lane) sc += 26;
      if ((w.cls === 'Marksman' || w.cls === 'Support') && t.kind === 'power') sc += 14;
      if ((w.cls === 'Compact' || w.cls === 'Shotgun') && t.kind === 'flank') sc += 9;
      if (w.cls === 'Shotgun' || w.cls === 'Compact') { if (!sim.world.skyAbove(t.x, t.y + 0.5, t.z)) sc += w.cls === 'Shotgun' ? 34 : 14; } else if (w.cls === 'Marksman' && !sim.world.skyAbove(t.x, t.y + 0.5, t.z)) sc -= 8;
      const n = sim.nav.nearest(t.x, t.y, t.z); if (n >= 0) sc -= sim.nav.heat[p.team][n]! * 9;
      for (const m of sim.players) if (m !== p && m.team === p.team && m.brain?.goal === t) sc -= 18;
      if (sc > bs) { bs = sc; best = t; }
    }
    this.goal = best; this.state = best!.kind === 'flank' ? 'Flank' : 'Route'; this.goTo(best!.x, best!.y, best!.z); this.goalUntil = now + 24;
  }

  private pickCover(sim: MatchSim) {
    const s = this.p.s, th = this.last ?? this.contact, nav = sim.nav; if (!th) return;
    let best = -1, bs = -1e9;
    for (let i = 0; i < 26; i++) {
      const a = this.rng.range(0, 6.283), r = this.rng.range(3, 14), n = nav.nearest(s.x + Math.cos(a) * r, s.y, s.z + Math.sin(a) * r, true); if (n < 0) continue;
      const x = nav.x[n]!, y = nav.y[n]!, z = nav.z[n]!, away = Math.hypot(x - th.x, z - th.z) - Math.hypot(s.x - th.x, s.z - th.z);
      const sc = away * 0.6 - r * 0.5 - (sim.world.los(th.x, th.y + 1.6, th.z, x, y + 1.3, z) ? 30 : 0) - nav.heat[this.p.team][n]! * 3;
      if (sc > bs) { bs = sc; best = n; }
    }
    if (best >= 0) this.goTo(nav.x[best]!, nav.y[best]!, nav.z[best]!);
  }

  think(sim: MatchSim, me: SimPlayer): InputCmd {
    const prim = me.kit.weapons[0], c = this.cmd, s = me.s, now = sim.time, rng = this.rng, w = me.kit.weapons[s.slot]!;
    c.seq++; c.buttons = 0; c.mx = c.mz = 0; c.slot = 0;
    const slice = (sim.tick + me.id * 5) % 5 === 0;
    if (slice) this.perceive(sim, 5 * DT);
    const tgt = this.target >= 0 ? sim.player(this.target) : undefined, engaged = !!tgt?.alive && this.visible, blind = me.blindUntil > now + 0.25;

    // ── Strategy ──
    if ((sim.tick + me.id * 7) % 12 === 0) {
      const hurt = me.health < 38 && now - me.lastHurt < 4, clip = s.slot === 0 ? s.ammo0 / me.kit.weapons[0].mag : 1;
      if (hurt && !engaged && now > this.retreatUntil && (this.last || this.contact)) { this.retreatUntil = now + 4.5; this.state = 'Retreat'; this.pickCover(sim); this.goalUntil = now + 4.5; }
      else if (now > this.retreatUntil && !engaged) {
        if (this.last && now - this.last.t < 5 && this.state !== 'Push Threat' && this.state !== 'Hold Angle') {
          if (w.cls !== 'Marksman' && clip > 0.3 && rng.chance(0.62)) { this.state = 'Push Threat'; this.goTo(this.last.x, this.last.y, this.last.z); this.goalUntil = now + 6; }
          else { this.state = 'Hold Angle'; this.path = null; this.goalUntil = now + rng.range(1.5, 3); }
        } else if (now > this.goalUntil) this.pickGoal(sim);
      }
      if (engaged) this.state = 'Engage'; else if (this.state === 'Engage') { this.state = 'Route'; this.goalUntil = Math.min(this.goalUntil, now + 0.2); }
      this.considerNade(sim, engaged); this.considerSupport(sim, engaged);
    }
    this.solvePath(sim);

    // ── Look ──
    let ty = s.yaw, tp = 0, rate = 6, settled = false, dist = 99;
    if (engaged) {
      const q = tgt!.s, ey = s.y + eyeHeight(s); dist = Math.hypot(q.x - s.x, q.z - s.z);
      const lead = this.k.lead * 0.05, ax = q.x + q.vx * lead, az = q.z + q.vz * lead, ay = q.y + (this.headAim ? headY(q.crouch) : chestY(q.crouch) + 0.08);
      // Aim error shrinks while tracking and grows with the target's angular speed.
      const age = now - this.acquired, ang = Math.abs((q.vx * (az - s.z) - q.vz * (ax - s.x)) / Math.max(4, dist * dist)), amp = this.k.noise * (0.16 + 0.84 * Math.exp(-age / this.k.settle)) + ang * 1.6 * this.k.noise * 0.35;
      this.nx = damp(this.nx, 0, 1.2, DT) + rng.gauss() * amp * 0.16; this.ny = damp(this.ny, 0, 1.2, DT) + rng.gauss() * amp * 0.1;
      const mag = Math.hypot(this.nx, this.ny), lim = amp * 1.25; if (mag > lim) { this.nx *= lim / mag; this.ny *= lim / mag; }
      const near = dist < 6 ? 1.6 : 1;
      ty = yawTo(ax - s.x, az - s.z) + this.nx * DEG * near - s.recY * this.k.comp; tp = pitchTo(ax - s.x, ay - ey, az - s.z) + this.ny * DEG * near - s.recP * this.k.comp; rate = this.k.track; settled = true;
    } else if (this.nade && now < this.nade.until) { ty = this.nade.yaw; tp = this.nade.pitch; rate = 14; }
    else if (this.sup) { const q = this.sup; ty = yawTo(q.x - s.x, q.z - s.z); tp = pitchTo(q.x - s.x, q.y - s.y - eyeHeight(s), q.z - s.z); rate = 9; }
    else if (this.last && now - this.last.t < 2.5) { ty = yawTo(this.last.x - s.x, this.last.z - s.z); tp = pitchTo(this.last.x - s.x, this.last.y - s.y, this.last.z - s.z); }
    else if (this.contact && now - this.contact.t < 2 && Math.hypot(this.contact.x - s.x, this.contact.z - s.z) < 28) { ty = yawTo(this.contact.x - s.x, this.contact.z - s.z); rate = 5; }
    else if (this.path && this.steer >= 0) { const n = this.path[Math.min(this.path.length - 1, this.pi + 6)]!, nv = sim.nav; ty = yawTo(nv.x[n]! - s.x, nv.z[n]! - s.z); tp = clamp(pitchTo(nv.x[n]! - s.x, nv.y[n]! - s.y, nv.z[n]! - s.z) * 0.6, -0.35, 0.35); rate = 5; }
    else { if (now > this.scan) { this.scan = now + rng.range(0.9, 2.2); this.strafeAt = 0; this.yaw += 0; this.scanYaw = (this.goal?.yaw ?? s.yaw) + rng.range(-0.75, 0.75); } ty = this.scanYaw; rate = 3.2; }
    if (blind) { ty += Math.sin(now * 9 + me.id) * 0.6; rate = 3; }
    const dy = wrapAngle(ty - this.yaw), dp = tp - this.pitch, mt = this.k.turn * DT;
    this.yaw = wrapAngle(this.yaw + clamp(dy * Math.min(1, rate * DT), -mt, mt)); this.pitch = clamp(this.pitch + clamp(dp * Math.min(1, rate * DT), -mt, mt), -1.3, 1.3);
    c.yaw = this.yaw; c.pitch = this.pitch;

    // ── Move ──
    let wx = 0, wz = 0, sprint = false;
    const retreating = now < this.retreatUntil;
    if (engaged && !retreating) {
      const q = tgt!.s, ux = (q.x - s.x) / (dist || 1), uz = (q.z - s.z) / (dist || 1);
      const ideal = w.cls === 'Shotgun' ? 4 : w.cls === 'Compact' ? 9 : w.cls === 'Marksman' ? 40 : w.cls === 'Sidearm' ? 9 : 19;
      if (now > this.strafeAt) { this.strafeAt = now + rng.range(0.35, 1.05); this.strafe = rng.chance(0.5) ? 1 : -1; if (rng.chance(0.16)) this.strafe = 0; if (dist > 14 && rng.chance(0.2)) this.crouchUntil = now + rng.range(0.6, 1.6); }
      const push = prim.cls === 'Shotgun' && dist > 15 ? (this.strafe >= 0 ? 0.9 : -0.3) : clamp((dist - ideal) / 10, -0.7, 0.9); wx = ux * push + uz * this.strafe * 0.9; wz = uz * push - ux * this.strafe * 0.9;
      if (w.cls === 'Marksman' && s.ads > 0.5) { wx *= 0.25; wz *= 0.25; }
      const px = s.x + wx * 0.7, pz = s.z + wz * 0.7;
      if (sim.world.blocked(px, pz, s.y + MOVE.step + 0.05, s.y + 1.6, 0.34) || sim.world.groundHeight(px, pz, s.y + 0.5) < s.y - 0.7) { this.strafe = -this.strafe || 1; wx = -wx * 0.4; wz = -wz * 0.4; }
    } else if (this.path && this.pi < this.path.length) {
      const nav = sim.nav;
      if (slice || this.steer < 0) {
        while (this.pi < this.path.length - 1 && Math.hypot(nav.x[this.path[this.pi]!]! - s.x, nav.z[this.path[this.pi]!]! - s.z) < 0.75) this.pi++;
        this.steer = this.path[this.pi]!;
        for (let k = Math.min(this.path.length - 1, this.pi + 9); k > this.pi; k--) if (nav.straight(s.x, s.y, s.z, this.path[k]!)) { this.steer = this.path[k]!; this.pi = k; break; }
      }
      const n = this.steer, dx = nav.x[n]! - s.x, dz = nav.z[n]! - s.z, d = Math.hypot(dx, dz);
      if (d > 0.3) { wx = dx / d; wz = dz / d; } else if (this.pi >= this.path.length - 1) { this.path = null; this.arrive(sim); }
      const cold = !this.contact || now - this.contact.t > 3 || Math.hypot(this.contact.x - s.x, this.contact.z - s.z) > 24;
      sprint = (cold && this.state !== 'Push Threat') || retreating || now - me.protectUntil < 0;
      if (nav.y[n]! - s.y > 0.55 && d < 1.5) c.buttons |= sim.tick % 14 < 7 ? BTN.JUMP : 0;
      // Unstick
      if (sim.tick % 45 === me.id % 45) {
        if (Math.hypot(s.x - this.lx, s.z - this.lz) < 0.5) { this.stuckT++; this.jumpAt = now + 0.35; if (this.stuckT > 2) { this.goalUntil = 0; this.path = null; this.stuckT = 0; this.last = null; } } else this.stuckT = 0;
        this.lx = s.x; this.lz = s.z;
      }
      if (now < this.jumpAt) { c.buttons |= sim.tick % 10 < 5 ? BTN.JUMP : 0; const t = wx; wx += wz * 0.5 * this.strafe; wz -= t * 0.5 * this.strafe; }
    } else if (this.state === 'Hold Angle' && this.last && now - this.last.t < 6) this.crouchUntil = Math.max(this.crouchUntil, now + 0.1);
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw); c.mz = wx * sy + wz * cy; c.mx = wx * cy - wz * sy;
    const l = Math.hypot(c.mx, c.mz); if (l > 1) { c.mx /= l; c.mz /= l; }
    if (sprint && c.mz > 0.6) c.buttons |= BTN.SPRINT;
    if (now < this.crouchUntil && !sprint) c.buttons |= BTN.CROUCH;

    // ── Weapon ──
    const ammo = s.slot === 0 ? s.ammo0 : s.ammo1;
    c.slot = s.slot;
    if (engaged && s.slot === 0 && s.ammo0 === 0 && s.ammo1 > 0 && dist < 22) c.slot = 1; else if (!engaged && s.slot === 1 && now - this.seenAt > 1.2) c.slot = 0;
    if (prim.cls === 'Shotgun' && engaged) { if (s.slot === 0 && dist > 15 && s.ammo1 > 0) c.slot = 1; else if (s.slot === 1 && dist < 9 && s.ammo0 > 0) c.slot = 0; }
    if (s.res0 === 0 && s.ammo0 === 0) c.slot = 1;
    if (engaged && settled) {
      if (dist > (w.cls === 'Shotgun' ? 6 : w.cls === 'Compact' ? 9 : 7) || w.cls === 'Marksman') c.buttons |= BTN.ADS;
      const dirY = wrapAngle(yawTo(tgt!.s.x - s.x, tgt!.s.z - s.z) - (s.yaw + s.recY)), off = Math.abs(dirY), tol = Math.atan2(0.42, dist) * 1.3 + 0.012;
      const adsOk = !(c.buttons & BTN.ADS) || s.ads > (w.cls === 'Marksman' ? 0.97 : 0.55);
      if (off < tol && adsOk && now > this.pauseUntil) this.fireLag += DT; else this.fireLag = 0;
      if (this.fireLag > 0.03) {
        if (w.mode === 'auto') c.buttons |= BTN.FIRE;
        else if (sim.tick >= this.semiGate) { c.buttons |= BTN.FIRE; this.semiGate = sim.tick + Math.max(3, Math.round((60 / w.rpm) * 60 * (1.1 + rng.next() * 0.45 + dist * 0.008))); }
      }
      if (s.shots !== this.shotsSeen) {
        this.shotsSeen = s.shots; this.burst++;
        const lim = (dist < 10 ? 14 : dist < 22 ? 7 : 4) * this.k.burst * (w.cls === 'Support' ? 1.9 : 1);
        if (w.mode === 'auto' && this.burst > lim) { this.burst = 0; this.pauseUntil = now + this.k.pause * rng.range(0.6, 1.3) * (dist < 10 ? 0.5 : 1); }
      }
      if (dist < 1.8 && rng.chance(0.04)) c.buttons |= BTN.MELEE;
    } else {
      if (ammo < w.mag * 0.45 && now - this.seenAt > 1.1 && s.ws === WS.IDLE) c.buttons |= BTN.RELOAD;
      if (this.state === 'Hold Angle' || (this.contact && now - this.contact.t < 1.2 && !sprint)) c.buttons |= BTN.ADS;
      if (s.slot === 0 && prim.shellReload && s.ammo0 < 4 && s.ws === WS.IDLE) c.buttons |= BTN.RELOAD;
    }
    if (this.nade) {
      if (engaged && dist < 9) this.nade = null;
      else if (now < this.nade.until) { if (Math.abs(wrapAngle(this.nade.yaw - this.yaw)) < 0.08 || s.ws === WS.THROW_L || s.ws === WS.THROW_T) c.buttons |= now < this.nade.until - 0.35 ? this.nade.btn : 0; } else this.nade = null;
    }
    if (this.sup) {
      c.support = this.sup.tier;
      if (engaged || now > this.sup.until) { this.sup = null; this.supAt = now + 3; }
      else if (Math.abs(wrapAngle(yawTo(this.sup.x - s.x, this.sup.z - s.z) - this.yaw)) < 0.05 && Math.abs(pitchTo(this.sup.x - s.x, this.sup.y - s.y - eyeHeight(s), this.sup.z - s.z) - this.pitch) < 0.05) { if (aimSupport(sim.world, s).ok) c.buttons |= BTN.DEPLOY; this.sup = null; this.supAt = now + 6; }
    }
    if (this.instant >= 0) { c.support = this.instant; c.buttons |= BTN.DEPLOY; this.instant = -1; }
    return c;
  }
  private scanYaw = 0; private instant = -1;

  private arrive(sim: MatchSim) {
    const now = sim.time;
    if (this.state === 'Push Threat' || this.state === 'Seek Contact') { this.contact = null; this.last = null; this.goalUntil = now + this.rng.range(0.3, 1); return; }
    if (now < this.retreatUntil) { this.crouchUntil = this.retreatUntil; return; }
    const cls = this.p.kit.weapons[0].cls, hold = cls === 'Marksman' ? this.rng.range(5, 10) : cls === 'Support' ? this.rng.range(3, 7) : this.goal?.kind === 'flank' ? this.rng.range(0.2, 1) : this.rng.range(0.8, 3);
    this.state = 'Hold Angle'; this.goalUntil = now + hold; if (this.rng.chance(0.3)) this.crouchUntil = now + hold;
  }

  private considerNade(sim: MatchSim, engaged: boolean) {
    const p = this.p, s = p.s, now = sim.time;
    if (this.nade || this.sup || now < this.nadeAt || engaged || s.ws !== WS.IDLE) return;
    const c = this.last && now - this.last.t < 4 ? this.last : this.contact && now - this.contact.t < 1.6 && this.contact.w >= 1 ? this.contact : null; if (!c) return;
    const d = Math.hypot(c.x - s.x, c.z - s.z); if (d < 8 || d > 27) return;
    this.nadeAt = now + 2.2; if (!this.rng.chance(this.k.nade * 0.55)) return;
    const useL = s.lethal > 0 && (s.tactical === 0 || this.rng.chance(0.55)), id = useL ? p.kit.lethal : p.kit.tactical; if (!useL && s.tactical === 0) return;
    if (id === 'mine') { if (d > 16) return; this.nade = { yaw: yawTo(c.x - s.x, c.z - s.z), pitch: 0.5, until: now + 0.8, btn: BTN.LETHAL }; return; }
    const q = EQUIPMENT[id];
    if (q.kind === 'lethal') for (const m of sim.players) if (m !== p && m.team === p.team && m.alive && Math.hypot(m.s.x - c.x, m.s.z - c.z) < q.radius + 1) return;
    // Ballistic solve over launch elevation; prefer the flat arc.
    let best = -1, be = 9; const h0 = eyeHeight(s) + s.y - c.y;
    for (let up = -0.1; up < 0.85; up += 0.05) { const vh = Math.cos(up) * q.speed, vy = Math.sin(up) * q.speed + q.lob, t = (vy + Math.sqrt(Math.max(0, vy * vy + 2 * q.gravity * h0))) / q.gravity, e = Math.abs(vh * t + (q.bounce ? 2 : 0) - d); if (e < be) { be = e; best = up; } }
    if (be > 3) return;
    const ey = s.y + eyeHeight(s), yaw = yawTo(c.x - s.x, c.z - s.z);
    if (!sim.world.los(s.x, ey, s.z, s.x + Math.sin(yaw) * 4, ey + Math.tan(best) * 4, s.z + Math.cos(yaw) * 4)) return;
    this.nade = { yaw, pitch: -best, until: now + 1.1 + (id === 'frag' ? 0.8 : 0), btn: useL ? BTN.LETHAL : BTN.TACTICAL };
  }

  private considerSupport(sim: MatchSim, engaged: boolean) {
    const p = this.p, now = sim.time; if (engaged || now < this.supAt || this.sup || this.nade) return;
    for (let i = 2; i >= 0; i--) {
      if (!p.ready[i]) continue;
      const def = SUPPORTS[p.kit.loadout.supports[i as 0 | 1 | 2]];
      if (i === 2 && sim.tier8Until[p.team] > now) continue;
      if (!def.targeted) { this.instant = i; this.state = 'Use Support'; this.supAt = now + 4; return; }
      const c = this.contact && now - this.contact.t < 6 ? this.contact : this.last; if (!c || now - c.t > 8) continue;
      const s = p.s, d = Math.hypot(c.x - s.x, c.z - s.z); if (d < 13 || !sim.world.skyAbove(c.x, c.y, c.z) || !sim.world.los(s.x, s.y + eyeHeight(s), s.z, c.x, c.y + 0.25, c.z)) continue;
      this.sup = { x: c.x, y: c.y, z: c.z, tier: i, until: now + 2 }; this.state = 'Use Support'; return;
    }
  }
}
