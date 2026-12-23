import { PROTOCOL_VERSION } from '../content/constants';
import type { Command, Envelope, MatchConfig, Snapshot } from '../protocol/types';
import { validCommand } from '../protocol/validate';
import { Bot } from '../ai/bot';
import { TeamPlanner } from '../ai/planner';
import { buildSnapshot } from './snapshot';
import { TutorialDirector } from './tutorial';
import { World } from './world';

interface Seat { next: number; pending: Map<number, Command | null>; ack: number; lastInput: number; connected: boolean; bot: Bot | null; events: World['out']; tokens: number; pings: number[] }
/**
 * Authoritative match room. It is transport-agnostic: a Web Worker hosts it for single-player
 * and the network lab in `tests/` drives it over a lossy fake link.
 */
export class Room {
  readonly world: World; readonly planners = [new TeamPlanner(0), new TeamPlanner(1)] as const; readonly seats: Seat[]; readonly tutorial: TutorialDirector | null; paused = false; version = PROTOCOL_VERSION;
  constructor(readonly config: MatchConfig) {
    this.world = new World(config);
    this.seats = config.seats.map((s, i) => ({ next: 1, pending: new Map(), ack: 0, lastInput: 0, connected: true, events: [], tokens: 30, pings: [], bot: s.bot ? new Bot(this.world.heroes[i], this.planners[s.team], s.bot, this.world) : null }));
    this.tutorial = config.mode === 'tutorial' ? new TutorialDirector(this.world) : null;
  }
  /** Commands apply once and in order. Duplicates are dropped; gaps wait for retransmission. */
  receive(seat: number, env: Envelope) {
    const s = this.seats[seat]; if (!s || !Number.isInteger(env.seq) || env.seq < s.next || env.seq > s.next + 256) return; s.pending.set(env.seq, validCommand(env.cmd) ? env.cmd : null);
  }
  disconnect(seat: number) { this.seats[seat].connected = false; this.seats[seat].lastInput = this.world.time; }
  /** Reconnect hands control back from the caretaker bot; the next snapshot is complete by construction. */
  reconnect(seat: number): number { const s = this.seats[seat]; s.connected = true; if (!this.config.seats[seat].bot) { s.bot = null; this.world.heroes[seat].hero!.bot = null; this.world.heroes[seat].order = { t: 'none' }; } s.pending.clear(); return s.next; }
  step() {
    if (this.paused) return; const w = this.world;
    this.seats.forEach((s, i) => {
      s.tokens = Math.min(30, s.tokens + 1); // rate limit: 30 commands/s sustained
      while (s.pending.has(s.next) && s.tokens > 0) {
        const c = s.pending.get(s.next)!; s.pending.delete(s.next); s.ack = s.next++; s.tokens--; s.lastInput = w.time; if (!c) continue; // malformed: consumes its number, does nothing
        const u = w.heroes[i]; if (c.c === 'tutorialSkip') this.tutorial?.skip(); if (c.c === 'ping') { s.pings = s.pings.filter((t) => w.time - t < 6); if (s.pings.length >= 5) continue; s.pings.push(w.time); this.planners[u.team as 0 | 1].heed(w, c.k, c.x, c.z); } const e = w.command(u, c); if (e) w.err(u, e);
      }
      if (!s.connected && !s.bot && w.time - s.lastInput > 20) { s.bot = new Bot(w.heroes[i], this.planners[this.config.seats[i].team], 'calm', w); w.heroes[i].hero!.bot = 'calm'; }
    });
    if (!w.over) { for (const p of this.planners) p.update(w); for (const s of this.seats) s.bot?.tick(w); }
    this.tutorial?.tick(); w.step();
    if (w.out.length) { for (const s of this.seats) if (!s.bot || s.events.length < 400) s.events.push(...w.out); w.out = []; }
  }
  snapshot(seat: number): Snapshot { const s = this.seats[seat]; const snap = buildSnapshot(this.world, seat, s.ack, s.events); s.events = []; if (this.tutorial) snap.tutorial = this.tutorial.snap(); return snap; }
}
