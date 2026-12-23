import { MOVE } from '../content/rules';
import type { HitZone, UtilityId, WeaponId } from '../content/weapons';
import { clamp, lerp, smooth } from './math';

/**
 * One procedural pose drives both the rendered skeleton and the authoritative hitboxes,
 * so what a player sees is what the server tests.
 */
export const BONE = { pelvis: 0, torso: 1, head: 2, uarmL: 3, farmL: 4, uarmR: 5, farmR: 6, thighL: 7, shinL: 8, thighR: 9, shinR: 10, footL: 11, footR: 12, weapon: 13 } as const;
export const BONES = 14;

export interface PoseIn {
  x: number; y: number; z: number; yaw: number; pitch: number; crouch: number; phase: number;
  /** horizontal speed m/s and world-space direction of travel */
  speed: number; move: number; ground: boolean;
  weapon: WeaponId | UtilityId;
  act: '' | 'arm' | 'disarm';
  /** 0..1 reload animation, presentation only */
  reload?: number;
  /** 0..1 collapse, presentation only */
  death?: number; fall?: number;
}

export class Pose {
  /** column-major 4x4 per bone, world space */
  m = new Float32Array(BONES * 16);
  /** hit capsules: ax ay az bx by bz r */
  caps = new Float32Array(CAPS.length * 7);
}
export const CAPS: { zone: HitZone }[] = [
  { zone: 'head' }, { zone: 'chest' }, { zone: 'abdomen' }, { zone: 'arm' }, { zone: 'arm' }, { zone: 'arm' }, { zone: 'arm' }, { zone: 'leg' }, { zone: 'leg' }, { zone: 'leg' }, { zone: 'leg' },
];

type T3 = [number, number, number];
const L = { uarm: 0.29, farm: 0.27, thigh: 0.45, shin: 0.45, torso: 0.5 };

let S = 0, C = 1, PX = 0, PY = 0, PZ = 0; let M: Float32Array; let K: Float32Array;

function bone(i: number, o: T3, y: T3, f: T3) {
  let yl = Math.hypot(y[0], y[1], y[2]) || 1; const yx = y[0] / yl, yy = y[1] / yl, yz = y[2] / yl;
  const d = f[0] * yx + f[1] * yy + f[2] * yz;
  let zx = f[0] - d * yx, zy = f[1] - d * yy, zz = f[2] - d * yz;
  yl = Math.hypot(zx, zy, zz);
  if (yl < 1e-4) { zx = 0; zy = -yz; zz = yy; yl = Math.hypot(zx, zy, zz) || 1; }
  zx /= yl; zy /= yl; zz /= yl;
  const xx = yy * zz - yz * zy, xy = yz * zx - yx * zz, xz = yx * zy - yy * zx;
  const q = i * 16;
  const put = (k: number, ax: number, ay: number, az: number) => { M[q + k] = ax * C + az * S; M[q + k + 1] = ay; M[q + k + 2] = -ax * S + az * C; M[q + k + 3] = 0; };
  put(0, xx, xy, xz); put(4, yx, yy, yz); put(8, zx, zy, zz);
  M[q + 12] = PX + o[0] * C + o[2] * S; M[q + 13] = PY + o[1]; M[q + 14] = PZ - o[0] * S + o[2] * C; M[q + 15] = 1;
}
function cap(i: number, a: T3, b: T3, r: number) {
  const q = i * 7;
  K[q] = PX + a[0] * C + a[2] * S; K[q + 1] = PY + a[1]; K[q + 2] = PZ - a[0] * S + a[2] * C;
  K[q + 3] = PX + b[0] * C + b[2] * S; K[q + 4] = PY + b[1]; K[q + 5] = PZ - b[0] * S + b[2] * C; K[q + 6] = r;
}
/** Two-bone IK. Returns the middle joint; `pole` is the bend direction. */
function ik(a: T3, b: T3, l1: number, l2: number, pole: T3): { mid: T3; end: T3 } {
  let dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  let d = Math.hypot(dx, dy, dz) || 1e-4;
  const max = l1 + l2 - 0.004;
  dx /= d; dy /= d; dz /= d;
  if (d > max) d = max;
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const k = pole[0] * dx + pole[1] * dy + pole[2] * dz;
  let px = pole[0] - k * dx, py = pole[1] - k * dy, pz = pole[2] - k * dz; const pl = Math.hypot(px, py, pz) || 1;
  px /= pl; py /= pl; pz /= pl;
  return { mid: [a[0] + dx * x + px * h, a[1] + dy * x + py * h, a[2] + dz * x + pz * h], end: [a[0] + dx * d, a[1] + dy * d, a[2] + dz * d] };
}
const sub = (a: T3, b: T3): T3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mix = (a: T3, b: T3, t: number): T3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

const SHORT = new Set<string>(['vela', 'rook', 'needle']);
const NADE = new Set<string>(['veil', 'flash', 'thermite', 'pulse', 'frag', 'tool']);
export const LEFT_GRIP: Record<string, number> = { kite: 0.24, vectora: 0.22, aster: 0.33, krait: 0.34, lumen: 0.3, longglass: 0.32, sable: 0.33, rampart: 0.34, atlas: 0.28 };

export function solvePose(out: Pose, p: PoseIn): Pose {
  M = out.m; K = out.caps; S = Math.sin(p.yaw); C = Math.cos(p.yaw); PX = p.x; PY = p.y; PZ = p.z;
  const dead = smooth(p.death ?? 0), fall = p.fall ?? 1;
  const c = p.crouch, act = p.act !== '' ? 1 : 0;
  const run = clamp(p.speed / 5, 0, 1) * (p.ground ? 1 : 0);
  const rel = p.move - p.yaw, mx = Math.sin(rel), mz = Math.cos(rel);
  const ph = p.phase * Math.PI;
  const bob = Math.abs(Math.sin(ph)) * 0.035 * run;
  let hip = lerp(0.93, 0.5, Math.max(c, act * 0.95)) - bob - run * 0.03;
  hip = lerp(hip, 0.15, dead);
  const pel: T3 = [0, hip, lerp(-0.02 - 0.1 * c, -0.1 * fall, dead)];
  const lean = lerp(0.1 + 0.32 * c + 0.1 * run * Math.max(0, mz) + act * 0.3, 1.52 * fall, dead);
  const side = -0.05 * run * mx * (1 - dead);
  const up: T3 = [side, Math.cos(lean), Math.sin(lean)];
  const chest: T3 = [pel[0] + up[0] * L.torso, pel[1] + up[1] * L.torso, pel[2] + up[2] * L.torso];
  const twoH = !SHORT.has(p.weapon) && !NADE.has(p.weapon);
  const twist = (twoH ? 0.55 : NADE.has(p.weapon) ? 0.2 : 0.12) * (1 - dead) * (1 - act);
  const st = Math.sin(twist), ct = Math.cos(twist);
  bone(BONE.pelvis, pel, [0, 1, 0.15 * (1 - dead) + dead * 6 * fall], [st * 0.4, dead * -fall, 1]);
  bone(BONE.torso, pel, up, [st, 0, ct]);
  const pc = Math.cos(p.pitch * (1 - dead)), ps = Math.sin(p.pitch * (1 - dead));
  // head tracks the eye so the camera, model and hitbox agree
  const eye = lerp(MOVE.eye, MOVE.crouchEye, c);
  const headC: T3 = dead > 0 || act ? [chest[0] + up[0] * 0.15, chest[1] + up[1] * 0.15, chest[2] + up[2] * 0.15 + 0.04 * act] : [0, eye + 0.01, chest[2] + 0.05];
  bone(BONE.head, headC, dead > 0.01 ? up : [0, pc, -ps], dead > 0.01 ? [0, -fall * dead, 1 - dead] : [0, ps, pc]);

  // aim frame
  const fw: T3 = [0, ps, pc], uv: T3 = [0, pc, -ps];
  const at = (r: number, u: number, f: number): T3 => [r, eye + uv[1] * u + fw[1] * f, chest[2] * 0.4 + uv[2] * u + fw[2] * f];
  const re = Math.sin(clamp(p.reload ?? 0, 0, 1) * Math.PI);
  let grip = twoH ? at(0.13, -0.17 - re * 0.05, 0.27) : NADE.has(p.weapon) ? at(0.24, -0.16, 0.26) : at(0.07, -0.13, 0.46);
  let wf = fw, wu = uv;
  if (re > 0) { wf = [-0.25 * re, fw[1] + 0.35 * re, fw[2]]; }
  const shR: T3 = [chest[0] + 0.2 * ct, chest[1] - 0.05, chest[2] - 0.2 * st], shL: T3 = [chest[0] - 0.2 * ct, chest[1] - 0.05, chest[2] + 0.2 * st];
  let off: T3 = twoH ? [grip[0] - 0.03, grip[1] + fw[1] * (LEFT_GRIP[p.weapon] ?? 0.3) + uv[1] * -0.02 - re * 0.14, grip[2] + fw[2] * (LEFT_GRIP[p.weapon] ?? 0.3) - re * 0.16]
    : NADE.has(p.weapon) ? at(-0.2, -0.3, 0.32) : [grip[0] - 0.04, grip[1] - 0.04 - re * 0.12, grip[2] - 0.01 - re * 0.1];
  if (act) { grip = [0.14, 0.32, 0.42]; off = [-0.14, 0.3, 0.42]; wf = [0, -0.2, 1]; wu = [0, 1, 0.2]; }
  if (dead > 0) {
    grip = mix(grip, [0.45, 0.06, 0.45 * fall], dead); off = mix(off, [-0.5, 0.06, 0.3 * fall], dead);
    wf = mix(wf, [0.8, 0, 0.6 * fall], dead); wu = mix(wu, [0.6, 0.2, -0.8], dead);
  }
  const aR = ik(shR, grip, L.uarm, L.farm, [0.55, -1, -0.2]), aL = ik(shL, off, L.uarm, L.farm, [-0.45, -1, 0]);
  bone(BONE.uarmR, shR, sub(aR.mid, shR), [0, 0, 1]); bone(BONE.farmR, aR.mid, sub(aR.end, aR.mid), [0, 0, 1]);
  bone(BONE.uarmL, shL, sub(aL.mid, shL), [0, 0, 1]); bone(BONE.farmL, aL.mid, sub(aL.end, aL.mid), [0, 0, 1]);
  bone(BONE.weapon, [aR.end[0], aR.end[1] + 0.03, aR.end[2]], wu, wf);

  // legs
  const legs: { mid: T3; end: T3; hip: T3 }[] = [];
  for (let k = 0; k < 2; k++) {
    const sgn = k === 0 ? -1 : 1, a = ph + (k === 0 ? 0 : Math.PI);
    const stride = Math.sin(a) * 0.36 * run, lift = Math.max(0, Math.cos(a)) * 0.17 * run;
    const h: T3 = [pel[0] + sgn * 0.1, pel[1] - 0.03, pel[2]];
    const kneel = Math.max(c, act);
    let foot: T3 = [sgn * (0.13 + 0.03 * kneel) + mx * stride, 0.09 + lift, mz * stride + (k === 0 ? 0.1 + 0.16 * kneel : -0.1 - 0.24 * kneel)];
    if (!p.ground) foot = [sgn * 0.13, hip - 0.66, k === 0 ? 0.12 : -0.16];
    if (dead > 0) foot = mix(foot, [sgn * 0.22, 0.08, -0.85 * fall + sgn * 0.08], dead);
    const r = ik(h, foot, L.thigh, L.shin, [sgn * 0.12, dead * 0.6, 1]);
    legs.push({ ...r, hip: h });
    bone(k === 0 ? BONE.thighL : BONE.thighR, h, sub(r.mid, h), [0, 0, 1]);
    bone(k === 0 ? BONE.shinL : BONE.shinR, r.mid, sub(r.end, r.mid), [0, 0, 1]);
    bone(k === 0 ? BONE.footL : BONE.footR, r.end, [0, 1, dead * fall * 2], [sgn * 0.15 + mx * mz * 0.3 * run, -Math.max(0, -stride) * 0.6, 1]);
  }

  // hit capsules
  const on = (t: number): T3 => [pel[0] + up[0] * L.torso * t, pel[1] + up[1] * L.torso * t, pel[2] + up[2] * L.torso * t];
  cap(0, [headC[0], headC[1] - 0.03, headC[2]], [headC[0], headC[1] + 0.03, headC[2]], 0.125);
  cap(1, on(0.52), on(0.92), 0.2);
  cap(2, on(0.02), on(0.36), 0.185);
  cap(3, shL, aL.mid, 0.065); cap(4, aL.mid, aL.end, 0.06); cap(5, shR, aR.mid, 0.065); cap(6, aR.mid, aR.end, 0.06);
  cap(7, legs[0].hip, legs[0].mid, 0.09); cap(8, legs[0].mid, legs[0].end, 0.07); cap(9, legs[1].hip, legs[1].mid, 0.09); cap(10, legs[1].mid, legs[1].end, 0.07);
  return out;
}

/** Ray vs capsule, returns distance or -1. */
export function rayCapsule(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, k: Float32Array, q: number): number {
  const ax = k[q], ay = k[q + 1], az = k[q + 2], bax = k[q + 3] - ax, bay = k[q + 4] - ay, baz = k[q + 5] - az, r = k[q + 6];
  const oax = ox - ax, oay = oy - ay, oaz = oz - az;
  const baba = bax * bax + bay * bay + baz * baz, bard = bax * dx + bay * dy + baz * dz, baoa = bax * oax + bay * oay + baz * oaz;
  const rdoa = dx * oax + dy * oay + dz * oaz, oaoa = oax * oax + oay * oay + oaz * oaz;
  const a = baba - bard * bard, b = baba * rdoa - baoa * bard, c = baba * oaoa - baoa * baoa - r * r * baba;
  let h = b * b - a * c;
  if (h >= 0 && a > 1e-9) {
    const t = (-b - Math.sqrt(h)) / a, y = baoa + t * bard;
    if (y > 0 && y < baba) return t;
    const cx = y <= 0 ? oax : ox - k[q + 3], cy = y <= 0 ? oay : oy - k[q + 4], cz = y <= 0 ? oaz : oz - k[q + 5];
    const bb = dx * cx + dy * cy + dz * cz, cc = cx * cx + cy * cy + cz * cz - r * r;
    h = bb * bb - cc;
    if (h > 0) return -bb - Math.sqrt(h);
    return -1;
  }
  const bb = rdoa, cc = oaoa - r * r; h = bb * bb - cc;
  return h > 0 ? -bb - Math.sqrt(h) : -1;
}

/** Nearest gameplay hit on a posed player. Torso/head win over an arm held in front of them. */
export function rayPose(pose: Pose, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number): { t: number; zone: HitZone } | null {
  let best = max, zone: HitZone | null = null, armT = max;
  for (let i = 0; i < CAPS.length; i++) {
    const t = rayCapsule(ox, oy, oz, dx, dy, dz, pose.caps, i * 7);
    if (t < 0) continue;
    if (CAPS[i].zone === 'arm') { if (t < armT) armT = t; continue; }
    if (t < best) { best = t; zone = CAPS[i].zone; }
  }
  if (zone) return { t: best, zone };
  return armT < max ? { t: armT, zone: 'arm' } : null;
}
