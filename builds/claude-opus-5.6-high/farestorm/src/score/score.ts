/** Style detection, Pulse chain and Tailwind charging. Fixed-step, deterministic, render-free. */
import type { GameEvent, StyleCategory } from "../core/events";
import { clamp } from "../core/math";
import { CHAIN_DRAIN, CHAIN_HOLD, FARM, FARM_CELL, FARM_TIME, REPEAT, STYLE, TIER_AT, TIERS } from "./rules";

export interface ScoreFrame { x: number; z: number; kmh: number; carrying: boolean; boosting: boolean; oncoming: boolean; dt: number; likes?: Partial<Record<StyleCategory, number>> }
export class Score {
  total = 0; tips = 0; allTips = 0; charge = 0; tier = 0; sinceEvent = 99; best = 0; chainPoints = 0; chainCount = 0; bestChain = 0;
  collisions = 0; counts: Partial<Record<StyleCategory, number>> = {};
  private last: StyleCategory | null = null; private repeats = 0; private farm = new Map<string, { n: number; t: number }>();
  private time = 0; private cleanT = 0; private onT = 0; private lastNear = -9;
  constructor(private emit: (e: GameEvent) => void) {}
  get mult(): number { return TIERS[this.tier]; }

  /** Returns Tailwind charge earned. */
  award(cat: StyleCategory, points: number, f: ScoreFrame, label = STYLE[cat].label): number {
    const key = `${cat}:${Math.floor(f.x / FARM_CELL)}:${Math.floor(f.z / FARM_CELL)}`, rec = this.farm.get(key), n = rec && this.time - rec.t < FARM_TIME ? rec.n : 0;
    this.farm.set(key, { n: n + 1, t: this.time });
    const farm = cat === "stop" ? 1 : FARM[Math.min(n, FARM.length - 1)];
    if (farm === 0) return 0;
    this.repeats = this.last === cat ? this.repeats + 1 : 0; this.last = cat;
    const rep = REPEAT[Math.min(this.repeats, REPEAT.length - 1)], like = f.likes?.[cat] ?? 1, base = points * farm;
    const before = this.tier;
    this.charge = Math.min(TIER_AT[3] * 1.35, this.charge + base * rep); this.sinceEvent = 0;
    this.tier = this.tierOf(this.charge);
    const paid = Math.round((base * like * this.mult * (f.carrying ? 1 : 0.5)) / 5) * 5;
    if (f.carrying) this.tips += paid; else this.total += paid;
    this.chainPoints += paid; this.chainCount++; this.best = Math.max(this.best, this.tier); this.bestChain = Math.max(this.bestChain, this.chainPoints); this.counts[cat] = (this.counts[cat] ?? 0) + 1;
    this.emit({ t: "style", cat, label, points: paid, mult: this.mult });
    if (this.tier > before) this.emit({ t: "pulse", tier: this.tier, up: true });
    // Tailwind cannot recharge while it is being spent, so boosting never pays for itself.
    return f.boosting ? 0 : STYLE[cat].tail * rep * farm * (0.7 + clamp(points / 300, 0, 1));
  }
  private tierOf(c: number): number { let t = 0; for (let k = 1; k < TIER_AT.length; k++) if (c >= TIER_AT[k]) t = k; return t; }

  /** Continuous detectors: clean sector, oncoming, decay. */
  tick(f: ScoreFrame): number {
    this.time += f.dt; this.sinceEvent += f.dt; let tail = 0;
    if (f.carrying && f.kmh > 62) { this.cleanT += f.dt; if (this.cleanT >= 10) { this.cleanT = 0; tail += this.award("clean", STYLE.clean.pts, f); } } else this.cleanT = Math.max(0, this.cleanT - f.dt * (f.kmh < 45 ? 4 : 0.5));
    if (f.oncoming && f.kmh > 55) { this.onT += f.dt; if (this.onT >= 1.1) { this.onT = 0; tail += this.award("oncoming", STYLE.oncoming.pts, f); } } else this.onT = 0;
    if (this.sinceEvent > CHAIN_HOLD && this.charge > 0) {
      const b = this.tier; this.charge = Math.max(0, this.charge - CHAIN_DRAIN * f.dt); this.tier = this.tierOf(this.charge);
      if (this.tier < b) this.emit({ t: "pulse", tier: this.tier, up: false });
      if (this.charge === 0) { if (this.chainCount > 1) this.emit({ t: "chainLost", why: "decay" }); this.chainPoints = 0; this.chainCount = 0; this.last = null; this.repeats = 0; }
    }
    return tail;
  }
  /** Physics events in, style awards out. */
  on(e: GameEvent, f: ScoreFrame): number {
    switch (e.t) {
      case "nearMiss": {
        let q = this.award("near", STYLE.near.pts + clamp((1.4 - e.gap) * 60, 0, 60) + clamp(e.speed - 14, 0, 30), f, e.gap < 0.45 ? "Paint Swap" : "Near Miss");
        if (this.time - this.lastNear <= 0.7) { q += this.award("needle", STYLE.needle.pts, f); this.lastNear = -9; } else this.lastNear = this.time;
        return q;
      }
      case "driftEnd": { const pts = e.metres * 4.2 * clamp(e.angle / 0.55, 0.3, 1.25); return e.clean && e.metres > 9 && e.angle > 0.2 ? this.award("drift", Math.min(420, pts), f, e.metres > 42 ? "Long Drift" : "Drift") : 0; }
      case "land": return e.air > 0.5 && e.metres > 10 ? this.award("air", Math.min(520, e.air * 210) * (e.align < 0.25 ? 1.25 : e.align < 0.6 ? 1 : 0.5), f, e.air > 1.25 ? "Skybound" : e.align < 0.25 ? "Clean Landing" : "Airtime") : 0;
      case "surge": return this.award("surge", STYLE.surge.pts, f);
      case "gripTurn": return this.award("grip", STYLE.grip.pts, f);
      case "shortcut": return this.award("shortcut", STYLE.shortcut.pts * (e.first ? 2 : 1), f);
      case "collision": this.crash(e.hard, e.with); return 0;
      default: return 0;
    }
  }
  crash(hard: boolean, what: "traffic" | "solid" | "prop"): void {
    if (what === "prop") return;
    this.collisions++; this.cleanT = 0; this.onT = 0;
    const b = this.tier;
    if (hard) { this.charge = 0; this.tier = 0; } else { this.tier = Math.max(0, this.tier - 1); this.charge = Math.min(this.charge * 0.6, b > 0 ? TIER_AT[b] - 1 : this.charge * 0.6); this.tier = this.tierOf(this.charge); }
    if (b > this.tier || (hard && this.chainCount > 1)) { this.emit({ t: "pulse", tier: this.tier, up: false }); this.emit({ t: "chainLost", why: hard ? "crash" : "bump" }); }
    if (hard) { this.chainPoints = 0; this.chainCount = 0; }
  }
  bank(): number { const t = Math.round(this.tips); this.tips = 0; this.allTips += t; return t; }
}
