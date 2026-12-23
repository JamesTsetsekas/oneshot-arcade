/** Every sound in the game is generated here from oscillators and noise. No samples are shipped. */
export const RATE = 32000;

let seed = 1;
const rnd = (): number => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const TAU = Math.PI * 2;

/** Mutable voice used by the recipes below: oscillators and one-pole filters with memory. */
class V {
  private ph = new Float64Array(12);
  private lp = new Float64Array(12);
  sin(i: number, f: number): number { this.ph[i] += f / RATE; return Math.sin(this.ph[i] * TAU); }
  saw(i: number, f: number): number { this.ph[i] += f / RATE; return 2 * (this.ph[i] % 1) - 1; }
  sq(i: number, f: number, w = 0.5): number { this.ph[i] += f / RATE; return this.ph[i] % 1 < w ? 1 : -1; }
  tri(i: number, f: number): number { this.ph[i] += f / RATE; return 4 * Math.abs((this.ph[i] % 1) - 0.5) - 1; }
  low(i: number, x: number, f: number): number { const a = 1 - Math.exp((-TAU * f) / RATE); this.lp[i] += (x - this.lp[i]) * a; return this.lp[i]; }
  high(i: number, x: number, f: number): number { return x - this.low(i, x, f); }
  band(i: number, x: number, lo: number, hi: number): number { return this.high(i + 1, this.low(i, x, hi), lo); }
  noise(): number { return rnd() * 2 - 1; }
}
type Recipe = (v: V, t: number, T: number) => number;

const ex = (t: number, k: number) => Math.exp(-t * k);
const at = (t: number, a: number) => Math.min(1, t / a);

export function render(dur: number, f: Recipe, s = 1, gain = 0.8): Float32Array {
  seed = (s * 2654435761) >>> 0 || 1;
  const n = Math.floor(dur * RATE);
  const out = new Float32Array(n);
  const v = new V();
  let peak = 0.0001;
  for (let i = 0; i < n; i++) { const t = i / RATE; out[i] = f(v, t, dur); peak = Math.max(peak, Math.abs(out[i])); }
  const fade = Math.min(n, 400);
  for (let i = 0; i < n; i++) out[i] = Math.tanh((out[i] / peak) * 1.15) * gain * (i > n - fade ? (n - i) / fade : 1);
  return out;
}

/** name -> [duration, recipe, level, variants] */
export const SOUNDS: Record<string, [number, (k: number) => Recipe, number, number]> = {
  // Directorate weapons: percussive, metallic, electrical
  bulwark: [0.22, (k) => (v, t) => v.band(0, v.noise(), 500, 5200) * ex(t, 38) + v.sin(0, 190 * k * ex(t, 22) + 50) * ex(t, 24) * 0.9 + v.sq(1, 1900 * k) * ex(t, 160) * 0.35, 0.62, 3],
  kestrel: [0.12, (k) => (v, t) => v.band(0, v.noise(), 1100, 7000) * ex(t, 60) + v.sin(0, 420 * k * ex(t, 30)) * ex(t, 45) * 0.6, 0.36, 3],
  arclancer: [0.62, (k) => (v, t) => (v.saw(0, 1900 * k * ex(t, 7) + 90) * 0.5 + v.saw(1, 1925 * k * ex(t, 7) + 92) * 0.5) * ex(t, 9) + v.band(0, v.noise(), 1800, 9000) * ex(t, 14) * 0.7 + v.sin(2, 64) * ex(t, 8) * 0.9, 0.7, 2],
  aegisframe: [0.18, (k) => (v, t) => v.band(0, v.noise(), 250, 3400) * ex(t, 34) + v.sin(0, 120 * k * ex(t, 14) + 38) * ex(t, 19) * 1.2, 0.6, 3],
  mortarcrawler: [0.7, (k) => (v, t) => v.low(0, v.noise(), 900) * ex(t, 13) * 1.6 + v.sin(0, 92 * k * ex(t, 7) + 30) * ex(t, 7) * 1.3 + v.sin(1, 540 * k) * ex(t, 26) * 0.2, 0.85, 2],
  sentryarc: [0.18, (k) => (v, t) => v.band(0, v.noise(), 700, 4200) * ex(t, 42) + v.sq(0, 310 * k * ex(t, 9)) * ex(t, 34) * 0.4, 0.5, 3],
  fabricator: [0.25, (k) => (v, t) => v.band(0, v.noise(), 2600, 9500) * ex(t, 16) * (0.5 + 0.5 * v.sq(0, 74 * k)), 0.3, 2],
  // Chorus weapons: breath, pluck, wet clicks
  sporecaster: [0.36, (k) => (v, t) => v.sin(0, 520 * k * ex(t, 6) + 130 + 26 * v.sin(3, 23)) * ex(t, 12) + v.band(0, v.noise(), 700, 2600) * at(t, 0.02) * ex(t, 17) * 0.8, 0.5, 3],
  bloomsage: [0.3, (k) => (v, t) => v.sin(0, 940 * k + 210 * t) * ex(t, 13) * 0.6 + v.sin(1, 1410 * k) * ex(t, 18) * 0.3 + v.band(0, v.noise(), 1800, 5200) * ex(t, 26) * 0.4, 0.36, 2],
  needlepod: [0.22, (k) => (v, t) => v.band(0, v.noise(), 2200, 9000) * ex(t, 40) + v.tri(0, 700 * k * ex(t, 12) + 160) * ex(t, 24) * 0.7, 0.45, 3],
  riftstag: [0.9, (k) => (v, t) => (v.sin(0, 210 * k * (1 + 0.35 * Math.sin(t * 5))) + v.sin(1, 316 * k * (1 + 0.3 * Math.sin(t * 5))) * 0.5) * at(t, 0.12) * ex(t, 3.6) + v.band(0, v.noise(), 300, 1300) * at(t, 0.2) * ex(t, 5) * 0.4, 0.5, 2],
  thornling: [0.16, (k) => (v, t) => v.band(0, v.noise(), 1300 * k, 6000) * at(t, 0.012) * ex(t, 36) + v.tri(0, 260 * k * ex(t, 14)) * ex(t, 30) * 0.5, 0.42, 4],
  tender: [0.14, (k) => (v, t) => v.band(0, v.noise(), 1600 * k, 5200) * ex(t, 40), 0.25, 2],
  carapace: [0.34, (k) => (v, t) => v.low(0, v.noise(), 720) * ex(t, 22) * 1.4 + v.sin(0, 105 * k * ex(t, 10) + 34) * ex(t, 14) * 1.2, 0.62, 3],
  crownbeast: [0.5, (k) => (v, t) => v.low(0, v.noise(), 560) * at(t, 0.03) * ex(t, 12) * 1.5 + v.sin(0, 78 * k * ex(t, 6) + 26) * ex(t, 9) * 1.3 + v.band(2, v.noise(), 900, 2600) * ex(t, 20) * 0.35, 0.78, 3],
  // contact
  hitMetal: [0.13, (k) => (v, t) => v.band(0, v.noise(), 1700, 8000) * ex(t, 60) + (v.sin(0, 2350 * k) + v.sin(1, 3790 * k) * 0.6) * ex(t, 48) * 0.35, 0.26, 4],
  hitFlesh: [0.12, (k) => (v, t) => v.low(0, v.noise(), 1500 * k) * ex(t, 48) + v.sin(0, 170 * k * ex(t, 24)) * ex(t, 40) * 0.6, 0.3, 4],
  hitWall: [0.24, (k) => (v, t) => v.band(0, v.noise(), 180, 2600) * ex(t, 26) + v.sin(0, 140 * k) * ex(t, 24) * 0.7, 0.36, 3],
  shield: [0.34, (k) => (v, t) => (v.sin(0, 860 * k) + v.sin(1, 1294 * k) * 0.7 + v.sin(2, 1735 * k) * 0.4) * ex(t, 13), 0.24, 3],
  blast: [1.15, (k) => (v, t) => v.low(0, v.noise(), 2600 * ex(t, 6) + 120) * ex(t, 4.6) * 1.8 + v.sin(0, 74 * k * ex(t, 4) + 24) * ex(t, 5) * 1.5, 0.95, 2],
  erupt: [0.95, (k) => (v, t) => v.band(0, v.noise(), 120, 1900) * at(t, 0.01) * ex(t, 6) * 1.4 + v.sin(0, 88 * k * (1 + ex(t, 9))) * ex(t, 5.5) + v.sin(1, 1240 * k * (1 - 0.3 * t)) * ex(t, 11) * 0.25, 0.85, 2],
  // losses
  dieHelix: [0.6, (k) => (v, t) => v.band(0, v.noise(), 240, 5200) * ex(t, 9) + v.saw(0, 300 * k * ex(t, 5) + 40) * ex(t, 9) * 0.4 + v.sin(1, 90 * k) * ex(t, 9), 0.6, 3],
  dieChorus: [0.62, (k) => (v, t) => v.sin(0, 460 * k * ex(t, 3) + 90 + 30 * v.sin(3, 31)) * at(t, 0.02) * ex(t, 7) * 0.8 + v.band(0, v.noise(), 420, 2200) * ex(t, 9) * 0.8, 0.5, 3],
  dieBig: [1.4, (k) => (v, t) => v.low(0, v.noise(), 3200 * ex(t, 4) + 160) * ex(t, 3.4) * 1.5 + v.sin(0, 62 * k * ex(t, 1.6) + 22) * ex(t, 3.4) * 1.3 + v.band(2, v.noise(), 1500, 7000) * ex(t, 11) * 0.5, 0.95, 2],
  // work
  weldLoop: [0.3, (k) => (v, t) => v.band(0, v.noise(), 2400, 9000) * (v.sq(0, 58 * k, 0.4) > 0 ? 1 : 0.2) * ex(t, 9), 0.16, 3],
  mineHelix: [0.18, (k) => (v, t) => (v.sin(0, 1650 * k) * 0.6 + v.sin(1, 2480 * k) * 0.4) * ex(t, 34) + v.band(0, v.noise(), 2000, 8000) * ex(t, 40) * 0.6, 0.16, 4],
  mineChorus: [0.22, (k) => (v, t) => v.sin(0, 1180 * k * (1 + 0.2 * t)) * ex(t, 22) * 0.7 + v.band(0, v.noise(), 1200, 3800) * ex(t, 28) * 0.5, 0.16, 4],
  deposit: [0.24, (k) => (v, t) => (v.sin(0, 880 * k) + v.sin(1, 1320 * k) * 0.6) * ex(t, 17) * at(t, 0.004), 0.13, 3],
  placeHelix: [0.6, (k) => (v, t) => v.low(0, v.noise(), 700) * ex(t, 15) * 1.4 + v.sin(0, 98 * k) * ex(t, 11) + v.sin(1, 392 * k) * ex(Math.max(0, t - 0.12), 11) * (t > 0.12 ? 0.35 : 0), 0.6, 1],
  placeChorus: [0.8, (k) => (v, t) => v.sin(0, 164 * k * (1 + t * 0.7)) * at(t, 0.1) * ex(t, 5) + v.band(0, v.noise(), 260, 1200) * at(t, 0.1) * ex(t, 7) * 0.8, 0.55, 1],
  // abilities
  weld: [0.8, () => (v, t) => v.band(0, v.noise(), 2600, 10000) * (v.sq(0, 47, 0.5) > 0 ? 1 : 0.15) * ex(t, 4) + v.sin(1, 220 + 440 * t) * ex(t, 5) * 0.4, 0.45, 1],
  spike: [0.6, () => (v, t) => v.sin(0, 1500 * ex(t, 7) + 420) * ex(t, 7) + v.sin(1, 2093) * (t > 0.3 ? ex(t - 0.3, 14) : 0) * 0.5, 0.42, 1],
  brace: [0.36, () => (v, t) => v.band(0, v.noise(), 500, 4200) * (ex(t, 50) + (t > 0.12 ? ex(t - 0.12, 40) : 0)) + v.sin(0, 130) * ex(t, 16) * 0.8, 0.5, 1],
  emplace: [0.7, () => (v, t) => v.saw(0, 70 + 120 * t) * at(t, 0.05) * ex(t, 4) * 0.4 + v.low(0, v.noise(), 1200) * (t > 0.45 ? ex(t - 0.45, 24) * 1.8 : 0.1), 0.55, 1],
  curl: [0.5, () => (v, t) => v.low(0, v.noise(), 1700 - 2400 * Math.min(0.6, t)) * at(t, 0.05) * ex(t, 9) * 1.4 + v.sin(0, 240 * ex(t, 5)) * ex(t, 8), 0.5, 1],
  mend: [1.3, () => (v, t) => (v.sin(0, 523) + v.sin(1, 659) * 0.8 + v.sin(2, 988) * 0.5) * at(t, 0.25) * ex(t, 2.8) + v.band(0, v.noise(), 2200, 6000) * at(t, 0.3) * ex(t, 4) * 0.16, 0.4, 1],
  silence: [1.4, () => (v, t) => (v.sin(0, 311 * (1 - t * 0.35)) + v.sin(1, 440 * (1 - t * 0.35)) * 0.7) * at(t, 0.4) * ex(t, 2) + v.band(0, v.noise(), 200, 900) * at(t, 0.5) * ex(t, 2.4) * 0.7, 0.5, 1],
  rootstep: [0.8, () => (v, t) => v.sin(0, 200 + 900 * t * t) * at(t, 0.04) * ex(t, 4) + v.band(0, v.noise(), 500, 3200) * ex(t, 6) * 0.5, 0.48, 1],
  pod: [0.9, () => (v, t) => (v.sin(0, t < 0.12 ? 587 : t < 0.24 ? 784 : 1175) + v.sin(1, t < 0.12 ? 294 : t < 0.24 ? 392 : 587) * 0.5) * ex(t % 0.12, t < 0.24 ? 5 : 1) * ex(t, 2.6), 0.4, 1],
  capture: [1.1, () => (v, t) => (v.sin(0, t < 0.2 ? 440 : 660) + v.tri(1, t < 0.2 ? 220 : 330) * 0.5) * ex(t, 3), 0.4, 1],
  // interface signatures
  click: [0.06, () => (v, t) => v.sin(0, 1500) * ex(t, 90) + v.noise() * ex(t, 300) * 0.4, 0.3, 1],
  hover: [0.04, () => (v, t) => v.sin(0, 2100) * ex(t, 120), 0.1, 1],
  order: [0.09, (k) => (v, t) => v.tri(0, 740 * k * (1 + t * 3)) * ex(t, 44), 0.2, 2],
  invalid: [0.24, () => (v, t) => v.low(0, v.sq(0, t < 0.09 ? 196 : 147), 1500) * ex(t % 0.09, 14) * ex(t, 5), 0.34, 1],
  danger: [0.75, () => (v, t) => { const u = t % 0.24; return v.low(0, v.saw(0, 392) + v.saw(1, 415), 2400) * at(u, 0.01) * ex(u, 12) * (t < 0.72 ? 1 : 0); }, 0.5, 1],
  warn: [0.5, () => (v, t) => (v.tri(0, t < 0.16 ? 523 : 392) + v.sin(1, t < 0.16 ? 1046 : 784) * 0.3) * ex(t % 0.16, 7) * ex(t, 3), 0.42, 1],
  built: [0.6, () => (v, t) => (v.sin(0, t < 0.1 ? 392 : 587) + v.sin(1, t < 0.1 ? 784 : 1174) * 0.35) * ex(t < 0.1 ? t : t - 0.1, 6), 0.38, 1],
  research: [1, () => (v, t) => { const n = [523, 659, 784, 1046][Math.min(3, Math.floor(t / 0.1))]; return (v.sin(0, n) + v.sin(1, n * 2.005) * 0.3) * ex(t, 3.4); }, 0.36, 1],
  queue: [0.12, () => (v, t) => v.tri(0, 990) * ex(t, 36) + v.tri(1, 660) * ex(t, 24) * 0.6, 0.24, 1],
  ping: [0.5, () => (v, t) => v.sin(0, 1318) * ex(t, 8) + v.sin(1, 1976) * ex(t, 12) * 0.4, 0.3, 1],
  pulse: [2.2, () => (v, t) => (v.sin(0, 110 + 330 * t) + v.sin(1, 165 + 495 * t) * 0.6) * at(t, 0.5) * ex(t, 1.5), 0.5, 1],
  victory: [3.4, () => (v, t) => { let s = 0; [[0, 293.7], [0.18, 440], [0.36, 587.3], [0.72, 740], [0.72, 880]].forEach(([d, f], i) => { if (t > d) s += (v.sin(i, f) + v.tri(i + 5, f / 2) * 0.35) * at(t - d, 0.01) * ex(t - d, 1.4); }); return s; }, 0.62, 1],
  defeat: [3.4, () => (v, t) => { let s = 0; [[0, 293.7], [0.4, 261.6], [0.8, 220], [1.2, 146.8], [1.2, 174.6]].forEach(([d, f], i) => { if (t > d) s += (v.sin(i, f) + v.sin(i + 5, f * 0.5) * 0.6) * at(t - d, 0.05) * ex(t - d, 1.2); }); return s; }, 0.6, 1],
};

export const VOICE_KINDS = ['select', 'move', 'attack', 'hurt', 'ability'] as const;
export type VoiceKind = (typeof VOICE_KINDS)[number];

/**
 * Nonverbal unit speech. Directorate crews answer in keyed relay chirps, the Chorus in vowel-like
 * breaths. Pitch follows the size of the speaker; contour follows the kind of answer.
 */
export function voice(chorus: boolean, unit: number, size: number, kind: VoiceKind, take: number): Float32Array {
  const base = (chorus ? 420 : 520) / (0.62 + size * 0.62);
  const id = unit * 17 + take * 5 + VOICE_KINDS.indexOf(kind) * 3 + 11;
  seed = Math.imul(id, 2654435761) >>> 0;
  const count = kind === 'select' ? 2 : kind === 'attack' ? 3 : kind === 'hurt' ? 1 : 2;
  const step = kind === 'attack' ? 0.075 : 0.105;
  const slope = { select: 1.12, move: 0.88, attack: 1.05, hurt: 0.7, ability: 1.3 }[kind];
  const notes = Array.from({ length: count }, (_, i) => base * slope ** i * [1, 1.125, 1.25, 0.889][Math.floor(rnd() * 4)]);
  const len = count * step + 0.12;
  if (!chorus) return render(len, (v, t) => {
    const i = Math.min(count - 1, Math.floor(t / step));
    const u = t - i * step;
    const f = notes[i];
    const x = v.sq(0, f, 0.32) * 0.5 + v.saw(1, f * 1.004) * 0.35 + v.sin(2, f * 3) * 0.2;
    return v.low(0, x, 2600) * at(u, 0.004) * ex(u, i === count - 1 ? 16 : 24) + v.band(2, v.noise(), 1800, 4200) * ex(u, 90) * 0.35;
  }, id, 0.42);
  const vowel = 500 + (unit % 5) * 160;
  return render(len + 0.14, (v, t, T) => {
    const p = Math.min(0.999, t / T) * (count - 1);
    const i = Math.floor(p);
    const f = (notes[i] + ((notes[i + 1] ?? notes[i]) - notes[i]) * (p - i)) * (1 + 0.018 * Math.sin(t * 38));
    const src = v.saw(0, f) * 0.5 + v.noise() * 0.42;
    const env = at(t, 0.035) * ex(Math.max(0, t - T * 0.55), 14);
    return (v.band(0, src, vowel * 0.7, vowel * 1.5) + v.band(2, src, vowel * 2.3, vowel * 3.2) * 0.6 + v.sin(5, f) * 0.35) * env;
  }, id, 0.46);
}
