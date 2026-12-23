import { Brain, type Difficulty } from '../ai/brain';
import { PROTOCOL_VERSION, sanitizeCommand, type Command, type CommandInput } from '../network-protocol/commands';
import { Sim, type SimOptions } from '../simulation-core/sim';
import { MAP } from '../world/glassRavine';

export interface MatchConfig extends SimOptions {
  /** index of the locally controlled player, or -1 when both sides are AI */
  human: number;
  ai: [Difficulty | null, Difficulty | null];
}

export interface Replay {
  version: number;
  config: MatchConfig;
  /** [tick, command][] in application order, both players */
  log: [number, Command][];
  /** state hash every HASH_EVERY ticks */
  hashes: number[];
  ticks: number;
  winner: number;
}

export const HASH_EVERY = 200;
/** Per-player command quota per tick; more than any human or AI needs. */
const QUOTA = 40;

/** Owns one authoritative match: simulation, AI seats, command validation and the replay log. */
export class Match {
  readonly sim: Sim;
  readonly brains: Brain[] = [];
  readonly log: [number, Command][] = [];
  readonly hashes: number[] = [];
  private inbox: Command[] = [];
  private seq = 0;
  private quota = [0, 0];

  constructor(readonly config: MatchConfig) {
    this.sim = new Sim(config);
    if (config.scenario !== 'bench') for (let p = 0; p < 2; p++) { const d = config.ai[p]; if (d) this.brains.push(new Brain(this.sim, p, d, config.seed)); }
  }

  /** Untrusted entry point for clients. Returns false when the command is malformed or over quota. */
  submit(player: number, raw: unknown): boolean {
    if (this.quota[player] >= QUOTA) return false;
    const c = sanitizeCommand(raw, player, ++this.seq, MAP);
    if (!c) return false;
    this.quota[player]++;
    this.inbox.push(c);
    return true;
  }

  step(): void {
    if (this.sim.over) return;
    for (const b of this.brains) for (const c of b.update() as CommandInput[]) this.submit(b.me, c);
    const batch = this.inbox;
    this.inbox = [];
    this.quota = [0, 0];
    this.sim.step(batch);
    for (const c of batch) this.log.push([this.sim.tick, c]);
    if (this.sim.tick % HASH_EVERY === 0) this.hashes.push(this.sim.hash());
  }

  replay(): Replay {
    return { version: PROTOCOL_VERSION, config: this.config, log: this.log, hashes: this.hashes, ticks: this.sim.tick, winner: this.sim.winner };
  }
}

/** Re-simulates a recorded match from its seed and command stream. */
export class ReplayMatch {
  readonly sim: Sim;
  private cursor = 0;
  /** first tick whose hash disagreed with the recording, or -1 */
  desyncAt = -1;

  constructor(readonly rec: Replay) {
    if (rec.version !== PROTOCOL_VERSION) throw new Error(`This replay was recorded by protocol ${rec.version}; this build plays protocol ${PROTOCOL_VERSION}.`);
    this.sim = new Sim(rec.config);
  }

  get done(): boolean { return this.sim.over || this.sim.tick >= this.rec.ticks; }

  step(): void {
    if (this.done) return;
    const batch: Command[] = [];
    const next = this.sim.tick + 1;
    while (this.cursor < this.rec.log.length && this.rec.log[this.cursor][0] === next) batch.push(this.rec.log[this.cursor++][1]);
    this.sim.step(batch);
    if (this.sim.tick % HASH_EVERY === 0 && this.desyncAt < 0 && this.sim.hash() !== this.rec.hashes[this.sim.tick / HASH_EVERY - 1]) this.desyncAt = this.sim.tick;
  }
}
