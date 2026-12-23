/** Gloved hands and forearms for the viewmodel, built by wrapping fingers around whatever is being held. */
import type { Rgb } from './geo';
import { Geo } from './geo';
import type { V } from './guns';

const GLOVE: Rgb = [0.17, 0.185, 0.2], PAD: Rgb = [0.1, 0.11, 0.12];
const deg = Math.PI / 180;

/** Fingers as chains of capsules with a slightly larger knuckle at each joint. */
function finger(g: Geo, p: readonly V[], r: number) {
  g.s('fabric', GLOVE); for (let i = 0; i < p.length - 1; i++) { const a = p[i]!, b = p[i + 1]!, k = 1 - i * 0.07; g.capsule(a[0], a[1], a[2], b[0], b[1], b[2], r * k, r * (k - 0.06), 9, 3); }
  // Protective segment caps on the outside of the first joint.
  const a = p[0]!, b = p[1]!; g.s('polymer', PAD); g.capsule(a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25, a[2] * 0.75 + b[2] * 0.25, a[0] * 0.3 + b[0] * 0.7, a[1] * 0.3 + b[1] * 0.7, a[2] * 0.3 + b[2] * 0.7, r * 1.13, r * 1.08, 8, 2);
}
/**
 * Hand closed around a near-vertical handle. Handle axis starts at the origin and runs down with a backward tilt.
 * side +1 = right hand (palm on the right), -1 = left hand.
 */
export function wrapHand(g: Geo, side: 1 | -1, o: { rx: number; rz: number; tilt: number; index?: V[]; top?: number; accent: Rgb }): V {
  const ct = Math.cos(o.tilt), st = Math.sin(o.tilt), P = (th: number, h: number, k: number): V => { const a = th * deg, x = Math.cos(a) * (o.rx + k), z = Math.sin(a) * (o.rz + k); return [x, -h * ct - z * st, z * ct - h * st]; };
  g.at(0, 0, 0, () => {
    const h0 = o.top ?? 0.026, n = o.index ? 3 : 4;
    for (let i = 0; i < n; i++) { const h = h0 + (o.index ? 0.0195 : 0) * 0 + i * 0.0192, r = 0.0096 - i * 0.0005, k = r * 0.82; finger(g, [P(-14, h, k + 0.006), P(38, h, k), P(98, h + 0.001, k), P(158, h + 0.002, k), P(188, h + 0.002, k * 0.9)], r); }
    if (o.index) finger(g, o.index, 0.0092);
    // Palm, heel and back of the hand.
    g.s('fabric', GLOVE); const wr = P(-88, h0 + 0.03, 0.046), kn = P(-8, h0 - 0.006, 0.013), kl = P(-8, h0 + 0.045, 0.012); g.capsule(...P(-35, h0 - 0.004, 0.009), ...P(-35, h0 + 0.05, 0.009), 0.0165, 0.0155, 12, 3); g.capsule(...P(-68, h0 - 0.004, 0.011), ...P(-68, h0 + 0.05, 0.011), 0.0175, 0.0175, 12, 3); g.capsule(...kn, ...wr, 0.0145, 0.021, 12, 3); g.capsule(...kl, ...wr, 0.0125, 0.021, 12, 3);
    g.s('polymer', PAD); g.capsule(...P(-16, h0 - 0.004, 0.0145), ...P(-16, h0 + 0.046, 0.014), 0.0125, 0.0112, 10, 3); g.s('paint', o.accent); g.capsule(...P(-52, h0 + 0.012, 0.0265), ...P(-52, h0 + 0.03, 0.0265), 0.0042, 0.0042, 8, 2);
    // Thumb over the far side.
    g.s('fabric', GLOVE); g.capsule(...P(-80, h0 - 0.004, 0.012), ...P(-128, h0 - 0.018, 0.012), 0.0135, 0.0115, 10, 3); finger(g, [P(-128, h0 - 0.018, 0.0115), P(-172, h0 - 0.018, 0.0105), P(-212, h0 - 0.013, 0.0105)], 0.0102);
  }, 0, 0, 0, side, 1, 1);
  const w = P(-88, (o.top ?? 0.026) + 0.03, 0.052); return [w[0] * side, w[1], w[2]];
}

/** Left hand cupped under a fore-end that runs along Z through the origin. Wrist comes from the lower left. */
export function cupHand(g: Geo, r: number, accent: Rgb): V {
  const P = (th: number, z: number, k: number): V => [Math.cos(th * deg) * (r + k), Math.sin(th * deg) * (r + k), z];
  for (let i = 0; i < 4; i++) { const z = 0.033 - i * 0.0198, f = 0.0098 - i * 0.0005, k = f * 0.85, c = i === 3 ? -8 : 0; finger(g, [P(-104, z - 0.004, k + 0.005), P(-58, z, k), P(-12 + c, z + 0.002, k), P(30 + c, z + 0.004, k * 0.9)], f); }
  const wr: V = [-0.052, -r - 0.034, -0.062]; g.s('fabric', GLOVE); for (const [z, q] of [[0.026, 0.0165], [0.006, 0.0172], [-0.016, 0.0172]] as const) g.capsule(...P(-104, z, 0.012), ...P(-140, z - 0.012, 0.013), q, q, 11, 3);
  g.capsule(...P(-112, 0.022, 0.016), ...wr, 0.0155, 0.0215, 12, 3); g.capsule(...P(-108, -0.024, 0.014), ...wr, 0.0145, 0.0215, 12, 3); g.capsule(...P(-140, 0.006, 0.013), ...wr, 0.016, 0.0215, 12, 3);
  g.s('polymer', PAD); g.capsule(...P(-100, 0.03, 0.0185), ...P(-100, -0.022, 0.0175), 0.0122, 0.011, 10, 3); g.s('paint', accent); g.capsule(...P(-122, 0.008, 0.0325), ...P(-124, -0.01, 0.0325), 0.0042, 0.0042, 8, 2);
  g.s('fabric', GLOVE); g.capsule(...P(-146, -0.004, 0.012), ...P(-172, 0.02, 0.012), 0.0145, 0.0118, 10, 3); finger(g, [P(-172, 0.02, 0.0115), P(-194, 0.047, 0.0102), P(-203, 0.07, 0.0098)], 0.0104); return wr;
}
/** Forearm along -Z from the wrist at the origin. */
export function forearm(g: Geo, sleeve: Rgb, accent: Rgb) {
  g.s('fabric', GLOVE); g.at(0, 0, 0, () => g.lathe([[0, -0.012], [0.017, -0.006], [0.0235, 0.006], [0.025, 0.03], [0.0275, 0.05], [0.0265, 0.056]], 16, 0.2), -Math.PI / 2); g.s('polymer', PAD); g.at(0, 0, -0.03, () => g.lathe([[0.0268, -0.008], [0.0282, -0.006], [0.0282, 0.006], [0.0268, 0.008]], 16, 0.3), -Math.PI / 2);
  g.s('camo', sleeve); g.at(0, 0, -0.045, () => g.lathe([[0.028, 0], [0.0325, 0.004], [0.034, 0.02], [0.0325, 0.035], [0.037, 0.055], [0.036, 0.075], [0.042, 0.11], [0.0425, 0.14], [0.048, 0.2], [0.05, 0.3], [0, 0.32]], 18, -0.2), -Math.PI / 2);
  g.s('polymer', [0.2, 0.215, 0.23]); g.at(0, 0.03, -0.135, () => g.box(0.05, 0.02, 0.105, 0.008), -0.05); g.s('paint', accent); g.at(0, 0.0405, -0.135, () => g.box(0.012, 0.0025, 0.07, 0.001), -0.05); g.s('webbing', [0.2, 0.2, 0.19]); for (const z of [-0.1, -0.17]) g.at(0, 0, z, () => g.lathe([[0.036, -0.007], [0.0435, -0.007], [0.0435, 0.007], [0.036, 0.007]], 16, 0.3), -Math.PI / 2);
}
