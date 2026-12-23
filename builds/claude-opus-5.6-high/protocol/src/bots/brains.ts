import { DT, RULES, TICK_RATE } from '../content/rules';
import { UTILITY, WEAPONS, type ItemId, type UtilityId, type WeaponId } from '../content/weapons';
import { callout } from '../map/annex';
import { BTN, type Cmd, type Difficulty, type RadioOrder, type SoundKind } from '../protocol/types';
import { activeDef, activeGun, bestSlot } from '../sim/arms';
import { eyeHeight, speedOf } from '../sim/body';
import { clamp, DEG, dist2, dist3, pitchTo, Rng, wrapAngle, yawTo, type V3 } from '../sim/math';
import { launch, predict } from '../sim/nades';
import type { Player } from '../sim/player';
import type { Room } from '../sim/room';
import { HIDE, HOLD, LANES, NADES, PLANT, POST, RETAKE, STAGE, type Site, type Spot } from './tactics';

interface Skill { react: number; err: number; turn: number; recoil: number; head: number; hear: number; burst: number; stopFirst: number; util: number; memory: number }
export const SKILL: Record<Difficulty, Skill> = {
  recruit: { react: 0.56, err: 3.1, turn: 7, recoil: 0.3, head: 0.08, hear: 0.6, burst: 0.7, stopFirst: 0.55, util: 0.45, memory: 3 },
  regular: { react: 0.37, err: 1.75, turn: 10.5, recoil: 0.58, head: 0.24, hear: 0.85, burst: 1, stopFirst: 0.85, util: 0.75, memory: 5 },
  veteran: { react: 0.25, err: 0.95, turn: 15, recoil: 0.82, head: 0.45, hear: 1, burst: 1.1, stopFirst: 1, util: 1, memory: 7 },
};

/** A shared, possibly wrong belief about an enemy. */
interface Contact { who: number; x: number; y: number; z: number; tick: number; err: number; seen: boolean }
type Mode = 'default' | 'stage' | 'go' | 'post' | 'hold' | 'retake' | 'save' | 'follow';

interface Mind {
  squad: 0 | 1; site: Site; plan: 'rush' | 'execute' | 'split' | 'default' | 'fake'; mode: Mode; goAt: number; contacts: Map<number, Contact>;
  lastCall: number; calls: Map<string, number>; utilUsed: Set<string>; retakeAt: number; orderBy: number; feinted: boolean; holdOrder: boolean;
}
interface Bot {
  id: number; role: string; lane: number; spot: Spot | null; spotUntil: number;
  goal: V3 | null; path: V3[]; pi: number; repath: number; stuckT: number; lastX: number; lastZ: number; jump: number;
  target: number; since: number; lost: number; visN: number; vis: Map<number, number>;
  yaw: number; pitch: number; ex: number; ey: number; vy: number; vp: number; headshot: boolean;
  burst: number; pause: number; strafe: number; strafeT: number; crouch: boolean;
  look: V3 | null; lookT: number; thinkOff: number; use: boolean; walk: boolean;
  nade: { slot: number; yaw: number; pitch: number; t: number } | null; nadeCool: number; hurtFrom: { yaw: number; until: number } | null; slot: number;
}

export class Brains {
  private bots = new Map<number, Bot>();
  minds: [Mind, Mind];
  private rng: Rng;
  constructor(private room: Room) { this.rng = new Rng(room.opts.seed ^ 0x9e3779b9); this.minds = [this.mind(0), this.mind(1)]; }
  private mind(squad: 0 | 1): Mind { return { squad, site: 'A', plan: 'execute', mode: 'default', goAt: 0, contacts: new Map(), lastCall: -999, calls: new Map(), utilUsed: new Set(), retakeAt: 0, orderBy: -1, feinted: false, holdOrder: false }; }
  private skill(p: Player): Skill {
    // Teammates always play at least at regular level; difficulty tunes the opposition.
    const hostSquad = this.room.clients.size ? this.room.players[[...this.room.clients.keys()][0]].squad : -1;
    return p.squad === hostSquad ? SKILL.regular : SKILL[this.room.opts.difficulty];
  }
  private bot(p: Player): Bot {
    let b = this.bots.get(p.id);
    if (!b) { b = { id: p.id, role: '', lane: 0, spot: null, spotUntil: 0, goal: null, path: [], pi: 0, repath: 0, stuckT: 0, lastX: 0, lastZ: 0, jump: 0, target: -1, since: 0, lost: 0, visN: 0, vis: new Map(), yaw: p.body.yaw, pitch: 0, ex: 0, ey: 0, vy: 0, vp: 0, headshot: false, burst: 0, pause: 0, strafe: 0, strafeT: 0, crouch: false, look: null, lookT: 0, thinkOff: p.id, use: false, walk: false, nade: null, nadeCool: 0, hurtFrom: null, slot: -1 }; this.bots.set(p.id, b); }
    return b;
  }
  private side(m: Mind) { return m.squad === this.room.attackSquad ? 'attack' : 'defend'; }
  private crew(m: Mind) { return this.room.living(m.squad).filter((p) => p.bot); }

  // ---------------------------------------------------------------- economy
  onBuy() {
    const r = this.room;
    for (const m of this.minds) {
      const atk = this.side(m) === 'attack';
      m.contacts.clear(); m.calls.clear(); m.utilUsed.clear(); m.feinted = false; m.orderBy = -1; m.holdOrder = false;
      const crew = r.squadPlayers(m.squad).filter((p) => p.bot);
      for (const p of crew) { const b = this.bot(p); Object.assign(b, { spot: null, goal: null, path: [], pi: 0, target: -1, vis: new Map(), nade: null, use: false, hurtFrom: null, yaw: p.body.yaw, pitch: 0, burst: 0, slot: -1, nadeCool: 0, spotUntil: 0 }); }
      this.planRound(m, crew, atk);
      const avg = crew.reduce((n, p) => n + p.money, 0) / Math.max(1, crew.length);
      const pistol = avg < 1000 && r.score[0] + r.score[1] === 0 || avg <= 800;
      const style = pistol ? 'pistol' : avg >= 3900 ? 'full' : avg >= 2500 && this.rng.chance(0.65) ? 'force' : 'save';
      for (const p of crew) this.shop(p, style, atk);
    }
  }
  private shop(p: Player, style: string, atk: boolean) {
    const r = this.room, buy = (...items: ItemId[]) => { for (const i of items) if (!r.buy(p, i)) return true; return false; };
    const rng = this.rng, b = this.bot(p);
    if (style === 'pistol') { rng.pick([() => buy('vest'), () => buy('veil') && buy('flash'), () => buy('rook'), () => { if (!atk) buy('kit'); return buy('flash'); }])(); return; }
    if (style === 'save' && !p.arms.primary) { if (p.money > 2600) buy('needle', 'rook'); if (p.money > 3000) buy('vest'); return; }
    if (!p.arms.primary) {
      const rifles: WeaponId[] = atk ? ['krait', 'aster', 'krait', 'lumen'] : ['aster', 'aster', 'lumen', 'krait'];
      if (style === 'full') {
        if (b.role === 'anchor' && rng.chance(0.3) && p.money > 5900) buy('longglass');
        else if (rng.chance(0.1) && p.money > 4600) buy('sable'); else if (rng.chance(0.06) && p.money > 5200) buy('atlas');
        else if (p.money >= 3700) buy(rng.pick(rifles), 'lumen'); else buy('vectora', 'kite');
      } else if (style === 'force') buy(rng.pick<WeaponId>(['kite', 'vectora', 'rampart', 'kite']), 'kite');
    }
    if (p.arms.primary || style !== 'save') { if (!buy('helmet')) buy('vest'); }
    if (!atk && p.money > 700 && !p.kit) buy('kit');
    const want: UtilityId[] = rng.shuffle(['veil', 'flash', 'flash', 'frag', 'thermite', 'pulse']);
    for (const u of want) if (p.money > UTILITY[u].price + (style === 'full' ? 0 : 900) && p.arms.util.length < 4) buy(u);
  }

  // ---------------------------------------------------------------- team planning
  private planRound(m: Mind, crew: Player[], atk: boolean) {
    const rng = this.rng, r = this.room;
    if (atk) {
      const last = r.log.filter((l) => l.vault).slice(-1)[0];
      m.site = last && last.squad === m.squad ? (rng.chance(0.6) ? (last.vault as Site) : last.vault === 'A' ? 'B' : 'A') : rng.pick(['A', 'B'] as const);
      m.plan = rng.pick(['rush', 'execute', 'execute', 'split', 'split', 'default', 'default', 'fake'] as const);
      m.mode = 'stage'; m.goAt = m.plan === 'rush' ? 2 : m.plan === 'execute' ? rng.range(16, 24) : m.plan === 'split' ? rng.range(20, 30) : rng.range(30, 46);
      const roles = ['entry', 'trade', 'support', 'support', 'lurk'];
      const order = [...crew].sort((a, b) => Number(a.spike) - Number(b.spike));
      order.forEach((p, i) => {
        const b = this.bot(p); b.role = p.spike ? 'support' : roles[i]; b.lane = 0;
        if (m.plan === 'split') b.lane = i % 2 === 1 && !p.spike ? (m.site === 'A' ? 1 : 2) : 0;
        else if (m.plan === 'default' || m.plan === 'fake') b.lane = p.spike ? 0 : i;
        else if (m.plan === 'execute' && i === 1) b.lane = 1;
      });
    } else {
      m.mode = 'hold';
      const setup = rng.pick([['A', 'A', 'M', 'B', 'B'], ['A', 'A', 'M', 'B', 'B'], ['A', 'B', 'M', 'B', 'A'], ['A', 'A', 'A', 'B', 'B'], ['B', 'B', 'B', 'A', 'A']] as const);
      const used = new Set<Spot>();
      rng.shuffle([...crew]).forEach((p, i) => { const b = this.bot(p); b.role = i === 2 ? 'rotator' : 'anchor'; const area = setup[i % 5]; b.lane = area === 'A' ? 0 : area === 'B' ? 1 : 2; b.spot = this.pickSpot(HOLD[area], used); b.spotUntil = rng.range(20, 45); });
    }
  }
  private pickSpot(list: Spot[], used: Set<Spot>): Spot { const free = list.filter((s) => !used.has(s)); const s = this.rng.pick(free.length ? free : list); used.add(s); return s; }
  onLive() { for (const m of this.minds) if (this.side(m) === 'attack') { const c = this.crew(m)[0]; if (c) this.say(m, c, m.plan === 'rush' ? `Straight through ${m.site}. Keep moving.` : m.plan === 'split' ? `Splitting onto ${m.site}, two lanes.` : m.plan === 'execute' ? `Setting up for ${m.site}.` : 'Spread out, take space, listen.', 'plan'); } }

  order(p: Player, o: RadioOrder) {
    const m = this.minds[p.squad], r = this.room, atk = this.side(m) === 'attack', crew = this.crew(m), first = crew[0];
    const ack = (t: string) => { if (first) this.say(m, first, t, 'ack', 0.5); };
    const text: Record<RadioOrder, string> = { goA: 'Go A.', goB: 'Go B.', hold: 'Hold here.', follow: 'On me.', spread: 'Spread out.', needhelp: 'Need backup.', save: 'Save your gear.', drop: 'Can someone drop a rifle?', fallback: 'Fall back.', nice: 'Good work.' };
    for (const q of r.squadPlayers(p.squad)) r.emitTo(q.id, { t: 'say', id: p.id, text: text[o], team: true });
    if (!p.alive && o !== 'nice') return;
    if (o === 'drop') {
      if (r.phase !== 'buy') { ack('Buy phase is over.'); return; }
      const rich = crew.filter((q) => q.money >= WEAPONS.aster.price).sort((a, b) => b.money - a.money)[0];
      if (!rich) { ack('No spare credits this round.'); return; }
      rich.money -= WEAPONS.aster.price; rich.spent += WEAPONS.aster.price;
      const keep = { x: rich.body.x, z: rich.body.z }; rich.body.x = p.body.x; rich.body.z = p.body.z;
      r.spawnDrop(rich, { id: 'aster', mag: 30, reserve: 90 }, 0); rich.body.x = keep.x; rich.body.z = keep.z;
      this.say(m, rich, 'Aster at your feet.', 'ack', 0); return;
    }
    if (o === 'nice') { ack(this.rng.pick(['Copy that.', 'Good round.', 'Same again.'])); return; }
    m.orderBy = p.id; m.holdOrder = o === 'hold';
    if (o === 'follow') { m.mode = 'follow'; ack('With you.'); } else if (o === 'goA' || o === 'goB') {
      const site: Site = o === 'goA' ? 'A' : 'B';
      if (atk) { m.site = site; m.mode = r.phase === 'live' ? 'go' : 'stage'; m.goAt = 3; m.plan = 'rush'; for (const q of crew) { const b = this.bot(q); b.lane = b.role === 'trade' ? 1 : 0; b.goal = null; b.path = []; } } else {
        const used = new Set<Spot>(); crew.slice(0, 3).forEach((q) => { const b = this.bot(q); b.lane = site === 'A' ? 0 : 1; b.spot = this.pickSpot(HOLD[site], used); b.goal = null; });
      }
      ack(`Moving on ${site}.`);
    } else if (o === 'needhelp') { const near = crew.sort((a, b) => dist2(a.body, p.body) - dist2(b.body, p.body)).slice(0, 2); for (const q of near) { const b = this.bot(q); b.spot = { p: { ...p.body }, look: { x: p.body.x + Math.sin(p.body.yaw) * 8, y: p.body.y + 1.4, z: p.body.z + Math.cos(p.body.yaw) * 8 } }; b.spotUntil = 25; b.goal = null; } ack('On my way.'); } else if (o === 'save') { m.mode = 'save'; ack('Saving.'); } else if (o === 'fallback' || o === 'hold') { if (atk) { m.mode = 'stage'; m.goAt = 999; } else { m.mode = 'hold'; } ack('Holding.'); } else if (o === 'spread') { if (atk) { m.mode = 'stage'; m.plan = 'default'; m.goAt = 40; crew.forEach((q, i) => { this.bot(q).lane = i; }); } ack('Spreading.'); }
  }

  /** Radio line, rate limited per topic. */
  private say(m: Mind, p: Player, text: string, topic: string, gap = 7) {
    const now = this.room.tick / TICK_RATE; if (now - (m.calls.get(topic) ?? -99) < gap || now - m.lastCall < 0.8 && topic !== 'ack') return;
    m.calls.set(topic, now); m.lastCall = now;
    for (const q of this.room.squadPlayers(m.squad)) this.room.emitTo(q.id, { t: 'say', id: p.id, text, team: true });
  }

  // ---------------------------------------------------------------- senses
  hear(src: Player, x: number, y: number, z: number, radius: number, k: SoundKind | 'shot') {
    const r = this.room; if (src.dummy) return;
    const m = this.minds[1 - src.squad];
    for (const p of r.living(m.squad)) {
      if (!p.bot) continue; const d = Math.hypot(p.body.x - x, p.body.z - z, (p.body.y - y) * 1.5), sk = this.skill(p);
      if (d > radius * sk.hear) continue;
      const old = m.contacts.get(src.id); if (old && old.seen && r.tick - old.tick < 40) continue;
      const err = 0.8 + d * (k === 'shot' ? 0.1 : 0.16);
      m.contacts.set(src.id, { who: src.id, x: x + this.rng.gauss() * err, y, z: z + this.rng.gauss() * err, tick: r.tick, err, seen: false });
      if (k !== 'shot' && this.rng.chance(0.08)) this.say(m, p, `Heard ${this.count(m, x, z)} near ${callout(r.map, { x, y, z })}.`, 'heard' + callout(r.map, { x, y, z }), 9);
      return;
    }
  }
  private count(m: Mind, x: number, z: number) { let n = 0; for (const c of m.contacts.values()) if (this.room.tick - c.tick < 200 && Math.hypot(c.x - x, c.z - z) < 10) n++; return n > 2 ? 'several' : n === 2 ? 'two' : 'one'; }
  onHurt(v: Player, by: Player) {
    if (!v.bot || v.squad === by.squad) return; const b = this.bot(v);
    b.hurtFrom = { yaw: yawTo(v.body, by.body) + this.rng.gauss() * 0.25, until: this.room.tick + 60 };
    if (v.act === "" ) b.use = false;
  }
  onKill(v: Player, by: Player | null) {
    const m = this.minds[v.squad]; const mate = this.crew(m)[0];
    if (by && by.squad !== v.squad) { this.minds[by.squad].contacts.delete(v.id); if (mate && m.contacts.has(by.id)) this.say(m, mate, `Lost ${v.bot ? v.name : 'you'}, ${callout(this.room.map, v.body)}.`, 'down', 3); }
  }
  onThrow(_p: Player, _k: UtilityId) { /* throw sounds already reach bots through hear() */ }
  onBlind(p: Player, dur: number) { if (p.bot && dur > 0.8) { const b = this.bot(p); b.target = -1; b.vis.clear(); } }
  onPulse(squad: 0 | 1, x: number, z: number, wedges: number[]) {
    const m = this.minds[squad]; const c = this.crew(m)[0]; if (c && wedges.length) this.say(m, c, `Pulse: movement near ${callout(this.room.map, { x, y: 0, z })}.`, 'pulse', 2);
    wedges.forEach((w, i) => m.contacts.set(-1 - i, { who: -1 - i, x: x + Math.sin((w * Math.PI) / 4) * 6, y: 0, z: z + Math.cos((w * Math.PI) / 4) * 6, tick: this.room.tick, err: 4, seen: false }));
  }
  onArmed(v: Site) {
    for (const m of this.minds) {
      const atk = this.side(m) === 'attack'; m.site = v; const crew = this.crew(m); const used = new Set<Spot>();
      if (atk) { m.mode = 'post'; for (const p of crew) { const b = this.bot(p); b.spot = this.pickSpot([...POST[v]].sort((a, c) => dist2(a.p, p.body) - dist2(c.p, p.body)).slice(0, 4), used); b.goal = null; } if (crew[0]) this.say(m, crew[0], 'Armed. Take your angles.', 'armed', 1); } else {
        const foes = this.room.living((1 - m.squad) as 0 | 1).length;
        m.mode = crew.length && foes - this.room.living(m.squad).length >= 3 ? 'save' : 'retake'; m.retakeAt = this.room.tick + TICK_RATE * 9;
        for (const p of crew) { const b = this.bot(p); b.goal = null; b.spot = null; }
        if (crew[0]) this.say(m, crew[0], m.mode === 'save' ? 'Not winnable. Keep your guns.' : `Regroup and retake ${v}.`, 'armed', 1);
      }
    }
  }

  /** Vision pass, staggered per bot at ~16 Hz. */
  private look(p: Player, b: Bot) {
    const r = this.room, sk = this.skill(p), m = this.minds[p.squad], e = r.eye(p);
    if (p.blind > 0.35) { b.vis.clear(); b.target = -1; return; }
    const fx = Math.sin(p.body.yaw), fz = Math.cos(p.body.yaw);
    let best = -1, bs = -Infinity;
    for (const t of r.players) {
      if (t.squad === p.squad) continue;
      if (!t.alive) { b.vis.delete(t.id); continue; }
      const dx = t.body.x - e.x, dz = t.body.z - e.z, L = Math.hypot(dx, dz) || 1, dot = (dx * fx + dz * fz) / L;
      const n = dot > (b.vis.has(t.id) ? 0.3 : 0.5) || L < 1.6 ? r.sees(e.x, e.y, e.z, t) : 0;
      if (!n) { b.vis.delete(t.id); continue; }
      if (!b.vis.has(t.id)) b.vis.set(t.id, r.tick);
      const held = (r.tick - b.vis.get(t.id)!) * DT;
      // reaction is slower for peripheral, distant or unexpected contacts and faster when already watching the spot
      const old = m.contacts.get(t.id), expected = old && r.tick - old.tick < TICK_RATE * 3 ? 0.75 : 1;
      const need = sk.react * expected * (dot > 0.95 ? 0.8 : dot > 0.8 ? 1 : 1.35) * (1 + Math.max(0, L - 22) * 0.015) * (n === 1 ? 1.25 : 1);
      if (held < need) continue;
      m.contacts.set(t.id, { who: t.id, x: t.body.x, y: t.body.y, z: t.body.z, tick: r.tick, err: 0, seen: true });
      const score = -L + (t.id === b.target ? 6 : 0) + dot * 4; if (score > bs) { bs = score; best = t.id; }
    }
    if (best >= 0) {
      if (best !== b.target) {
        b.target = best; b.since = r.tick; b.headshot = this.rng.chance(sk.head); b.burst = 0; b.pause = 0;
        const z = callout(r.map, r.players[best].body), n = this.seenCount(m); this.say(m, p, n > 1 ? `${n === 2 ? 'Two' : n === 3 ? 'Three' : 'Many'} at ${z}!` : `Contact, ${z}.`, 'c' + z, 6);
      }
      b.lost = 0;
    } else if (b.target >= 0) { b.lost += 4; if (b.lost > 44) b.target = -1; }
  }
  private seenCount(m: Mind) { let n = 0; for (const c of m.contacts.values()) if (c.seen && this.room.tick - c.tick < 150) n++; return n; }
  private near(m: Mind, x: number, z: number, rad: number, age: number) { let n = 0; for (const c of m.contacts.values()) if (this.room.tick - c.tick < age * TICK_RATE && Math.hypot(c.x - x, c.z - z) < rad) n++; return n; }

  // ---------------------------------------------------------------- team logic, 4 Hz
  update() {
    const r = this.room;
    if (r.tick % 16 || (r.phase !== 'live' && r.phase !== 'armed')) return;
    const elapsed = r.phase === 'live' ? RULES.roundTime - r.timer : 0;
    for (const m of this.minds) {
      const crew = this.crew(m); if (!crew.length) continue;
      if (this.side(m) === 'attack') {
        if (m.mode === 'stage' && r.phase === 'live') {
          const left = r.timer;
          const staged = crew.filter((p) => { const b = this.bot(p); return b.spot && dist2(p.body, b.spot.p) < 3; }).length;
          if (m.plan === 'fake' && elapsed > m.goAt - 10 && !m.feinted) { m.feinted = true; m.site = m.site === 'A' ? 'B' : 'A'; crew.forEach((p, i) => { const b = this.bot(p); b.lane = i === 0 ? 1 : 0; b.goal = null; b.spot = null; }); this.say(m, crew[0], `They bought it. Swing ${m.site}.`, 'plan', 1); m.goAt = elapsed + 14; }
          const contactCollapse = this.seenCount(m) >= 2 && elapsed > 12 && m.plan !== 'default';
          if ((elapsed > m.goAt && (staged >= crew.length - 1 || elapsed > m.goAt + 8)) || (left < 42 && m.goAt < 900) || left < 30 || (contactCollapse && staged >= 2)) { m.mode = 'go'; crew.forEach((p) => { const b = this.bot(p); b.goal = null; b.spot = null; if (m.plan === 'default') b.lane = b.role === 'lurk' ? 2 : b.role === 'trade' ? 1 : 0; }); this.say(m, crew[0], `Go ${m.site}, go.`, 'go', 5); }
          // mutual collapse: if the opposite vault is empty, take it
          if (m.plan === 'default' && elapsed > m.goAt - 2) { const a = this.near(m, -24, 12, 14, 8), c = this.near(m, 25, 12, 14, 8); if (a !== c) m.site = a > c ? 'B' : 'A'; }
        }
        if (m.mode === 'follow' && r.timer < 26 && !r.players[m.orderBy]?.alive) m.mode = 'go';
      } else if (r.phase === 'live') {
        if (m.mode === 'save') continue;
        const a = this.near(m, -25, 6, 17, 6), c = this.near(m, 27, 4, 17, 6);
        const spike = r.spike.state === 'dropped' && r.spike.seenByDef ? r.spike : null;
        const need = a >= 2 && a > c ? 'A' : c >= 2 && c > a ? 'B' : null;
        if (need && !m.holdOrder) {
          const lane = need === 'A' ? 0 : 1; const there = crew.filter((p) => this.bot(p).lane === lane).length;
          const movers = crew.filter((p) => { const b = this.bot(p); return b.lane !== lane && b.target < 0; }).sort((x, y) => Number(this.bot(y).role === 'rotator') - Number(this.bot(x).role === 'rotator') || dist2(x.body, HOLD[need][0].p) - dist2(y.body, HOLD[need][0].p));
          const cnt = Math.max(a, c) >= 3 ? 3 : 1;
          if (there < 2 + cnt && movers.length) { const used = new Set(crew.map((p) => this.bot(p).spot!)); for (const p of movers.slice(0, Math.max(0, 2 + cnt - there))) { const b = this.bot(p); b.lane = lane; b.spot = this.pickSpot(HOLD[need], used); b.spotUntil = elapsed + 25; b.goal = null; this.say(m, p, `Rotating ${need}.`, 'rot', 6); } }
        }
        for (const p of crew) { const b = this.bot(p); if (elapsed > b.spotUntil && b.target < 0) { const used = new Set(crew.map((q) => this.bot(q).spot!)); b.spot = this.pickSpot(HOLD[b.lane === 0 ? 'A' : b.lane === 1 ? 'B' : 'M'], used); b.spotUntil = elapsed + this.rng.range(16, 35); b.goal = null; } }
        void spike;
      }
    }
  }

  // ---------------------------------------------------------------- individual logic
  private go(p: Player, b: Bot, goal: V3, why = 0) {
    if (b.goal && dist3(b.goal, goal) < 0.6 && b.path.length && this.room.tick < b.repath) return;
    b.goal = { ...goal }; b.pi = 0; b.repath = this.room.tick + 320 + why + (p.id * 13) % 60;
    const fires = this.room.fires;
    const nav = this.room.nav; const hot = new Set<number>(); for (const f of fires) for (const c of f.cells) hot.add(c);
    b.path = nav.route(p.body, goal, hot.size ? (n) => (hot.has(n) ? 25 : 0) : undefined) ?? [];
  }
  private at(p: Player, v: V3, r = 0.7) { return dist2(p.body, v) < r && Math.abs(p.body.y - v.y) < 1; }

  private think(p: Player, b: Bot) {
    const r = this.room, m = this.minds[p.squad], atk = this.side(m) === 'attack', live = r.phase === 'live' || r.phase === 'armed';
    b.use = false; b.walk = false; b.crouch = false;
    if (!live) { return; }
    const s = r.spike;
    // retrieve a dropped Spike
    if (atk && s.state === 'dropped') {
      const near = this.crew(m).sort((x, y) => dist2(x.body, s) - dist2(y.body, s))[0];
      if (near?.id === p.id && b.target < 0) { this.go(p, b, s); b.look = null; this.say(m, p, 'Picking up the Cipher.', 'pick', 12); return; }
    }
    if (atk) {
      if (m.mode === 'follow') { const l = r.players[m.orderBy]; if (l?.alive) { if (dist2(l.body, p.body) > 3.5 + p.id % 3) this.go(p, b, { x: l.body.x, y: l.body.y, z: l.body.z }); else { b.path = []; b.look = { x: l.body.x + Math.sin(l.body.yaw) * 10, y: l.body.y + 1.4, z: l.body.z + Math.cos(l.body.yaw) * 10 }; } if (p.spike && this.inVault(p) && b.target < 0) this.arm(p, b, m); return; } m.mode = 'go'; }
      if (m.mode === 'stage') {
        const lane = m.plan === 'default' || m.plan === 'fake' ? [LANES.A[0], LANES.B[0], LANES[m.site][1], LANES[m.site][0], LANES.A[2]][b.lane % 5] : LANES[m.site][b.lane % 3];
        if (!b.spot) { const used = new Set(this.crew(m).map((q) => this.bot(q).spot!)); b.spot = this.pickSpot(STAGE[lane.stage].spots, used); }
        if (!this.at(p, b.spot.p, 0.8)) { this.go(p, b, b.spot.p); b.walk = dist2(p.body, b.spot.p) < 7 && m.plan !== 'rush'; b.look = null; } else { b.path = []; b.look = b.spot.look; b.crouch = p.id % 3 === 0; }
        return;
      }
      if (m.mode === 'go') {
        const lane = LANES[m.site][b.lane % 3];
        if (this.tryUtility(p, b, m, 'exec')) return;
        if (p.spike) {
          const clear = this.near(m, PLANT[m.site][0].x, PLANT[m.site][0].z, 11, 1.2) === 0 || r.timer < 14;
          const leader = this.crew(m).some((q) => q.id !== p.id && this.siteDist(q, m.site) < 9) || this.crew(m).length === 1 || r.timer < 22;
          if (this.inVault(p) && clear && (b.path.length === 0 || b.pi >= b.path.length - 1)) { this.arm(p, b, m); return; }
          if (leader) { if (!b.spot) b.spot = { p: this.rng.pick(PLANT[m.site]), look: PLANT[m.site][0] }; this.go(p, b, b.spot.p); b.look = null; if (this.at(p, b.spot.p, 0.6)) this.arm(p, b, m); return; }
          const st = STAGE[lane.stage].spots[0]; if (!this.at(p, st.p, 1.5)) this.go(p, b, st.p); else b.path = []; b.look = null; return;
        }
        if (!b.spot) { const used = new Set(this.crew(m).map((q) => this.bot(q).spot!)); b.spot = this.pickSpot([...POST[m.site], { p: this.rng.pick(PLANT[m.site]), look: POST[m.site][0].look }], used); }
        if (!this.at(p, b.spot.p, 0.9)) { this.go(p, b, b.spot.p); b.look = null; } else { b.path = []; b.look = b.spot.look; }
        return;
      }
      if (m.mode === 'post' && b.spot) { if (!this.at(p, b.spot.p, 0.8)) { this.go(p, b, b.spot.p); b.look = null; } else { b.path = []; b.look = p.id % 2 ? b.spot.look : { x: s.x, y: s.y + 1, z: s.z }; b.crouch = !!b.spot.low; } this.tryUtility(p, b, m, 'post'); return; }
      if (m.mode === 'save') return this.hide(p, b);
      return;
    }
    // defenders
    if (m.mode === 'save') return this.hide(p, b);
    if (m.mode === 'follow') { const l = r.players[m.orderBy]; if (l?.alive && r.phase === 'live') { if (dist2(l.body, p.body) > 4) this.go(p, b, { x: l.body.x, y: l.body.y, z: l.body.z }); else { b.path = []; b.look = { x: l.body.x + Math.sin(l.body.yaw) * 10, y: l.body.y + 1.4, z: l.body.z + Math.cos(l.body.yaw) * 10 }; } return; } if (r.phase === 'live') m.mode = 'hold'; }
    if (r.phase === 'armed') {
      const crew = this.crew(m), need = p.kit ? RULES.disarmTimeKit : RULES.disarmTime, left = r.timer;
      const threats = this.near(m, s.x, s.z, 13, 1.5);
      const someoneOn = r.living(m.squad).some((q) => q.act === 'disarm' && q.id !== p.id);
      const best = [...crew].sort((x, y) => (dist2(x.body, s) - (x.kit ? 12 : 0)) - (dist2(y.body, s) - (y.kit ? 12 : 0)))[0];
      const gathered = crew.filter((q) => this.siteDist(q, m.site) < 17).length >= crew.length || r.tick > m.retakeAt || left < 20;
      if (left < need + 0.3 && p.act !== 'disarm') return this.hide(p, b);
      if (!gathered) { const g = RETAKE[m.site][p.id % 4]; if (!this.at(p, g, 1.6)) this.go(p, b, g); else { b.path = []; b.look = { x: s.x, y: s.y + 1.2, z: s.z }; } return; }
      if (this.tryUtility(p, b, m, 'retake')) return;
      if (best?.id === p.id && !someoneOn && (b.target < 0 || left < need + 2.5)) {
        if (r.canReachSpike(p)) { b.path = []; b.look = { x: s.x, y: s.y + 0.4, z: s.z }; if (threats === 0 || left < need + 5 || p.act === 'disarm') { b.use = true; this.say(m, p, 'Disarming, cover me.', 'dis', 8); } } else { this.go(p, b, s); b.look = null; }
        return;
      }
      if (!b.spot || !b.spot.low) { const c = this.rng.pick(PLANT[m.site]); b.spot = { p: c, look: this.rng.pick(POST[m.site]).p, low: true }; b.spot.look = { ...b.spot.look, y: b.spot.look.y + 1.4 }; }
      if (!this.at(p, b.spot.p, 1.3)) { this.go(p, b, b.spot.p); b.look = null; } else { b.path = []; b.look = b.spot.look; if (this.rng.chance(0.06)) b.spot = null; }
      return;
    }
    if (!b.spot) b.spot = HOLD.M[0];
    if (this.tryUtility(p, b, m, 'deny')) return;
    if (!this.at(p, b.spot.p, 0.7)) { this.go(p, b, b.spot.p); b.look = null; b.walk = dist2(p.body, b.spot.p) < 5 && this.near(m, p.body.x, p.body.z, 22, 6) > 0; } else {
      b.path = []; b.look = b.spot.look; b.crouch = (p.id + r.round) % 4 === 0;
    }
  }
  private hide(p: Player, b: Bot) {
    if (!b.goal || !HIDE.some((h) => dist2(h, b.goal!) < 1)) { const s = this.room.spike; const h = [...HIDE].filter((q) => dist2(q, s) > 22).sort((x, y) => dist2(x, p.body) - dist2(y, p.body))[0] ?? HIDE[0]; this.go(p, b, h); } else if (this.at(p, b.goal, 1)) b.path = []; else this.go(p, b, b.goal);
    b.look = null;
  }
  private inVault(p: Player) { const v = this.room.map.vaults.find((q) => p.body.x > q.x0 + 0.3 && p.body.x < q.x1 - 0.3 && p.body.z > q.z0 + 0.3 && p.body.z < q.z1 - 0.3); return !!v && p.body.y < 1; }
  private arm(p: Player, b: Bot, m: Mind) { b.path = []; b.use = true; b.look = null; this.say(m, p, 'Arming. Cover.', 'arming', 6); }
  private siteDist(p: Player, s: Site) { return dist2(p.body, s === 'A' ? { x: -24, z: 13.5 } as V3 : { x: 26, z: 13.3 } as V3); }

  /** Utility only at authored, validated targets, and only with line-free lineups that a simulation confirms. */
  private tryUtility(p: Player, b: Bot, m: Mind, why: 'exec' | 'deny' | 'post' | 'retake'): boolean {
    const r = this.room, sk = this.skill(p);
    if (b.nade || b.nadeCool > r.tick || !p.arms.util.length || b.target >= 0 || p.blind > 0) return false;
    b.nadeCool = r.tick + 24;
    if (this.rng.next() > sk.util) return false;
    const s = r.spike;
    for (const [i, u] of p.arms.util.entries()) {
      let list: V3[] = [];
      if (why === 'exec') list = NADES.exec[m.site][u];
      else if (why === 'deny') { const k = b.lane === 0 ? 'A' : b.lane === 1 ? 'B' : 'M', t = NADES.deny[k][u]; if (this.near(m, t[0].x, t[0].z, 11, 2.5) < (u === 'pulse' ? 1 : 2)) continue; list = t; } else if (why === 'post') { if (!r.players.some((q) => q.squad !== p.squad && q.act === 'disarm' && dist2(q.body, p.body) < 14)) continue; if (u !== 'thermite' && u !== 'frag') continue; list = [{ x: s.x, y: s.y, z: s.z }]; } else { if (u === 'thermite' || u === 'pulse') continue; list = u === 'veil' ? [{ x: s.x, y: 0, z: s.z }] : NADES.exec[m.site][u]; }
      for (const t of list) {
        const key = `${u}${Math.round(t.x)}${Math.round(t.z)}`; if (m.utilUsed.has(key)) continue;
        const d = dist2(p.body, t); if (d < (u === 'frag' || u === 'thermite' ? 6 : 4) || d > 30) continue;
        if ((u === 'thermite' || u === 'frag') && r.living(p.squad).some((q) => dist2(q.body, t) < 4.5)) continue;
        const sol = this.lineup(p, u, t); if (!sol) continue;
        m.utilUsed.add(key); b.nade = { slot: 3 + i, yaw: sol.yaw, pitch: sol.pitch, t: 0 };
        if (u === 'veil') this.say(m, p, `Veil out, ${callout(r.map, t)}.`, 'util', 3); else if (u === 'flash') this.say(m, p, 'Flash out, turn away.', 'flash', 2);
        return true;
      }
    }
    return false;
  }
  private lineup(p: Player, u: UtilityId, t: V3): { yaw: number; pitch: number } | null {
    const e = this.room.eye(p), yaw = yawTo(e, t); let best: { yaw: number; pitch: number } | null = null, bd = u === 'flash' ? 4 : 2.4;
    for (let pitch = -0.25; pitch < 1.05; pitch += 0.09) {
      const end = predict(this.room.world, launch(this.room.world, e.x, e.y, e.z, yaw, pitch, 0, 0, 0, false), u);
      const d = Math.hypot(end.x - t.x, (end.y - t.y) * (u === 'flash' ? 0.3 : 0.8), end.z - t.z); if (d < bd) { bd = d; best = { yaw, pitch }; }
    }
    return best;
  }

  // ---------------------------------------------------------------- per-tick command
  command(p: Player): Cmd {
    const r = this.room, b = this.bot(p), sk = this.skill(p), m = this.minds[p.squad];
    const cmd: Cmd = { seq: r.tick, btn: 0, yaw: b.yaw, pitch: b.pitch, slot: -1, view: r.tick };
    const t = r.tick + b.thinkOff * 3;
    if (r.phase === 'warmup' || r.phase === 'halftime' || r.phase === 'matchEnd') return cmd;
    if (t % 4 === 0) this.look(p, b);
    if (t % 8 === 0) this.think(p, b);
    const def = activeDef(p.arms), gun = activeGun(p.arms), e = r.eye(p);
    let wx = 0, wz = 0, wantYaw = b.yaw, wantPitch = 0, turn = sk.turn;

    // follow path
    let moving = false;
    if (b.path.length && b.pi < b.path.length) {
      let w = b.path[b.pi];
      if (dist2(p.body, w) < (b.pi === b.path.length - 1 ? 0.35 : 0.55) && Math.abs(w.y - p.body.y) < 1.4) { b.pi++; w = b.path[b.pi] ?? w; }
      if (b.pi < b.path.length) {
        const dx = w.x - p.body.x, dz = w.z - p.body.z, L = Math.hypot(dx, dz) || 1; wx = dx / L; wz = dz / L; moving = true;
        // look down the route, a few metres ahead
        let ax = w, acc = L; for (let i = b.pi; i < b.path.length - 1 && acc < 7; i++) { ax = b.path[i + 1]; acc += dist2(b.path[i], b.path[i + 1]); }
        const ay = ax.y + (this.room.nav.crouch[this.room.nav.nearest(ax, 1)] ? 0.9 : 1.45);
        if (dist2(ax, p.body) > 0.8) { wantYaw = yawTo(p.body, ax); wantPitch = clamp(pitchTo(e, { x: ax.x, y: ay, z: ax.z }), -0.5, 0.5); }
      }
      if (r.tick % 32 === b.id) { const d = Math.hypot(p.body.x - b.lastX, p.body.z - b.lastZ); b.lastX = p.body.x; b.lastZ = p.body.z; if (d < 0.25 && b.target < 0 && !p.act) { b.stuckT++; if (b.stuckT > 1) { b.repath = 0; b.jump = 12; b.strafe = this.rng.pick([-1, 1]); b.strafeT = 20; } if (b.stuckT > 3 && b.goal) { this.go(p, b, b.goal); b.stuckT = 0; } } else b.stuckT = 0; }
    }
    if (b.look && !moving) { const sway = Math.sin(r.tick * 0.012 + b.id) * 0.07; wantYaw = yawTo(e, b.look) + sway; wantPitch = pitchTo(e, b.look); turn *= 0.7; }
    // glance toward fresh contacts nobody can see yet
    if (b.target < 0) {
      let bc: Contact | null = null, bd = 26;
      for (const c of m.contacts.values()) { const d = Math.hypot(c.x - p.body.x, c.z - p.body.z); if (r.tick - c.tick < TICK_RATE * Math.min(3, sk.memory) && d < bd) { bd = d; bc = c; } }
      if (bc && (!moving || bd < 14) && !b.use) { wantYaw = yawTo(e, bc); wantPitch = clamp(pitchTo(e, { x: bc.x, y: bc.y + 1.4, z: bc.z }), -0.5, 0.5); }
      if (b.hurtFrom && b.hurtFrom.until > r.tick) { wantYaw = b.hurtFrom.yaw; turn = sk.turn * 1.2; }
    }

    let fire = false, crouch = b.crouch, walk = b.walk, alt = false;
    const target = b.target >= 0 ? r.players[b.target] : null;
    if (b.nade) {
      // equip, line up, throw
      const n = b.nade; n.t++; cmd.slot = n.slot; wx = wz = 0; moving = false; wantYaw = n.yaw; wantPitch = n.pitch; turn = 14;
      const ready = p.arms.slot === n.slot && p.arms.draw === 0, on = Math.abs(wrapAngle(b.yaw - n.yaw)) < 0.02 && Math.abs(b.pitch - n.pitch) < 0.02;
      if (ready && on && speedOf(p.body) < 0.2 && p.arms.throwing < 0.27) fire = true;
      if (p.arms.throwing >= 0.27) { fire = false; n.t = 400; }
      if (n.t > 420 || (n.t < 400 && n.t > 200) || target) { if (n.t < 400 && p.arms.throwing > 0) { /* release anyway */ } b.nade = null; cmd.slot = bestSlot(p.arms); }
    } else {
      const want = p.arms.primary && (p.arms.primary.mag + p.arms.primary.reserve > 0) ? 0 : p.arms.sidearm && p.arms.sidearm.mag + p.arms.sidearm.reserve > 0 ? 1 : 2;
      cmd.slot = want;
      if (target && target.alive) {
        const vis = b.lost === 0, held = (r.tick - b.since) * DT, d = Math.max(0.5, dist3(target.body, p.body));
        const c = m.contacts.get(target.id);
        const ax = vis ? target.body.x : c?.x ?? target.body.x, az = vis ? target.body.z : c?.z ?? target.body.z, ay = (vis ? target.body.y : c?.y ?? target.body.y) + (b.headshot ? eyeHeight(target.body) - 0.02 : eyeHeight(target.body) * 0.74);
        // aim error: correlated noise that settles as the bot stays on target
        const amp = sk.err * (0.4 + 0.9 * Math.exp(-held / 0.55)) * (1 + speedOf(target.body) * 0.09) * (def.scope && p.arms.scope ? 0.45 : 1);
        b.ex += (-b.ex * 0.06 + this.rng.gauss() * 0.34) * 1; b.ey += -b.ey * 0.06 + this.rng.gauss() * 0.34;
        wantYaw = yawTo(e, { x: ax, y: ay, z: az }) + b.ex * amp * DEG * 0.62 - p.arms.ry * DEG * sk.recoil;
        wantPitch = pitchTo(e, { x: ax, y: ay, z: az }) + b.ey * amp * DEG * 0.4 - p.arms.rp * DEG * sk.recoil;
        const offYaw = Math.abs(wrapAngle(b.yaw - wantYaw)), offP = Math.abs(b.pitch - wantPitch), tol = Math.max(1.1 * DEG, Math.atan(0.34 / d));
        const close = def.cls === 'smg' || def.cls === 'heavy' && def.id === 'rampart';
        const speed = speedOf(p.body), steady = speed < 0.5 || close || d < 5 || this.rng.next() > sk.stopFirst;
        // movement: plant feet to fire, strafe between bursts, close distance with short weapons
        if (b.strafeT-- <= 0) { b.strafe = this.rng.pick([-1, 0, 1]); b.strafeT = 14 + this.rng.int(26); }
        const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw); const committed = b.pause <= 0;
        if (gun && gun.mag > 0 && vis && (committed || p.arms.cool > 0.4 && def.id !== 'longglass')) { wx = wz = 0; moving = false; if (def.id === 'rampart' && d > 7) { wx = fx; wz = fz; moving = true; } else if (close && d > 11) { wx = fx * 0.7 + fz * b.strafe; wz = fz * 0.7 - fx * b.strafe; moving = true; } crouch = d > 9 && held > 0.5 && (b.id + r.round) % 3 === 0; } else if (vis || !moving) { wx = fz * b.strafe; wz = -fx * b.strafe; moving = b.strafe !== 0; }
        if (def.scope) { if (p.arms.scope === 0 && d > 9 && p.arms.draw === 0 && p.arms.reload === 0 && p.arms.cool < 0.2) alt = r.tick % 8 < 4; else if (p.arms.scope && d < 6) alt = r.tick % 8 < 4; if (p.arms.scope === 0 && d > 14) wantPitch += 0; }
        if (b.pause > 0) b.pause--;
        if (vis && b.pause <= 0 && offYaw < tol * 1.5 && offP < tol * 1.7 && steady && !p.blind && (!def.scope || p.arms.scope > 0 || d < 9)) {
          if (b.burst <= 0) b.burst = Math.max(1, Math.round((d > 28 ? 2 : d > 16 ? 4 : d > 9 ? 8 : 14) * sk.burst * (def.auto ? 1 : 0.5)));
          fire = def.auto ? true : !p.arms.trigger;
        }
        if (def.scope && def.id === 'longglass' && p.arms.scope && held < sk.react * 1.2) fire = false;
      } else {
        if (gun && gun.mag < WEAPONS[gun.id].mag * 0.45 && gun.reserve > 0 && p.arms.reload === 0) cmd.btn |= BTN.reload;
        if (p.arms.scope && !b.look) alt = r.tick % 8 < 4;
        if (def.scope && b.look && !moving && !p.arms.scope && p.arms.draw === 0 && p.arms.reload === 0) alt = r.tick % 8 < 4;
      }
    }
    if (gun && gun.mag === 0 && gun.reserve > 0) { cmd.btn |= BTN.reload; if (p.arms.primary && p.arms.slot === 0 && target && dist2(target.body, p.body) < 12 && p.arms.sidearm && p.arms.sidearm.mag > 0) { cmd.slot = 1; cmd.btn &= ~BTN.reload; } }

    // turn with a damped spring so motion has weight
    const dy = wrapAngle(wantYaw - b.yaw), dp = clamp(wantPitch, -1.4, 1.4) - b.pitch;
    const k = turn * turn * 0.6, c = turn * 1.5;
    b.vy += (dy * k - b.vy * c) * DT; b.vp += (dp * k - b.vp * c) * DT;
    const vmax = turn * 0.95; b.vy = clamp(b.vy, -vmax, vmax); b.vp = clamp(b.vp, -vmax, vmax);
    b.yaw = wrapAngle(b.yaw + b.vy * DT); b.pitch = clamp(b.pitch + b.vp * DT, -1.5, 1.5);
    cmd.yaw = b.yaw; cmd.pitch = b.pitch;

    // keep teammates from stacking
    if (moving || !b.use) for (const q of r.players) if (q.id !== p.id && q.alive && q.squad === p.squad) { const ddx = p.body.x - q.body.x, ddz = p.body.z - q.body.z, L = Math.hypot(ddx, ddz); if (L < 0.85 && Math.abs(q.body.y - p.body.y) < 1) { const f = (0.85 - L) * 1.6; wx += (L > 0.01 ? ddx / L : Math.sin(p.id)) * f; wz += (L > 0.01 ? ddz / L : Math.cos(p.id)) * f; moving = true; } }
    if (b.stuckT > 1 && b.strafeT > 0) { b.strafeT--; const ox = wx; wx += wz * b.strafe; wz -= ox * b.strafe; }
    if (b.use) { cmd.btn |= BTN.use; moving = false; fire = false; }
    if (moving) {
      // project the world wish direction on the bot's own keys
      const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw), f = wx * fx + wz * fz, s = wx * fz - wz * fx, L = Math.hypot(f, s);
      if (L > 0.15) { if (f / L > 0.38) cmd.btn |= BTN.fwd; if (f / L < -0.38) cmd.btn |= BTN.back; if (s / L > 0.38) cmd.btn |= BTN.right; if (s / L < -0.38) cmd.btn |= BTN.left; }
    }
    // crouch where the nav grid says there is no headroom
    const n0 = r.nav.nearest({ x: p.body.x + p.body.vx * 0.22, y: p.body.y, z: p.body.z + p.body.vz * 0.22 }, 2), n1 = r.nav.nearest(p.body, 2);
    if ((n0 >= 0 && r.nav.crouch[n0]) || (n1 >= 0 && r.nav.crouch[n1])) crouch = true;
    if (b.jump > 0) { if (b.jump-- > 6) cmd.btn |= BTN.jump; }
    if (crouch) cmd.btn |= BTN.crouch; if (walk) cmd.btn |= BTN.walk; if (alt) cmd.btn |= BTN.alt;
    if (fire) { cmd.btn |= BTN.fire; if (p.arms.cool <= 0 && p.arms.draw === 0 && !b.nade) { b.burst--; if (b.burst <= 0) { b.pause = def.id === 'longglass' ? 10 : 8 + this.rng.int(16); } } }
    return cmd;
  }
}
