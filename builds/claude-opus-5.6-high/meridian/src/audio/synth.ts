/** Offline sample synthesis. Every sound in the game is computed here at start-up; nothing is recorded or downloaded. */
export const SR = 44100;
let seed = 1234567; const rnd = (): number => { seed = (Math.imul(seed, 1664525) + 1013904223) | 0; return (seed >>> 0) / 2147483648 - 1; };
type F = (t: number, i: number) => number;
export function render(sec: number, f: F): Float32Array<ArrayBuffer> { const n = Math.floor(sec * SR), o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = f(i / SR, i); return o; }
/** One-pole low-pass with a cutoff that may move over time. */
export const lp = (src: F, cut: (t: number) => number): F => { let y = 0; return (t, i) => { const a = 1 - Math.exp((-2 * Math.PI * cut(t)) / SR); y += (src(t, i) - y) * a; return y; }; };
export const hp = (src: F, cut: number): F => { let y = 0; const a = 1 - Math.exp((-2 * Math.PI * cut) / SR); return (t, i) => { const x = src(t, i); y += (x - y) * a; return x - y; }; };
export const noise: F = () => rnd();
const env = (t: number, a: number, d: number): number => (t < a ? t / a : Math.exp(-(t - a) / d));
const sin = (f: number, t: number): number => Math.sin(2 * Math.PI * f * t);
export function normal(b: Float32Array<ArrayBuffer>, peak = 0.9): Float32Array<ArrayBuffer> { let m = 1e-6; for (const v of b) m = Math.max(m, Math.abs(v)); for (let i = 0; i < b.length; i++) b[i]! *= peak / m; return b; }
/** Cross-fades the tail into the head so a noise bed loops without a tick. */
export function loopable(b: Float32Array<ArrayBuffer>, fade = 0.25): Float32Array<ArrayBuffer> { const n = Math.floor(fade * SR), o = b.slice(0, b.length - n); for (let i = 0; i < n; i++) { const k = i / n; o[i] = o[i]! * Math.sqrt(k) + b[b.length - n + i]! * Math.sqrt(1 - k); } return o; }

const shot = (len: number, crack: number, body: number, thump: number, bright: number): Float32Array<ArrayBuffer> => { const a = lp(noise, (t) => bright * Math.exp(-t * 14) + 500), b = lp(noise, () => 900); return normal(render(len, (t, i) => { const x = noise(t, i) * crack * Math.exp(-t * 160) + a(t, i) * body * env(t, 0.001, len * 0.16) + b(t, i) * 1.6 * env(t, 0.01, len * 0.32) + Math.sin(2 * Math.PI * (thump * t + 1.4 * (1 - Math.exp(-t * 30)))) * 0.9 * Math.exp(-t * 18); return Math.tanh(x * 1.5); })); };
const step = (cut: number, len: number, body: number, grit: number): Float32Array<ArrayBuffer> => { const a = lp(noise, (t) => cut * Math.exp(-t * 22) + 180), g = hp(noise, 2600); return normal(render(len, (t, i) => a(t, i) * env(t, 0.002, len * 0.2) + g(t, i) * grit * env(t, 0.004, len * 0.13) + sin(body * Math.exp(-t * 9), t) * 0.5 * Math.exp(-t * 42)), 0.8); };
const metal = (fs: number[], len: number, n: number, decay: number): Float32Array<ArrayBuffer> => { const a = hp(noise, 1200); return normal(render(len, (t, i) => { let x = a(t, i) * n * Math.exp(-t * 34); fs.forEach((f, k) => { x += (sin(f, t) * Math.exp(-t * (decay + k * 2.4))) / (1 + k * 0.5); }); return x; })); };
export function bank(): Record<string, Float32Array<ArrayBuffer>> {
  const B: Record<string, Float32Array<ArrayBuffer>> = {}; seed = 99;
  B.pistol = shot(0.55, 1, 1.1, 95, 7000); B.smg = shot(0.34, 0.9, 0.9, 115, 8200); B.carbine = shot(0.65, 1.2, 1.2, 82, 7600); B.shotgun = shot(0.95, 1, 1.7, 58, 5200); B.marksman = shot(1.3, 1.5, 1.4, 62, 6800);
  B.stun = normal(render(0.42, (t, i) => (Math.sign(sin(118 + 60 * Math.sin(t * 90), t)) * 0.4 + noise(t, i) * 0.5) * (sin(47, t) > -0.4 ? 1 : 0.1) * env(t, 0.002, 0.11) + sin(2400 * Math.exp(-t * 26), t) * Math.exp(-t * 30)), 0.7);
  for (let k = 0; k < 3; k++) { B[`hard${k}`] = step(2100 + k * 330, 0.16, 96 + k * 9, 0.22); B[`soft${k}`] = step(900 + k * 160, 0.19, 78 + k * 7, 0.5); B[`wood${k}`] = step(1300 + k * 200, 0.2, 148 + k * 17, 0.1); B[`wet${k}`] = step(2600 + k * 400, 0.22, 90, 0.9); }
  { const a = metal([187, 263, 411, 640, 1130], 0.9, 1.5, 9), b = lp(noise, (t) => 3200 * Math.exp(-t * 9) + 160); B.crash = normal(render(1, (t, i) => (a[i] ?? 0) * 0.7 + b(t, i) * 1.8 * env(t, 0.002, 0.13) + sin(62 * Math.exp(-t * 5), t) * Math.exp(-t * 12) + (t > 0.07 && Math.abs(noise(t, i)) > 0.997 ? 0.9 : 0) * Math.exp(-t * 5))); }
  B.bump = normal(render(0.3, (t, i) => sin(88 * Math.exp(-t * 8), t) * Math.exp(-t * 20) + noise(t, i) * 0.3 * Math.exp(-t * 60)));
  B.glass = normal(render(0.9, (() => { const p = Array.from({ length: 26 }, () => ({ t: Math.abs(rnd()) ** 2 * 0.5, f: 2300 + Math.abs(rnd()) * 5200, a: Math.abs(rnd()) })); return ((t: number, i: number) => { let x = noise(t, i) * 0.8 * Math.exp(-t * 48); for (const q of p) if (t > q.t) x += sin(q.f, t) * q.a * Math.exp(-(t - q.t) * 26) * 0.5; return x; }) as F; })()));
  B.metal = metal([920, 1510, 2430, 3870], 0.4, 1.2, 19); B.stone = step(3600, 0.13, 210, 0.8); B.woodhit = step(1700, 0.15, 230, 0.15); B.flesh = step(620, 0.16, 105, 0.05);
  B.swing = normal(render(0.24, (() => { const a = lp(hp(noise, 500), (t) => 700 + 2600 * Math.sin(Math.min(1, t / 0.2) * Math.PI)); return ((t, i) => a(t, i) * Math.sin(Math.min(1, t / 0.22) * Math.PI) ** 2) as F; })()), 0.5);
  B.punch = normal(render(0.22, (t, i) => sin(120 * Math.exp(-t * 14), t) * Math.exp(-t * 22) + noise(t, i) * 0.5 * Math.exp(-t * 70)));
  B.click = normal(render(0.05, (t, i) => noise(t, i) * Math.exp(-t * 260) + sin(1900, t) * 0.4 * Math.exp(-t * 170)), 0.6); B.reload = normal(render(0.36, (t, i) => { const h = (o: number, f: number): number => (t > o ? (noise(t, i) * 0.7 + sin(f, t)) * Math.exp(-(t - o) * 85) : 0); return h(0, 1300) + h(0.13, 820) + h(0.27, 1700) * 1.2; }), 0.6);
  B.tick = normal(render(0.06, (t) => sin(1250, t) * Math.exp(-t * 90)), 0.35); B.open = normal(render(0.16, (t) => (sin(520 + t * 1300, t) + 0.4 * sin(1040 + t * 2600, t)) * env(t, 0.008, 0.045)), 0.3); B.close = normal(render(0.16, (t) => sin(760 - t * 1500, t) * env(t, 0.008, 0.045)), 0.3);
  const bell = (f: number[], len: number, gap: number): Float32Array<ArrayBuffer> => normal(render(len, (t) => { let x = 0; f.forEach((q, k) => { const s = t - k * gap; if (s > 0) x += (sin(q, s) + 0.45 * sin(q * 2.01, s) + 0.2 * sin(q * 3.98, s)) * Math.exp(-s * 6.5); }); return x; }), 0.5);
  B.cash = bell([880, 1174.7], 0.7, 0.07); B.good = bell([523.3, 659.3, 784, 1046.5], 1.3, 0.11); B.bad = bell([392, 311.1, 261.6], 1.3, 0.17); B.check = bell([659.3, 987.8], 0.9, 0.09); B.pin = bell([987.8], 0.4, 0.1); B.alert = normal(render(1.1, (t) => (sin(233 + 3 * sin(5, t), t) + 0.6 * sin(277.2, t) + 0.3 * Math.sign(sin(116.5, t))) * env(t, 0.03, 0.34)), 0.55); B.tram = bell([1318.5, 1318.5], 1.1, 0.24); B.radio = normal(render(0.35, (t, i) => noise(t, i) * (0.6 + 0.4 * sin(31, t)) * env(t, 0.01, 0.12)), 0.35);
  B.door = normal(render(0.42, (t, i) => sin(72, t) * Math.exp(-t * 26) + noise(t, i) * (Math.exp(-t * 90) + (t > 0.17 ? 0.6 * Math.exp(-(t - 0.17) * 80) : 0))), 0.7);
  { const a = lp(noise, (t) => 2600 * Math.exp(-t * 3) + 300); B.splash = normal(render(1.1, (t, i) => a(t, i) * env(t, 0.03, 0.26))); const h = hp(noise, 1500); B.smoke = normal(render(1.4, (t, i) => h(t, i) * env(t, 0.03, 0.42)), 0.5); }
  B.chirp = normal(render(0.5, (t) => sin(2400 + 900 * Math.sign(sin(11, t)) + 300 * sin(27, t), t) * (sin(11, t) > -0.3 ? 1 : 0) * Math.min(1, (0.5 - t) * 12)), 0.5); B.gull = normal(render(0.62, (t) => { const k = t % 0.31, f = 1500 + 900 * Math.sin((k / 0.31) * Math.PI) - k * 900; return (sin(f, t) + 0.5 * sin(f * 2, t) + 0.25 * sin(f * 3, t)) * Math.sin((k / 0.31) * Math.PI) ** 1.5; }), 0.4);
  // Beds and loops.
  const white = render(3.3, noise); B.white = loopable(white, 0.3); { let y = 0; B.brown = normal(loopable(render(5.4, (t, i) => { y = y * 0.997 + noise(t, i) * 0.05; return y; }), 0.4), 0.8); }
  { const a = lp(hp(noise, 700), () => 5200); B.rain = normal(loopable(render(4.4, (t, i) => a(t, i) * 0.5 + (Math.abs(noise(t, i)) > 0.9985 ? 1.4 : 0)), 0.4), 0.7); }
  { const a = lp(noise, (t) => 420 + 520 * (0.5 + 0.5 * Math.sin((t * 2 * Math.PI) / 7))); B.sea = normal(render(14, (t, i) => a(t, i) * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin((t * 2 * Math.PI) / 7)) ** 2)), 0.7); }
  { const p = Array.from({ length: 9 }, (_, k) => ({ f: 170 + k * 31 + Math.abs(rnd()) * 40, r: 2 + Math.floor(Math.abs(rnd()) * 4), o: Math.abs(rnd()) * 6 })), a = lp(noise, () => 1100); B.crowd = normal(render(8, (t, i) => { let x = a(t, i) * 0.6; for (const q of p) { const g = Math.max(0, Math.sin(2 * Math.PI * q.r * 0.75 * t + q.o)) ** 3 * Math.max(0, Math.sin((2 * Math.PI * t) / 8 * (1 + (q.o | 0) % 3) + q.o)); x += ((q.f * t) % 1 - 0.5) * g * 0.7; } return x; }), 0.5); }
  B.cricket = normal(render(3, (t) => sin(4300, t) * Math.max(0, sin(24, t)) * (t % 1 < 0.45 ? 1 : 0) * Math.min(1, (t % 1) * 20, Math.max(0, 0.45 - (t % 1)) * 20)), 0.3);
  { const a = lp(hp(noise, 480), () => 1500); B.skid = normal(loopable(render(2.4, (t, i) => a(t, i) * 0.8 + (((760 + 40 * sin(9, t)) * t) % 1 - 0.5) * 0.35), 0.3), 0.6); }
  B.hum = normal(render(2, (t) => sin(50, t) + 0.6 * sin(100, t) + 0.3 * sin(150, t) + 0.2 * sin(200, t)), 0.4);
  return B;
}
/** One second of combustion at a 40 Hz firing cycle, looped and re-pitched by engine speed. */
export function engineLoop(cyl: number, growl: number, bike: boolean): Float32Array<ArrayBuffer> {
  seed = cyl * 77 + 5; const per = Array.from({ length: cyl }, () => 0.75 + Math.abs(rnd()) * 0.5), off = Array.from({ length: cyl }, (_, k) => (k + rnd() * 0.05 * growl) / cyl), a = lp(noise, () => 1900); let y = 0;
  return normal(render(1, (t, i) => { const c = (t * 20) % 1; let x = 0; for (let k = 0; k < cyl; k++) { let d = c - off[k]!; if (d < 0) d += 1; const s = d * cyl; x += per[k]! * Math.exp(-s * (bike ? 3.2 : 2.3)) * Math.sin(s * Math.PI * (bike ? 2.6 : 2)); } y += (x + a(t, i) * 0.12 - y) * (0.2 + 0.25 * (1 - growl)); return Math.tanh(y * (1.2 + growl)); }), 0.8);
}
/** Karplus-Strong string, the voice of the indie station. */
export function pluck(f: number, len = 1.6, bright = 0.5): Float32Array<ArrayBuffer> { const n = Math.max(2, Math.round(SR / f)), d = new Float32Array(n); let p = 0; for (let i = 0; i < n; i++) { p += (rnd() - p) * (0.25 + bright * 0.7); d[i] = p; } let k = 0; return normal(render(len, (t) => { const a = d[k]!, b = d[(k + 1) % n]!; d[k] = (a + b) * 0.5 * 0.9965; k = (k + 1) % n; return a * Math.min(1, (len - t) * 8); }), 0.8); }
