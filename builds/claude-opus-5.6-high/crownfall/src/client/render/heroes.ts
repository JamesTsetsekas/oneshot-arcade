import * as THREE from 'three';
import type { HeroId } from '../../content/heroes';
import { GB } from './geo';
import { TEAM_COLOR, patch } from './shared';

type Joint = 'body' | 'torso' | 'head' | 'armL' | 'armR' | 'legL' | 'legR' | 'cape' | 'ex1' | 'ex2';
export interface Rig { root: THREE.Group; yaw: THREE.Group; j: Record<Joint, THREE.Object3D>; flash: { value: number }; ghost: { value: number }; tint: { value: THREE.Color }; hip: number; hero: HeroId; t: number; lastSeq: number; swing: number; walk: number; deadT: number; lean: number; castK: number; relT: number; relSlot: number }
interface Parts { hip: number; at: Partial<Record<Joint, [number, number, number]>>; g: Partial<Record<Joint, GB>>; scale: number }

const g = () => new GB();
function brannoch(): Parts {
  const iv = '#d9cba9', st = '#8f8577', dk = '#4a433f', br = '#b8863b', cy = '#63dcf2';
  const leg = () => g().taper(0.42, 0.55, 0.46, 1.15, dk, { p: [0, -0.28, 0] }).box(0.52, 0.24, 0.5, st, { p: [0.06, -0.6, 0] }).box(0.12, 0.26, 0.4, br, { p: [0.24, -0.28, 0], m: 0.8 });
  const arm = (side: number) => g().ico(0.36, 0, iv, { p: [0, 0.05, side * 0.08], s: [1.1, 0.9, 1] }).box(0.5, 0.14, 0.5, br, { p: [0, 0.22, side * 0.06], m: 0.8 }).cyl(0.16, 0.2, 0.5, 6, dk, { p: [0.05, -0.3, side * 0.08] }).box(0.36, 0.36, 0.36, st, { p: [0.12, -0.62, side * 0.08] });
  const R = arm(1).cyl(0.07, 0.07, 2.0, 6, '#5d4632', { p: [0.2, -0.62, 0.1], r: [0, 0, Math.PI / 2 - 0.25] }).box(0.7, 0.72, 1.05, '#a2978a', { p: [1.15, -0.38, 0.1], r: [0, 0, -0.25] }).box(0.76, 0.16, 1.1, br, { p: [1.15, -0.38, 0.1], r: [0, 0, -0.25], m: 0.9 }).box(0.3, 0.3, 1.14, cy, { p: [1.17, -0.38, 0.1], r: [0, 0, -0.25], e: 1.3 });
  return { hip: 0.78, scale: 1.12, at: { torso: [0, 0.1, 0], head: [0.12, 1.1, 0], armL: [0.05, 0.86, -0.72], armR: [0.05, 0.86, 0.72], legL: [0, 0, -0.27], legR: [0, 0, 0.27], cape: [-0.42, 0.9, 0] }, g: {
    torso: g().taper(0.75, 0.95, 1.05, 1.28, iv, { p: [0, 0.5, 0] }).box(0.2, 0.55, 0.62, st, { p: [0.45, 0.55, 0] }).oct(0.17, cy, { p: [0.57, 0.62, 0], s: [0.6, 1.2, 1], e: 1.5 }).box(0.84, 0.2, 1.0, br, { p: [0, 0.06, 0], m: 0.85 }).box(0.9, 0.12, 0.2, st, { p: [0.02, 1.02, 0.45], r: [0.3, 0, 0] }).box(0.9, 0.12, 0.2, st, { p: [0.02, 1.02, -0.45], r: [-0.3, 0, 0] }),
    head: g().taper(0.5, 0.52, 0.5, 0.82, st, { p: [0, 0.16, 0] }).box(0.14, 0.1, 0.4, '#1c1a1d', { p: [0.22, 0.16, 0] }).box(0.06, 0.06, 0.32, cy, { p: [0.29, 0.16, 0], e: 1.8 }).box(0.36, 0.5, 0.12, iv, { p: [-0.02, 0.48, 0] }).taper(0.22, 0.3, 0.44, 0.7, iv, { p: [0.18, -0.08, 0] }),
    armL: arm(-1), armR: R, legL: leg(), legR: leg(), cape: g().taper(0.08, 1.1, 0.95, 0.8, '#35506a', { p: [-0.05, -0.55, 0] }).box(0.1, 0.12, 1.0, br, { p: [-0.03, -1.05, 0], m: 0.7 }) } };
}
function suri(): Parts {
  const sk = '#c98a63', or = '#ef7430', dk = '#3b2f3c', cr = '#f3e3c5', go = '#e0a63c', em = '#ffb142';
  const leg = () => g().cyl(0.13, 0.1, 0.55, 6, dk, { p: [0, -0.28, 0] }).taper(0.3, 0.34, 0.24, 0.85, or, { p: [0.03, -0.66, 0] }).box(0.2, 0.08, 0.26, em, { p: [-0.08, -0.8, 0], e: 0.9 });
  return { hip: 0.86, scale: 1.12, at: { torso: [0, 0.05, 0], head: [0.03, 0.82, 0], armL: [0.02, 0.64, -0.32], armR: [0.02, 0.64, 0.32], legL: [0, 0, -0.15], legR: [0, 0, 0.15], cape: [-0.16, 0.72, 0] }, g: {
    torso: g().taper(0.32, 0.62, 0.44, 1.2, or, { p: [0, 0.34, 0] }).box(0.4, 0.12, 0.5, dk, { p: [0, 0.06, 0] }).box(0.36, 0.1, 0.62, cr, { p: [0.03, 0.4, 0], r: [0.75, 0, 0] }).taper(0.26, 0.4, 0.46, 1, '#7c4a2a', { p: [-0.3, 0.2, 0.12], r: [0.2, 0, 0] }).box(0.05, 0.12, 0.2, em, { p: [-0.45, 0.24, 0.12], e: 1 }),
    head: g().ball(0.25, sk, { p: [0.02, 0.18, 0] }).ico(0.29, 0, '#3a2230', { p: [-0.06, 0.26, 0], s: [1, 0.9, 1.05] }).box(0.12, 0.13, 0.42, go, { p: [0.18, 0.22, 0], m: 0.8 }).box(0.05, 0.09, 0.15, '#ffe9b0', { p: [0.25, 0.22, 0.1], e: 1 }).box(0.05, 0.09, 0.15, '#ffe9b0', { p: [0.25, 0.22, -0.1], e: 1 }).cone(0.13, 0.75, 5, '#3a2230', { p: [-0.46, 0.34, 0], r: [0, 0, 1.75] }).torus(0.21, 0.09, cr, { p: [0, -0.04, 0], r: [Math.PI / 2, 0, 0] }),
    armL: g().cyl(0.09, 0.08, 0.5, 6, sk, { p: [0, -0.24, 0] }).cyl(0.12, 0.1, 0.24, 6, or, { p: [0, -0.02, 0] }).box(0.16, 0.16, 0.16, dk, { p: [0.02, -0.5, 0] }),
    armR: g().cyl(0.09, 0.08, 0.5, 6, sk, { p: [0, -0.24, 0] }).cyl(0.12, 0.1, 0.24, 6, or, { p: [0, -0.02, 0] }).box(0.9, 0.12, 0.14, '#7c4a2a', { p: [0.36, -0.5, 0] }).torus(0.52, 0.045, go, { p: [0.5, -0.5, 0], r: [Math.PI / 2, 0, -Math.PI / 2 + 0.0], m: 0.9 }, Math.PI).box(0.3, 0.09, 0.09, em, { p: [0.75, -0.44, 0], e: 1.8 }).cone(0.09, 0.22, 4, em, { p: [0.98, -0.44, 0], r: [0, 0, -Math.PI / 2], e: 1.8 }),
    legL: leg(), legR: leg(), cape: g().taper(0.07, 0.9, 0.24, 0.8, cr, { p: [-0.28, -0.3, 0.12], r: [0.15, 0, -0.6] }).taper(0.07, 0.75, 0.2, 0.8, or, { p: [-0.26, -0.25, -0.14], r: [-0.15, 0, -0.75] }) } };
}
function oru(): Parts {
  const ro = '#6b58a8', lt = '#a893e6', cr = '#f4e6bd', gl = '#ffe79a', dk = '#2b2346';
  const moth = (x: number, y: number, z: number, s: number) => (b: GB) => b.ico(0.07 * s, 0, cr, { p: [x, y, z], s: [1.6, 1, 1], e: 0.5 }).taper(0.16 * s, 0.02, 0.26 * s, 0.6, gl, { p: [x, y + 0.03, z + 0.16 * s], r: [0.5, 0, 0], e: 0.9 }).taper(0.16 * s, 0.02, 0.26 * s, 0.6, gl, { p: [x, y + 0.03, z - 0.16 * s], r: [-0.5, 0, 0], e: 0.9 });
  const e1 = g(), e2 = g(); moth(0.85, 0.2, 0, 1.2)(e1); moth(-0.6, 0.5, 0.65, 0.9)(e1); moth(-0.4, -0.1, -0.8, 1)(e1); moth(0, 0.35, 0.9, 1)(e2); moth(0.5, 0, -0.7, 0.8)(e2); moth(-0.85, 0.25, -0.1, 1.1)(e2);
  return { hip: 0.95, scale: 1.1, at: { torso: [0, 0, 0], head: [0.05, 0.95, 0], armL: [0.06, 0.72, -0.36], armR: [0.06, 0.72, 0.36], cape: [-0.2, 0.85, 0], ex1: [0, 0.6, 0], ex2: [0, 0.3, 0] }, g: {
    torso: g().lathe([[0.02, 0.92], [0.3, 0.8], [0.33, 0.45], [0.42, 0], [0.62, -0.55], [0.55, -0.7], [0.0, -0.72]], 9, ro).lathe([[0.36, 0.42], [0.47, 0.0], [0.69, -0.5], [0.64, -0.52]], 9, lt).torus(0.34, 0.05, cr, { p: [0, 0.8, 0], r: [Math.PI / 2, 0, 0] }).oct(0.13, gl, { p: [0.36, 0.55, 0], e: 1.6 }),
    head: g().ico(0.34, 1, ro, { p: [-0.02, 0.14, 0], s: [1, 1.08, 1] }).ball(0.24, dk, { p: [0.12, 0.1, 0] }).ball(0.055, gl, { p: [0.34, 0.14, 0.09], e: 2.5 }).ball(0.055, gl, { p: [0.34, 0.14, -0.09], e: 2.5 }).cone(0.1, 0.55, 5, lt, { p: [-0.12, 0.56, 0.17], r: [0.5, 0, 0.35] }).cone(0.1, 0.55, 5, lt, { p: [-0.12, 0.56, -0.17], r: [-0.5, 0, 0.35] }),
    armL: g().taper(0.24, 0.6, 0.26, 0.6, lt, { p: [0, -0.26, 0] }).ball(0.09, cr, { p: [0, -0.6, 0], e: 0.4 }),
    armR: g().taper(0.24, 0.6, 0.26, 0.6, lt, { p: [0, -0.26, 0] }).ball(0.09, cr, { p: [0.04, -0.6, 0], e: 0.4 }).cyl(0.035, 0.045, 2.1, 6, '#8a6a3a', { p: [0.14, -0.35, 0] }).torus(0.24, 0.035, '#d6a94e', { p: [0.14, 0.86, 0], m: 0.9 }).oct(0.15, gl, { p: [0.14, 0.86, 0], e: 2.2 }).cone(0.15, 0.14, 6, '#d6a94e', { p: [0.14, 1.16, 0], m: 0.9 }),
    cape: g().taper(0.06, 1.15, 0.95, 0.55, '#8d79d1', { p: [-0.12, -0.55, 0.38], r: [0.3, 0.35, -0.18] }).taper(0.06, 1.15, 0.95, 0.55, '#8d79d1', { p: [-0.12, -0.55, -0.38], r: [-0.3, -0.35, -0.18] }).ball(0.12, gl, { p: [-0.22, -0.62, 0.45], s: [0.3, 1, 1], e: 0.8 }).ball(0.12, gl, { p: [-0.22, -0.62, -0.45], s: [0.3, 1, 1], e: 0.8 }), ex1: e1, ex2: e2 } };
}
function kesh(): Parts {
  const sk = '#5c8a58', dk = '#31473a', rd = '#c2a65c', bn = '#e6dcb8', gl = '#d6ff72', wo = '#5d4a36';
  const leg = () => g().taper(0.3, 0.5, 0.32, 1.2, dk, { p: [0, -0.2, 0] }).taper(0.22, 0.42, 0.24, 1.1, sk, { p: [0.04, -0.52, 0] }).taper(0.44, 0.14, 0.34, 0.8, dk, { p: [0.12, -0.72, 0] });
  const cloak = g(); for (let i = 0; i < 9; i++) { const a = Math.PI * 0.5 + (i / 8) * Math.PI; cloak.cone(0.15, 0.95, 4, i % 2 ? rd : '#9c8a48', { p: [Math.cos(a) * 0.42, -0.25, Math.sin(a) * 0.5], r: [Math.sin(a) * 0.35 + Math.PI, 0, -Math.cos(a) * 0.35] }); }
  return { hip: 0.8, scale: 1.14, at: { torso: [0, 0, 0], head: [0.34, 0.86, 0], armL: [0.14, 0.72, -0.5], armR: [0.14, 0.72, 0.5], legL: [0, 0, -0.22], legR: [0, 0, 0.22], cape: [-0.05, 0.85, 0] }, g: {
    torso: g().taper(0.55, 0.85, 0.66, 1.35, sk, { p: [0.08, 0.42, 0], r: [0, 0, -0.28] }).box(0.6, 0.2, 0.72, wo, { p: [0, 0.05, 0] }).oct(0.1, gl, { p: [0.42, 0.58, 0.16], e: 1 }).oct(0.08, gl, { p: [0.42, 0.42, -0.14], e: 1 }).box(0.1, 0.5, 0.12, rd, { p: [0.4, 0.42, 0], r: [0.5, 0, -0.2] }),
    head: g().taper(0.46, 0.4, 0.4, 0.75, sk, { p: [0.04, 0.12, 0] }).taper(0.3, 0.2, 0.34, 0.8, '#7aa86a', { p: [0.26, 0.02, 0] }).ball(0.055, gl, { p: [0.26, 0.19, 0.12], e: 2.4 }).ball(0.055, gl, { p: [0.26, 0.19, -0.12], e: 2.4 }).cone(0.07, 0.7, 5, bn, { p: [-0.1, 0.5, 0.24], r: [0.55, 0, 0.35] }).cone(0.07, 0.7, 5, bn, { p: [-0.1, 0.5, -0.24], r: [-0.55, 0, 0.35] }).cone(0.045, 0.3, 4, bn, { p: [0.02, 0.62, 0.38], r: [0.2, 0, -0.7] }).cone(0.045, 0.3, 4, bn, { p: [0.02, 0.62, -0.38], r: [-0.2, 0, -0.7] }),
    armL: g().taper(0.26, 0.55, 0.26, 1.2, sk, { p: [0, -0.24, 0] }).taper(0.24, 0.5, 0.24, 1, dk, { p: [0.1, -0.68, 0], r: [0, 0, 0.25] }).cone(0.05, 0.22, 4, bn, { p: [0.24, -1.0, 0.06], r: [0, 0, Math.PI - 0.3] }).cone(0.05, 0.22, 4, bn, { p: [0.24, -1.0, -0.06], r: [0, 0, Math.PI - 0.3] }),
    armR: g().taper(0.26, 0.55, 0.26, 1.2, sk, { p: [0, -0.24, 0] }).taper(0.24, 0.5, 0.24, 1, dk, { p: [0.1, -0.68, 0], r: [0, 0, 0.25] }).cyl(0.05, 0.05, 0.75, 6, wo, { p: [0.4, -0.9, 0], r: [0, 0, Math.PI / 2] }).taper(1.05, 0.5, 0.07, 1.25, '#b9c4b4', { p: [1.15, -0.78, 0], m: 0.6 }).box(1.15, 0.07, 0.09, gl, { p: [1.15, -1.03, 0], e: 0.9 }).torus(0.1, 0.03, rd, { p: [0.72, -0.9, 0], r: [0, Math.PI / 2, 0] }),
    legL: leg(), legR: leg(), cape: cloak } };
}
function ilyra(): Parts {
  const bl = '#3357c9', nv = '#1d2a5e', cr = '#f2ead6', mg = '#ff6ad5', sk = '#e3b592', go = '#d9a94c';
  const page = (b: GB, x: number, y: number, z: number, r: number) => b.box(0.32, 0.025, 0.24, cr, { p: [x, y, z], r: [r, r * 2, 0.4] }).box(0.2, 0.03, 0.03, mg, { p: [x, y + 0.012, z], r: [r, r * 2, 0.4], e: 1.4 });
  const e1 = g(), e2 = g(); page(e1, 0.8, 0.1, 0, 0.3); page(e1, -0.4, 0.35, 0.7, 0.9); page(e1, -0.4, -0.05, -0.7, 1.4); page(e2, 0, 0.25, 0.85, 0.5); page(e2, 0, 0, -0.85, 1.1);
  return { hip: 0.9, scale: 1.1, at: { torso: [0, 0, 0], head: [0.03, 0.92, 0], armL: [0.02, 0.72, -0.32], armR: [0.02, 0.72, 0.32], legL: [0, -0.1, -0.13], legR: [0, -0.1, 0.13], cape: [-0.15, 0.75, 0], ex1: [0, 0.55, 0], ex2: [0, 0.85, 0] }, g: {
    torso: g().lathe([[0.02, 0.86], [0.22, 0.78], [0.25, 0.5], [0.2, 0.25], [0.32, 0.05], [0.52, -0.5], [0.46, -0.52]], 8, bl).box(0.1, 0.7, 0.12, cr, { p: [0.23, 0.45, 0], r: [0, 0, 0.06] }).torus(0.24, 0.05, go, { p: [0, 0.24, 0], r: [Math.PI / 2, 0, 0], m: 0.8 }).torus(0.5, 0.03, mg, { p: [0, -0.48, 0], r: [Math.PI / 2, 0, 0], e: 1.1 }).oct(0.09, mg, { p: [0.27, 0.68, 0], e: 1.8 }),
    head: g().ball(0.23, sk, { p: [0.03, 0.13, 0] }).ico(0.28, 0, '#e9e3f5', { p: [-0.09, 0.17, 0], s: [1, 1.05, 1.05] }).ico(0.17, 0, '#e9e3f5', { p: [-0.34, 0.3, 0] }).cyl(0.52, 0.56, 0.05, 12, nv, { p: [-0.02, 0.33, 0], r: [0, 0, 0.12] }).cone(0.27, 0.62, 8, nv, { p: [-0.1, 0.62, 0], r: [0, 0, 0.32] }).torus(0.27, 0.035, mg, { p: [-0.03, 0.38, 0], r: [Math.PI / 2, 0.12, 0], e: 1.1 }).box(0.03, 0.05, 0.3, mg, { p: [0.24, 0.17, 0], e: 0.8 }),
    armL: g().taper(0.24, 0.55, 0.26, 0.55, bl, { p: [0, -0.24, 0] }).ball(0.08, sk, { p: [0.02, -0.55, 0] }).box(0.34, 0.08, 0.26, '#7a2e63', { p: [0.16, -0.58, 0], r: [0, 0, 0.2] }).box(0.3, 0.09, 0.22, cr, { p: [0.17, -0.57, 0], r: [0, 0, 0.2] }),
    armR: g().taper(0.24, 0.55, 0.26, 0.55, bl, { p: [0, -0.24, 0] }).ball(0.08, sk, { p: [0.02, -0.55, 0] }).cyl(0.03, 0.045, 1.5, 6, go, { p: [0.12, -0.25, 0], m: 0.8 }).taper(0.3, 1.05, 0.05, 0.25, cr, { p: [0.1, 0.95, 0], r: [0, 0, 0.15] }).taper(0.16, 0.8, 0.06, 0.3, mg, { p: [0.12, 0.9, 0], r: [0, 0, 0.15], e: 0.8 }).cone(0.05, 0.25, 5, mg, { p: [0.12, -1.1, 0], r: [Math.PI, 0, 0], e: 1.6 }),
    legL: g().cyl(0.09, 0.08, 0.7, 6, nv, { p: [0, -0.42, 0] }).box(0.24, 0.1, 0.14, nv, { p: [0.05, -0.76, 0] }), legR: g().cyl(0.09, 0.08, 0.7, 6, nv, { p: [0, -0.42, 0] }).box(0.24, 0.1, 0.14, nv, { p: [0.05, -0.76, 0] }),
    cape: g().taper(0.05, 1.2, 0.72, 0.65, nv, { p: [-0.16, -0.55, 0], r: [0, 0, -0.18] }).box(0.06, 0.06, 0.74, mg, { p: [-0.27, -1.12, 0], e: 0.9 }), ex1: e1, ex2: e2 } };
}
function vey(): Parts {
  const te = '#4fd3cb', dk = '#1c2c3d', gl = '#b7fff8', pk = '#ff4f8b', md = '#2c5568';
  const leg = () => g().taper(0.2, 0.5, 0.2, 1.3, dk, { p: [0, -0.25, 0] }).taper(0.15, 0.42, 0.16, 1.2, md, { p: [0.02, -0.62, 0] }).cone(0.09, 0.3, 4, te, { p: [0.13, -0.82, 0], r: [0, 0, -1.7], e: 0.3 }).oct(0.11, gl, { p: [0.09, -0.42, 0], s: [0.6, 1.3, 0.8], e: 0.7 });
  const arm = (s: number) => g().cyl(0.09, 0.07, 0.52, 5, dk, { p: [0, -0.24, 0] }).oct(0.2, te, { p: [-0.02, 0.08, s * 0.06], s: [1, 0.9, 1.2], e: 0.35 }).box(0.13, 0.13, 0.13, md, { p: [0.03, -0.52, 0] }).oct(0.16, gl, { p: [0.45, -0.54, 0], s: [3.0, 0.62, 0.28], e: 1.1 }).oct(0.12, pk, { p: [0.12, -0.54, 0], s: [0.8, 1.2, 1.2], e: 1.3 });
  const sh = g(); for (let i = 0; i < 6; i++) { const z = (i - 2.5) * 0.17; sh.oct(0.2, i % 2 ? te : gl, { p: [-0.18 - Math.abs(z) * 0.1, -0.45 - (i % 2) * 0.22, z], s: [0.25, 2.2, 0.62], r: [z * 0.6, 0, -0.35], e: 0.45 }); }
  return { hip: 0.94, scale: 1.12, at: { torso: [0, 0, 0], head: [0.08, 0.86, 0], armL: [0.04, 0.68, -0.33], armR: [0.04, 0.68, 0.33], legL: [0, 0, -0.15], legR: [0, 0, 0.15], cape: [-0.15, 0.72, 0] }, g: {
    torso: g().taper(0.28, 0.66, 0.36, 1.45, dk, { p: [0.02, 0.36, 0], r: [0, 0, -0.1] }).oct(0.22, te, { p: [0.2, 0.52, 0], s: [0.55, 1.2, 1.1], e: 0.5 }).box(0.32, 0.1, 0.42, pk, { p: [0, 0.05, 0] }).oct(0.08, pk, { p: [0.31, 0.55, 0], e: 1.8 }),
    head: g().oct(0.28, dk, { p: [0, 0.16, 0], s: [0.9, 1.1, 0.85] }).oct(0.22, gl, { p: [0.13, 0.14, 0.05], s: [0.55, 1.15, 0.8], e: 0.7 }).box(0.05, 0.045, 0.3, pk, { p: [0.27, 0.18, 0], e: 2.4 }).cone(0.09, 0.62, 4, te, { p: [-0.26, 0.42, 0.06], r: [0.2, 0, 0.95], e: 0.35 }).cone(0.07, 0.46, 4, gl, { p: [-0.24, 0.28, -0.1], r: [-0.2, 0, 1.15], e: 0.35 }),
    armL: arm(-1), armR: arm(1), legL: leg(), legR: leg(), cape: sh } };
}
const DEFS: Record<HeroId, () => Parts> = { brannoch, suri, oru, kesh, ilyra, vey };
const cache = new Map<HeroId, { p: Parts; geo: Partial<Record<Joint, THREE.BufferGeometry>> }>();
const JOINTS: Joint[] = ['torso', 'head', 'armL', 'armR', 'legL', 'legR', 'cape', 'ex1', 'ex2'];

export function makeHero(hero: HeroId, team: 0 | 1 | 2 = 2): Rig {
  let c = cache.get(hero); if (!c) { const p = DEFS[hero](); c = { p, geo: {} }; for (const k of JOINTS) if (p.g[k]) c.geo[k] = p.g[k]!.build(); cache.set(hero, c); }
  const flash = { value: 0 }, ghost = { value: 0 }, tint = { value: new THREE.Color(0, 0, 0) }; const m = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }), { extra: true, rim: 0.75, flash, ghost, tint, fow: false });
  const root = new THREE.Group(), yaw = new THREE.Group(), body = new THREE.Group(); root.add(yaw); yaw.add(body); body.position.y = c.p.hip; yaw.scale.setScalar(c.p.scale * 1.08); const j = { body } as unknown as Rig['j'];
  for (const k of JOINTS) { const o = new THREE.Group(); const at = c.p.at[k] ?? [0, 0, 0]; o.position.set(...at); o.userData.y = at[1]; if (c.geo[k]) { const me = new THREE.Mesh(c.geo[k], m); me.castShadow = true; o.add(me); } j[k] = o; if (k === 'torso' || k === 'legL' || k === 'legR') body.add(o); }
  for (const k of ['head', 'armL', 'armR', 'cape', 'ex1', 'ex2'] as Joint[]) j.torso.add(j[k]);
  if (team < 2) { // small team accent only: a pennant glow at the collar
    const a = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 5, 14), new THREE.MeshBasicMaterial({ color: TEAM_COLOR[team].clone().multiplyScalar(1.4) })); a.rotation.x = Math.PI / 2; a.position.set(0, (c.p.at.head?.[1] ?? 0.8) - 0.02, 0); j.torso.add(a);
  }
  return { root, yaw, j, flash, ghost, tint, hip: c.p.hip, hero, t: Math.random() * 9, lastSeq: -1, swing: 1, walk: 0, deadT: -1, lean: 0, castK: 0, relT: 9, relSlot: -1 };
}
export interface PoseIn { speed: number; attack: number; attacking: boolean; cast: number; castSlot: number; stun: boolean; air: boolean; recall: boolean; hop: number; dash: boolean; dead: number; burrow: boolean }
const damp = (o: THREE.Object3D, x: number, y: number, z: number, k: number) => { o.rotation.x += (x - o.rotation.x) * k; o.rotation.y += (y - o.rotation.y) * k; o.rotation.z += (z - o.rotation.z) * k; };

/** Presentation-only animation. Timing always comes from simulation state. */
export function poseHero(r: Rig, p: PoseIn, dt: number) {
  r.t += dt; r.relT += dt; const t = r.t, mv = Math.min(1, p.speed / 3), { j } = r, k = Math.min(1, dt * 16), fast = Math.min(1, dt * 30); r.walk += dt * p.speed * 2.35; const w = r.walk, s = Math.sin(w), br = Math.sin(t * 2.1); const floaty = r.hero === 'oru';
  let bodyY = r.hip + (floaty ? Math.sin(t * 1.8) * 0.09 + 0.06 : Math.abs(Math.cos(w)) * 0.09 * mv + br * 0.012), leanZ = -0.16 * mv, twist = s * 0.12 * mv, aL = [0, 0, s * 0.75 * mv + br * 0.03], aR = [0, 0, -s * 0.55 * mv - br * 0.03], tilt = 0;
  damp(j.legL, 0, 0, -s * 0.85 * mv, k); damp(j.legR, 0, 0, s * 0.85 * mv, k);
  if (r.hero === 'kesh') { aL[2] += 0.25; aR[2] += 0.2; } if (r.hero === 'suri') aR[2] += 0.5; if (r.hero === 'vey') { aL = [-0.3, 0, aL[2] - 0.3 - mv * 0.5]; aR = [0.3, 0, aR[2] - 0.3 - mv * 0.5]; leanZ *= 1.8; }
  if (r.hero === 'brannoch') { aR[2] += 0.35; aL[2] += 0.1; }
  // Basic attack: anticipation then a snapped release.
  if (p.attacking) { const a = p.attack, wind = Math.min(1, a / 0.85); if (r.hero === 'suri') { aR = [0, 0, 1.45]; aL = [0.5, 0, 1.2]; twist = -0.3 * wind; } else if (r.hero === 'oru' || r.hero === 'ilyra') { aR = [0, 0, 0.7 + wind * 1.7]; leanZ += 0.12 * wind; } else if (r.hero === 'vey') { aR = [0.9 * wind, 0, 0.8]; aL = [-0.4, 0, 0.4]; twist = -0.75 * wind; } else { aR = [0.25, 0, 0.4 + 2.2 * wind]; twist = -0.45 * wind; leanZ += 0.18 * wind; } r.swing = 0; }
  else if (r.swing < 1) { r.swing = Math.min(1, r.swing + dt * 5); const q = 1 - r.swing; if (r.hero === 'suri') { aR = [0, 0, 1.45 + 0.35 * q]; } else if (r.hero === 'vey') { aR = [-0.9 * q, 0, 1.1 * q]; twist = 0.8 * q; } else { aR = [0, 0, aR[2] * (1 - q) + 0.35 * q]; twist = 0.4 * q; leanZ -= 0.35 * q; } }
  if (p.cast >= 0 && p.castSlot < 4) { const c = p.cast; if (r.hero === 'brannoch') { aR = [0, 0, 1 + 1.9 * c]; aL = [0, 0, 1 + 1.9 * c]; leanZ += 0.25 * c; if (p.castSlot === 3) bodyY -= 0.28 * c; } else if (r.hero === 'suri') { aR = [0, 0, 1.55]; aL = [0.45, 0, 1.3]; if (p.castSlot === 3) { leanZ = 0.12; bodyY -= 0.12; } } else if (r.hero === 'kesh') { aR = [0.9, 0, 0.9]; twist = -0.9 * c; } else if (r.hero === 'vey') { aR = [0.8, 0, 1.2]; aL = [-0.8, 0, 1.2]; twist = -0.6 * c; } else { aR = [0, 0, 1.2 + 1.5 * c]; aL = [0, 0, 0.6 + 1.4 * c]; bodyY += 0.12 * c; } r.relT = 0; r.relSlot = p.castSlot; }
  else if (r.relT < 0.3) { const q = 1 - r.relT / 0.3; if (r.hero === 'brannoch') { aR = [0, 0, 0.2]; aL = [0, 0, 0.3]; leanZ -= 0.5 * q; bodyY -= 0.1 * q; } else if (r.hero === 'kesh') { aR = [-0.8 * q, 0, 0.9]; twist = 1.4 * q; } else if (r.hero === 'vey') { aR = [-0.8 * q, 0, 1.1]; aL = [0.8 * q, 0, 1.1]; } else { aR = [0, 0, 1.4]; aL = [0, 0, 1.2]; leanZ -= 0.2 * q; } }
  if (p.recall) { aL = [-1.1, 0, 0.6]; aR = [1.1, 0, 0.6]; bodyY += 0.12 + Math.sin(t * 3) * 0.05; }
  if (p.stun) { tilt = Math.sin(t * 9) * 0.1; leanZ = -0.35; aL = [-0.3, 0, -0.2]; aR = [0.3, 0, -0.2]; }
  if (p.dash) { leanZ = -0.65; aL = [-0.2, 0, -1]; aR = [0.2, 0, -1]; }
  if (p.hop > 0) { bodyY += Math.sin(p.hop * Math.PI) * 3.4; aR = [0, 0, 2.7]; aL = [0, 0, 2.6]; leanZ = p.hop > 0.55 ? -0.6 : 0.25; }
  if (p.air) { bodyY += 1.0 + Math.sin(t * 7) * 0.12; tilt = 0.5; aL = [-1, 0, 0.5]; aR = [1, 0, 0.5]; }
  if (p.burrow) bodyY -= 1.7;
  if (p.dead >= 0) { const d = Math.min(1, p.dead / 0.55), e = 1 - (1 - d) * (1 - d); j.body.rotation.z = -e * 1.5; j.body.position.y = r.hip * (1 - e * 0.72); r.ghost.value = Math.max(0, Math.min(1, (p.dead - 1.1) / 0.9)); return; }
  j.body.position.y += (bodyY - j.body.position.y) * (p.hop > 0 ? 1 : k); damp(j.body, tilt, 0, 0, k); damp(j.torso, 0, twist, leanZ, p.attacking ? fast : k); damp(j.armL, aL[0], aL[1], aL[2], fast); damp(j.armR, aR[0], aR[1], aR[2], fast); damp(j.head, 0, -twist * 0.6, -leanZ * 0.7 + br * 0.02, k); damp(j.cape, 0, 0, -0.12 - mv * 0.55 - Math.sin(t * 3 + w) * 0.06 - (p.dash ? 0.6 : 0), Math.min(1, dt * 7));
  j.ex1.rotation.y = t * 1.3; j.ex2.rotation.y = -t * 0.9; j.ex1.position.y = j.ex1.userData.y + Math.sin(t * 2.2) * 0.1; if (r.hero === 'oru') { j.ex1.rotation.y = t * 1.9; j.ex2.rotation.y = -t * 1.5; }
}
/** Portraits are rendered from the real in-game models. */
export function renderPortraits(size = 192): Record<string, string> {
  const out: Record<string, string> = {}; const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(size, size); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.25;
  const bg: Record<HeroId, [string, string]> = { brannoch: ['#4d6b7c', '#1a2430'], suri: ['#a8532c', '#2c1420'], oru: ['#6d58b5', '#1b1436'], kesh: ['#4f7d49', '#13251c'], ilyra: ['#3c55c4', '#1a1140'], vey: ['#2f8f92', '#10222f'] };
  for (const id of Object.keys(DEFS) as HeroId[]) {
    const sc = new THREE.Scene(), cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d')!, gr = x.createRadialGradient(32, 22, 4, 32, 32, 46); gr.addColorStop(0, bg[id][0]); gr.addColorStop(1, bg[id][1]); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; sc.background = tx;
    sc.add(new THREE.HemisphereLight('#cfe4ff', '#4a3a4a', 2.2)); const d = new THREE.DirectionalLight('#fff0d8', 3.4); d.position.set(3, 4, 2.5); sc.add(d); const b = new THREE.DirectionalLight('#7fb8ff', 2.2); b.position.set(-3, 2, -3); sc.add(b);
    const rig = makeHero(id); for (let i = 0; i < 40; i++) poseHero(rig, { speed: 0, attack: 0, attacking: false, cast: -1, castSlot: 0, stun: false, air: false, recall: false, hop: -1, dash: false, dead: -1, burrow: false }, 0.05); rig.yaw.rotation.y = -0.25; sc.add(rig.root); rig.root.updateMatrixWorld(true);
    const h = new THREE.Vector3(); rig.j.head.getWorldPosition(h); const c = new THREE.PerspectiveCamera(30, 1, 0.1, 50); const D = id === 'brannoch' || id === 'kesh' ? 4.0 : 3.3; c.position.set(h.x + D * 0.86, h.y + 0.45, h.z + D * 0.52); c.lookAt(h.x, h.y - 0.05, h.z); r.render(sc, c); out[id] = r.domElement.toDataURL('image/webp', 0.9); tx.dispose();
  }
  r.dispose(); r.forceContextLoss(); return out;
}
