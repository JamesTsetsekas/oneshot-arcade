/** Transport-agnostic authoritative room. The browser hosts one for bot matches; the Node server hosts many. */
import { DEFAULT_LOADOUTS, SUPPORTS, validateLoadout, type Loadout } from '../content/loadout';
import { MAP_ID } from '../content/map';
import { DT, type MatchRules } from '../content/rules';
import type { Addressed, GameEvent } from '../sim/events';
import { MatchSim, PHASE, type SimPlayer } from '../sim/match';
import type { NavGrid } from '../sim/nav';
import { WS } from '../sim/player';
import { decodeInputs, encodeSnapshot, PF, PROTOCOL_VERSION, weaponIndex, type ClientJson, type MatchResult, type NetPlayer, type RosterEntry, type ServerJson, type Snapshot } from './protocol';

export type Frame = ArrayBuffer | string;
export interface RoomClient { send(d: Frame): void; close?(reason: string): void }
interface Seat { client: RoomClient | null; player: SimPlayer; token: string; strikes: number; budget: number; events: GameEvent[]; lostAt: number; owned?: ReadonlySet<string>; sent: number; packets: number[]; loadoutAt: number }

export interface RoomOptions { rules: MatchRules; seed: number; snapEvery: number; nav?: NavGrid; id?: string; reconnectSeconds?: number; token?: () => string }

export class GameRoom {
  readonly sim: MatchSim; readonly seats: Seat[] = []; readonly id: string; result: MatchResult | null = null; private tokenN = 0;
  constructor(readonly opt: RoomOptions) { this.sim = new MatchSim(opt.rules, opt.seed, opt.nav); this.id = opt.id ?? `local-${opt.seed}`; if (opt.rules.bots) this.sim.fillBots(); }
  get humans() { return this.seats.filter((s) => s.client).length; }
  get openSeats() { return this.opt.rules.teamSize * 2 - this.seats.length; }
  /** Backfill is refused late in a match (70% of score or time), as the design asks. */
  get joinable() { const r = this.opt.rules, s = this.sim; return this.openSeats > 0 && s.phase !== PHASE.POST && Math.max(...s.score) < r.scoreLimit * 0.7 && s.clock > r.timeLimit * 0.3; }

  join(client: RoomClient, msg: ClientJson, owned?: ReadonlySet<string>, prefer?: 0 | 1): Seat | null {
    if (msg.t !== 'hello') return null;
    if (msg.v !== PROTOCOL_VERSION) { send(client, { t: 'error', code: 'version', text: 'This page is out of date. Reload to update.' }); return null; }
    const back = msg.token ? this.seats.find((s) => s.token === msg.token && !s.client) : undefined;
    if (back) { back.client = client; back.lostAt = 0; back.player.connected = true; back.player.queue.length = 0; this.welcome(back); return back; }
    if (this.openSeats <= 0) { send(client, { t: 'error', code: 'full', text: 'That room filled up.' }); return null; }
    const count = (t: number) => this.seats.filter((s) => s.player.team === t).length, team = prefer ?? (count(0) <= count(1) ? 0 : 1);
    const bot = this.sim.players.filter((p) => p.team === team && p.bot).sort((a, b) => a.score - b.score)[0]; if (bot) this.sim.removePlayer(bot.id);
    const bad = validateLoadout(msg.loadout, owned);
    if (bad.length) send(client, { t: 'error', code: 'loadout', text: bad[0]! });
    const name = String(msg.name ?? '').replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 16) || 'Guest';
    const player = this.sim.addPlayer(name, team, bad.length ? DEFAULT_LOADOUTS[0]! : structuredClone(msg.loadout));
    const seat: Seat = { client, player, token: this.opt.token?.() ?? `t${++this.tokenN}`, strikes: 0, budget: 40, events: [], lostAt: 0, owned, sent: 0, packets: [], loadoutAt: -9 };
    this.seats.push(seat); this.welcome(seat); this.broadcastRoster(); return seat;
  }
  private welcome(s: Seat) { send(s.client, { t: 'welcome', v: PROTOCOL_VERSION, id: s.player.id, team: s.player.team, token: s.token, rules: this.opt.rules, snapEvery: this.opt.snapEvery, roster: this.roster(), map: MAP_ID }); if (this.result) send(s.client, { t: 'result', result: this.result }); }
  roster(): RosterEntry[] { return this.sim.players.map((p) => ({ id: p.id, name: p.name, team: p.team, bot: p.bot })); }
  private broadcastRoster() { const m: ServerJson = { t: 'roster', roster: this.roster() }; for (const s of this.seats) send(s.client, m); }

  /** Socket dropped: hold the seat briefly. The body simply stands down; nothing farms kills on its behalf. */
  drop(seat: Seat) { seat.client = null; seat.lostAt = this.sim.time + 0.001; seat.player.connected = false; }
  leave(seat: Seat) {
    const i = this.seats.indexOf(seat); if (i < 0) return; this.seats.splice(i, 1); this.sim.removePlayer(seat.player.id);
    if (this.opt.rules.bots && this.sim.phase !== PHASE.POST) this.sim.addBot(seat.player.team); this.broadcastRoster();
  }

  receive(seat: Seat, d: Frame) {
    if (--seat.budget < 0) { this.strike(seat); return; }
    if (typeof d !== 'string') {
      const cmds = decodeInputs(d); if (!cmds) { this.strike(seat); return; }
      const q = seat.player.queue; let last = q.length ? q[q.length - 1]!.seq : seat.player.ack;
      for (const c of cmds) if (c.seq > last) { q.push(c); last = c.seq; }
      if (q.length > 40) q.splice(0, q.length - 40);
      return;
    }
    let m: ClientJson; try { m = JSON.parse(d) as ClientJson; } catch { this.strike(seat); return; }
    if (m.t === 'loadout') { const bad = validateLoadout(m.loadout, seat.owned); if (bad.length) send(seat.client, { t: 'error', code: 'loadout', text: bad[0]! }); else { seat.player.nextLoadout = structuredClone(m.loadout); if (this.sim.phase === PHASE.WARMUP && seat.player.alive) this.sim.spawn(seat.player); } }
    else if (m.t === 'ping' && Number.isFinite(m.at)) send(seat.client, { t: 'pong', at: m.at });
  }
  private strike(seat: Seat) { if (++seat.strikes > 60) { send(seat.client, { t: 'error', code: 'kicked', text: 'Connection sent too many invalid messages.' }); seat.client?.close?.('protocol'); } }

  step() {
    const sim = this.sim; sim.step();
    for (const s of this.seats) s.budget = Math.min(90, s.budget + 1.6);
    if (sim.out.length) { for (const s of this.seats) for (const a of sim.out) if (visible(a, s.player)) s.events.push(a.ev); sim.out.length = 0; }
    for (const s of [...this.seats]) if (s.lostAt && sim.time - s.lostAt > (this.opt.reconnectSeconds ?? 30)) this.leave(s);
    if (sim.phase === PHASE.POST && !this.result) { this.result = this.buildResult(); for (const s of this.seats) send(s.client, { t: 'result', result: this.result }); }
    if (sim.tick % this.opt.snapEvery === 0) this.sendSnapshots();
  }

  private buildResult(): MatchResult {
    const s = this.sim;
    return { matchId: `${this.id}:${this.opt.seed}`, winner: s.winner, score: [...s.score], seconds: Math.round(s.time - this.opt.rules.warmup), players: s.players.map((p) => ({ id: p.id, name: p.name, team: p.team, bot: p.bot, score: p.score, kills: p.kills, deaths: p.deaths, assists: p.assists, bestStreak: p.bestStreak, supportsDown: p.supportsDown, supportUses: p.supportUses, weapons: Object.fromEntries(p.weapons) })) };
  }

  private sendSnapshots() {
    const sim = this.sim, now = sim.time;
    const ents = sim.ents.map((e) => ({ id: e.id, kind: e.kind, team: e.team, owner: e.owner, x: e.x, y: e.y, z: e.z, yaw: e.yaw, age: now - e.born, left: e.kind === 'mortarmark' ? Math.max(0, e.nextAt - now) : e.dieAt - now, armed: e.armed }));
    let broken = 0; for (let i = 0; i < sim.world.broken.length && i < 32; i++) if (sim.world.broken[i]) broken |= 1 << i;
    for (const seat of this.seats) {
      if (!seat.client) { seat.events.length = 0; continue; }
      const me = seat.player;
      const snap: Snapshot = {
        tick: sim.tick, phase: sim.phase, clock: sim.phase === PHASE.WARMUP ? Math.max(0, sim.phaseEnds - now) : sim.phase === PHASE.POST ? Math.max(0, sim.phaseEnds - now) : sim.clock, score: sim.score,
        uplink: [Math.max(0, sim.uplinkUntil[0] - now), Math.max(0, sim.uplinkUntil[1] - now)], ents, broken: broken >>> 0, players: sim.players.map((p) => netPlayer(p, me, now)),
        self: { ack: me.ack, health: me.health, momentum: me.momentum, ready: (me.ready[0] ? 1 : 0) | (me.ready[1] ? 2 : 0) | (me.ready[2] ? 4 : 0), respawn: me.alive ? 0 : Math.max(0, me.respawnAt - now), protect: Math.max(0, me.protectUntil - now), recharge: sim.uplinkUntil[me.team] > now ? Math.max(0, me.rechargeAt - now) : 0, state: me.s }, events: seat.events,
      };
      const b = encodeSnapshot(snap); seat.sent += b.byteLength; seat.packets.push(b.byteLength); if (seat.packets.length > 600) seat.packets.shift(); seat.events.length = 0; seat.client.send(b);
    }
  }
}
export type { Seat };

/** Enemy health and private state are never sent; marks only reach the team that earned them. */
function netPlayer(p: SimPlayer, me: SimPlayer, now: number): NetPlayer {
  const s = p.s, w = p.kit.weapons[s.slot]!, foe = p.team !== me.team; let f = 0;
  if (p.alive) f |= PF.ALIVE; if (s.ads > 0.5) f |= PF.ADS; if (s.ws === WS.RELOAD) f |= PF.RELOAD; if (s.sprint > 0.5) f |= PF.SPRINT; if (s.grounded) f |= PF.GROUND; if (p.protectUntil > now) f |= PF.PROTECT;
  if (foe && p.markUntil > now) f |= PF.MARKED; if (p.loudUntil > now) f |= PF.LOUD; if (p.blindUntil > now) f |= PF.BLIND; if (s.mantle >= 0) f |= PF.MANTLE; if (s.ws === WS.THROW_L || s.ws === WS.THROW_T) f |= PF.THROW; if (s.slot === 1) f |= PF.SLOT1; if (s.ws === WS.MELEE) f |= PF.MELEE; if (w.glint && s.ads > 0.8) f |= PF.GLINT;
  return { id: p.id, flags: f, x: s.x, y: s.y, z: s.z, yaw: s.yaw, pitch: s.pitch, crouch: s.crouch, weapon: weaponIndex(w.id), kills: p.kills, deaths: p.deaths, assists: p.assists, score: p.score, ping: p.ping, sdown: p.supportsDown, health: foe ? 0 : Math.ceil(Math.max(0, p.health)) };
}
function visible(a: Addressed, p: SimPlayer) { return a.to >= 0 ? a.to === p.id : a.except === p.id ? false : a.team >= 0 ? a.team === p.team : true; }
function send(c: RoomClient | null, m: ServerJson) { c?.send(JSON.stringify(m)); }
export const supportCost = (l: Loadout, i: 0 | 1 | 2) => SUPPORTS[l.supports[i]].cost;
export const ROOM_DT = DT;
