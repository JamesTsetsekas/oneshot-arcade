import { Kit, RIG } from './kit';

const ORE = '#a9ecff';
const FLUX = '#c9f24a';

export function ore(k: Kit): void {
  k.mat('#39434a', { r: 0.9 }).ico(0.75, 0, 0.05, 0, 1.25, 0.4, 1.2).ico(0.5, 0.5, 0.06, -0.4, 1.1, 0.5, 1);
  const c = (r: number, h: number, x: number, z: number, rx: number, rz: number, e: number, col = ORE) => k.mat(col, { r: 0.12, m: 0.15, e }).crystal(r, h, x, 0.05, z, rx, x * 2, rz);
  c(0.36, 1.9, 0, 0, 0.08, -0.1, 0.5);
  c(0.27, 1.35, 0.42, 0.2, 0.25, -0.45, 0.42, '#c8f4ff');
  c(0.25, 1.2, -0.44, 0.14, 0.15, 0.5, 0.42);
  c(0.2, 0.95, 0.1, -0.52, -0.55, -0.1, 0.36, '#d9f0ff');
  c(0.18, 0.8, -0.2, 0.55, 0.6, 0.2, 0.36);
  c(0.14, 0.6, 0.66, -0.34, -0.3, -0.7, 0.3, '#c8f4ff');
}

export function vent(k: Kit): void {
  k.mat('#30363a', { r: 0.95 });
  for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; k.ico(0.42 + (i % 3) * 0.1, Math.sin(a) * 1.1, 0.1, Math.cos(a) * 1.1, 1.1, 0.7 + (i % 2) * 0.35, 1, 0, i, i * 2, 0); }
  k.mat(FLUX, { e: 1.5, r: 0.4 }).cyl(0.78, 0.78, 0.12, 12, 0, 0.12, 0);
  k.mat(FLUX, { e: 0.9, r: 0.2 }).crystal(0.12, 0.7, 0.86, 0.2, 0.62, 0.3, 0, -0.4).crystal(0.1, 0.55, -0.9, 0.2, -0.5, -0.3, 0, 0.5);
}

export function pylon(k: Kit): void {
  // neutral watch pylon: older than either faction, stone and light
  k.mat('#4b5359', { r: 0.85 }).still().cyl(1.35, 1.5, 0.35, 6, 0, 0.17, 0).cyl(1.0, 1.15, 0.3, 6, 0, 0.48, 0);
  for (let i = 0; i < 3; i++) k.at(0, 0, 0, () => { k.mat('#8b9698', { r: 0.6 }).box(0.34, 2.9, 0.5, 0, 1.9, 0.72, 0.12, 0, 0, 0.08); k.mat('#ffffff', { e: 1.5, t: 1 }).box(0.08, 2.1, 0.06, 0, 1.95, 0.98, 0.12, 0, 0, 0.01); }, (i * 6.283) / 3);
  k.mat('#ffffff', { e: 2.4, t: 1 }).rig(RIG.pulse, [0, 3.7, 0], 0.08).ico(0.42, 0, 3.7, 0, 1, 1.5, 1);
  k.mat('#8b9698', { r: 0.5 }).rig(RIG.spin, [0, 3.7, 0], 0.7).torus(0.85, 0.07, 0, 3.7, 0, Math.PI / 2 + 0.25, 0, 0, 6.283, 6);
}

export function pod(k: Kit): void {
  k.mat('#7d7468', { r: 0.6, m: 0.4 }).box(0.8, 0.5, 1.1, 0, 0.3, 0, 0.12, 0.3, 0.1, 0.12);
  k.mat('#33383c', { r: 0.7, m: 0.5 }).box(0.86, 0.16, 0.3, 0, 0.34, 0.1, 0.12, 0.3, 0.1);
  k.mat('#ffe3a1', { e: 3 }).rig(RIG.pulse, [0, 0.62, 0], 0.25).sph(0.1, 0.05, 0.64, 0.05, 1, 1, 1, 8);
}

export function barrier(k: Kit): void {
  const c = (r: number, h: number, x: number, z: number, rx: number, rz: number) => k.mat('#3fb7ac', { r: 0.15, m: 0.1, e: 0.35 }).crystal(r, h, x, -0.1, z, rx, x + z, rz, 6);
  k.mat('#2c3438', { r: 0.95 }).ico(1.7, 0, 0, 0, 1.2, 0.4, 1.2);
  c(0.75, 3.4, 0, 0, 0.05, 0.05); c(0.6, 2.7, 1.1, 0.4, 0.15, -0.25); c(0.62, 2.9, -1.0, -0.5, -0.1, 0.22); c(0.5, 2.1, 0.5, -1.2, -0.35, -0.1);
  c(0.5, 2.2, -0.6, 1.2, 0.3, 0.15); c(0.38, 1.6, 1.4, -0.9, -0.3, -0.4); c(0.38, 1.6, -1.5, 0.8, 0.2, 0.45);
}

export function spike(k: Kit): void {
  k.mat('#6d747c', { r: 0.4, m: 0.8 }).cyl(0.03, 0.09, 1.0, 6, 0, 0.5, 0).box(0.36, 0.05, 0.05, 0, 0.3, 0).box(0.05, 0.05, 0.36, 0, 0.3, 0);
  k.mat('#ffffff', { e: 2.6, t: 1 }).rig(RIG.pulse, [0, 1.1, 0], 0.2).sph(0.1, 0, 1.1, 0, 1, 1, 1, 8);
}

/** Erupting roots and shards for Rift Stag strikes. */
export function shards(k: Kit): void {
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const r = 0.25 + (i / 9) * 1.5;
    k.mat(i % 2 ? '#7a4fc0' : '#4b3a55', { r: 0.4, e: i % 2 ? 1.4 : 0.1 }).crystal(0.17 + (i % 3) * 0.06, 2.0 - r * 0.65, Math.sin(a) * r, 0, Math.cos(a) * r, Math.cos(a) * 0.35, a, -Math.sin(a) * 0.35, 4);
  }
}

/** Mortar shell and generic debris chunk. */
export function shell(k: Kit): void {
  k.mat('#3a3f45', { r: 0.5, m: 0.6 }).sph(0.2, 0, 0, 0, 1, 1, 1.5, 8);
  k.mat('#ffb45a', { e: 3 }).sph(0.13, 0, 0, -0.26, 1, 1, 1, 6);
}

/** Load carried by workers. */
export function loadOre(k: Kit): void {
  k.mat(ORE, { r: 0.12, e: 0.7 }).crystal(0.13, 0.42, 0, 0, 0, 0.2, 0, 0.2).crystal(0.1, 0.34, 0.12, 0, 0.05, 0, 0, -0.5).crystal(0.1, 0.3, -0.1, 0, -0.06, -0.3, 0, 0.5);
}
export function loadFlux(k: Kit): void {
  k.mat('#33383c', { r: 0.5, m: 0.5 }).cyl(0.13, 0.13, 0.34, 8, 0, 0.18, 0);
  k.mat(FLUX, { e: 1.8 }).cyl(0.14, 0.14, 0.16, 8, 0, 0.19, 0);
}
