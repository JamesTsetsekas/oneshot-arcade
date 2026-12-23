import * as THREE from 'three';
import { Kit, RIG } from './kit';

/**
 * Helix Directorate: angular modules, exposed actuators, amber-white lamps. Bone-white armor
 * over graphite frames so silhouettes separate cleanly from dark basalt.
 */
const HULL = '#c9c4b6';
const HULL2 = '#a09c90';
const DARK = '#2c3036';
const STEEL = '#6d747c';
const RUST = '#b5642a';
const LAMP = '#ffc36b';

const hull = (k: Kit, c = HULL) => k.mat(c, { r: 0.52, m: 0.25 });
const dark = (k: Kit) => k.mat(DARK, { r: 0.55, m: 0.6 });
const steel = (k: Kit) => k.mat(STEEL, { r: 0.35, m: 0.85 });
const rust = (k: Kit) => k.mat(RUST, { r: 0.6, m: 0.2 });
const lamp = (k: Kit, e = 2.4) => k.mat(LAMP, { r: 0.4, e });
const team = (k: Kit, e = 0.9) => k.mat('#ffffff', { r: 0.45, m: 0.1, e, t: 1 });

/** Reverse-jointed leg made of two struts and a foot pad. */
function leg(k: Kit, x: number, hipY: number, z: number, phase: number, s = 1, amp = 0.55): void {
  k.rig(RIG.leg, [x, hipY, z], phase, amp);
  steel(k).cyl(0.1 * s, 0.1 * s, 0.32 * s, 8, x, hipY, z, 0, 0, Math.PI / 2);
  dark(k).box(0.17 * s, hipY * 0.62, 0.2 * s, x, hipY * 0.72, z - 0.12 * s, -0.42);
  steel(k).cyl(0.075 * s, 0.075 * s, 0.24 * s, 8, x, hipY * 0.46, z - 0.25 * s, 0, 0, Math.PI / 2);
  hull(k, HULL2).box(0.15 * s, hipY * 0.5, 0.16 * s, x, hipY * 0.26, z - 0.1 * s, 0.5);
  dark(k).box(0.26 * s, 0.1 * s, 0.46 * s, x, 0.06 * s, z + 0.06 * s);
}

export function fabricator(k: Kit): void {
  // tracked utility body with a cutter arm and an ore cradle on its back
  k.mirror((s) => {
    dark(k).still().box(0.24, 0.34, 1.05, s * 0.36, 0.2, 0, 0, 0, 0, 0.1);
    steel(k);
    for (let i = -1; i <= 1; i++) k.rig(RIG.wheel, [s * 0.5, 0.18, i * 0.32], 3).cyl(0.13, 0.13, 0.08, 7, s * 0.5, 0.18, i * 0.32, 0, 0, Math.PI / 2);
  });
  hull(k).still().box(0.62, 0.38, 0.7, 0, 0.52, 0.08, 0, 0, 0, 0.1);
  rust(k).box(0.66, 0.1, 0.3, 0, 0.62, 0.1);
  dark(k).box(0.44, 0.22, 0.12, 0, 0.62, 0.42);
  lamp(k, 3).box(0.3, 0.07, 0.04, 0, 0.64, 0.49, 0, 0, 0, 0.01);
  team(k).box(0.68, 0.06, 0.12, 0, 0.74, -0.12, 0, 0, 0, 0.02);
  dark(k).box(0.5, 0.08, 0.36, 0, 0.5, -0.42).box(0.05, 0.28, 0.36, 0.25, 0.62, -0.42).box(0.05, 0.28, 0.36, -0.25, 0.62, -0.42);
  k.rig(RIG.strike, [0.32, 0.6, 0.2], -0.5, 0.4);
  steel(k).box(0.1, 0.1, 0.5, 0.36, 0.72, 0.42, 0.2).cyl(0.05, 0.02, 0.24, 6, 0.36, 0.6, 0.76, Math.PI / 2);
  lamp(k, 4).sph(0.045, 0.36, 0.6, 0.9, 1, 1, 1, 6);
}

export function kestrel(k: Kit): void {
  // low three-wheeled dart
  const wheel = (x: number, z: number, r: number, w: number) => {
    dark(k).rig(RIG.wheel, [x, r, z], 2.2).cyl(r, r, w, 12, x, r, z, 0, 0, Math.PI / 2);
    steel(k).cyl(r * 0.5, r * 0.5, w + 0.04, 6, x, r, z, 0, 0, Math.PI / 2);
  };
  wheel(0.55, -0.42, 0.3, 0.2);
  wheel(-0.55, -0.42, 0.3, 0.2);
  wheel(0, 0.72, 0.24, 0.16);
  hull(k).still().plate([[-0.3, -0.7], [0.3, -0.7], [0.42, -0.2], [0.14, 0.85], [-0.14, 0.85], [-0.42, -0.2]], 0.2, 0, 0.34, 0, 0.05);
  rust(k).plate([[-0.2, -0.55], [0.2, -0.55], [0.1, 0.4], [-0.1, 0.4]], 0.08, 0, 0.54, 0, 0.03);
  dark(k).box(0.28, 0.16, 0.36, 0, 0.6, 0.02, -0.15);
  lamp(k, 3).box(0.2, 0.06, 0.05, 0, 0.42, 0.88, 0, 0, 0, 0.01);
  team(k).box(0.86, 0.05, 0.08, 0, 0.52, -0.6, 0, 0, 0, 0.02);
  k.rig(RIG.turret, [0, 0.7, -0.18], 1);
  steel(k).cyl(0.14, 0.18, 0.12, 8, 0, 0.72, -0.18);
  dark(k).box(0.07, 0.08, 0.56, 0.12, 0.78, 0.08).box(0.07, 0.08, 0.56, -0.12, 0.78, 0.08);
  k.rig(RIG.spin, [0, 1.0, -0.5], 2.4);
  steel(k).cyl(0.02, 0.02, 0.5, 5, 0, 0.82, -0.5).box(0.46, 0.05, 0.16, 0, 1.08, -0.5, 0.3);
}

export function bulwark(k: Kit): void {
  leg(k, 0.36, 0.78, 0, 0);
  leg(k, -0.36, 0.78, 0, Math.PI);
  k.still();
  dark(k).box(0.52, 0.24, 0.42, 0, 0.82, 0);
  hull(k).box(0.84, 0.54, 0.6, 0, 1.2, 0, 0.08, 0, 0, 0.12);
  rust(k).box(0.5, 0.18, 0.1, 0, 1.12, 0.32);
  dark(k).box(0.6, 0.4, 0.26, 0, 1.24, -0.4);
  k.mirror((s) => { hull(k, HULL2).box(0.28, 0.4, 0.5, s * 0.56, 1.32, 0.0, 0, 0, s * -0.14, 0.09); team(k).box(0.05, 0.24, 0.34, s * 0.715, 1.32, 0, 0, 0, s * -0.14, 0.02); });
  hull(k).box(0.32, 0.24, 0.32, 0, 1.58, 0.06, 0, 0, 0, 0.07);
  lamp(k, 3.4).box(0.24, 0.06, 0.05, 0, 1.58, 0.225, 0, 0, 0, 0.01);
  // rifle slung on the right
  k.rig(RIG.recoil, [0, 0, 0], 1);
  dark(k).box(0.17, 0.22, 0.7, 0.56, 1.02, 0.36);
  steel(k).cyl(0.055, 0.055, 0.66, 8, 0.56, 1.05, 0.98, Math.PI / 2);
  rust(k).box(0.19, 0.1, 0.24, 0.56, 1.02, 0.5);
  // fold-out brace struts
  k.mirror((s) => { k.rig(RIG.mode, [s * 0.3, 0.8, -0.25], 0.95); steel(k).box(0.1, 0.09, 0.8, s * 0.3, 0.86, -0.5, 1.35); });
}

export function arclancer(k: Kit): void {
  // tall tripod-hipped walker carrying one very long emitter
  leg(k, 0.42, 1.0, 0.05, 0, 1.12, 0.42);
  leg(k, -0.42, 1.0, 0.05, Math.PI, 1.12, 0.42);
  k.still();
  dark(k).cyl(0.36, 0.44, 0.3, 6, 0, 1.08, 0);
  hull(k).plate([[-0.42, -0.5], [0.42, -0.5], [0.5, 0.1], [0.2, 0.5], [-0.2, 0.5], [-0.5, 0.1]], 0.46, 0, 1.2, 0, 0.08);
  team(k).box(0.62, 0.06, 0.12, 0, 1.68, -0.3, 0, 0, 0, 0.02);
  steel(k).cyl(0.2, 0.2, 0.5, 8, -0.34, 1.5, -0.34).cyl(0.2, 0.2, 0.5, 8, 0.0, 1.5, -0.48);
  k.mat('#8fd8ff', { e: 1.2, r: 0.3 }).cyl(0.21, 0.21, 0.08, 8, -0.34, 1.62, -0.34).cyl(0.21, 0.21, 0.08, 8, 0, 1.62, -0.48);
  k.rig(RIG.recoil, [0, 0, 0], 1.6);
  dark(k).box(0.26, 0.3, 0.8, 0.44, 1.62, 0.1);
  hull(k, HULL2).box(0.18, 0.12, 1.3, 0.44, 1.76, 0.86);
  hull(k, HULL2).box(0.18, 0.12, 1.3, 0.44, 1.5, 0.86);
  k.mat('#a8e4ff', { e: 2.6, r: 0.3 }).box(0.06, 0.08, 1.24, 0.44, 1.63, 0.86, 0, 0, 0, 0.02);
  steel(k).torus(0.16, 0.035, 0.44, 1.63, 0.7).torus(0.16, 0.035, 0.44, 1.63, 1.1);
  k.still();
  lamp(k, 3).box(0.2, 0.06, 0.05, -0.12, 1.46, 0.56, 0, 0, 0, 0.01);
}

export function menderrig(k: Kit): void {
  // wide carrier with a gyro ring of repair light
  k.mirror((s) => {
    dark(k).still().box(0.3, 0.36, 1.4, s * 0.55, 0.22, 0, 0, 0, 0, 0.12);
    for (let i = 0; i < 4; i++) steel(k).rig(RIG.wheel, [s * 0.72, 0.18, -0.48 + i * 0.32], 3).cyl(0.14, 0.14, 0.06, 7, s * 0.72, 0.18, -0.48 + i * 0.32, 0, 0, Math.PI / 2);
  });
  hull(k).still().box(0.9, 0.34, 1.3, 0, 0.52, 0, 0, 0, 0, 0.1).box(0.7, 0.26, 0.42, 0, 0.76, 0.42, 0, 0, 0, 0.08);
  lamp(k, 3).box(0.46, 0.06, 0.04, 0, 0.8, 0.64, 0, 0, 0, 0.01);
  team(k).box(0.96, 0.06, 0.12, 0, 0.7, -0.52, 0, 0, 0, 0.02);
  dark(k).cyl(0.3, 0.36, 0.16, 10, 0, 0.76, -0.16);
  k.mat('#9dffd6', { e: 2.4, r: 0.3 }).rig(RIG.pulse, [0, 1.16, -0.16], 0.08).ico(0.2, 0, 1.16, -0.16, 1, 1, 1, 1);
  steel(k).rig(RIG.spin, [0, 1.16, -0.16], 1.6).torus(0.4, 0.045, 0, 1.16, -0.16, 0.5);
  steel(k).rig(RIG.spin, [0, 1.16, -0.16], -2.1).torus(0.52, 0.035, 0, 1.16, -0.16, 1.2);
}

export function mortarcrawler(k: Kit): void {
  k.mirror((s) => {
    dark(k).still().box(0.38, 0.46, 2.0, s * 0.74, 0.3, 0, 0, 0, 0, 0.15);
    steel(k);
    for (let i = 0; i < 5; i++) k.rig(RIG.wheel, [s * 0.95, 0.24, -0.74 + i * 0.37], 2.6).cyl(0.17, 0.17, 0.06, 7, s * 0.95, 0.24, -0.74 + i * 0.37, 0, 0, Math.PI / 2);
    // stabilizer spades swing down when deployed
    k.rig(RIG.deploy, [s * 0.62, 0.62, -0.9], -1.5);
    hull(k, HULL2).box(0.24, 0.12, 0.9, s * 0.62, 1.02, -1.1, 1.35);
    rust(k).box(0.36, 0.1, 0.3, s * 0.62, 1.42, -1.18, 1.35);
  });
  hull(k).still().box(1.16, 0.42, 1.8, 0, 0.62, 0, 0, 0, 0, 0.12).box(0.9, 0.24, 0.5, 0, 0.88, 0.72, 0.25, 0, 0, 0.08);
  lamp(k, 3).box(0.5, 0.06, 0.05, 0, 0.72, 0.94, 0, 0, 0, 0.01);
  team(k).box(1.2, 0.06, 0.16, 0, 0.84, -0.7, 0, 0, 0, 0.02);
  k.rig(RIG.turret, [0, 0.9, -0.1], 2);
  dark(k).cyl(0.46, 0.54, 0.22, 10, 0, 0.92, -0.1);
  hull(k, HULL2).box(0.24, 0.6, 0.5, 0.36, 1.16, -0.1, 0, 0, 0, 0.08).box(0.24, 0.6, 0.5, -0.36, 1.16, -0.1, 0, 0, 0, 0.08);
  steel(k).cyl(0.22, 0.27, 1.5, 10, 0, 1.62, 0.32, 0.72);
  dark(k).cyl(0.27, 0.27, 0.24, 10, 0, 2.12, 0.76, 0.72);
  rust(k).cyl(0.26, 0.26, 0.12, 10, 0, 1.5, 0.21, 0.72);
}

export function aegisframe(k: Kit): void {
  // broad-shouldered heavy with a segmented projector on the left arm
  leg(k, 0.62, 1.15, 0, 0, 1.8, 0.4);
  leg(k, -0.62, 1.15, 0, Math.PI, 1.8, 0.4);
  k.still();
  dark(k).box(1.0, 0.4, 0.8, 0, 1.26, 0, 0, 0, 0, 0.12);
  hull(k).box(1.5, 0.86, 1.05, 0, 1.86, 0, 0.06, 0, 0, 0.2);
  rust(k).box(0.8, 0.22, 0.14, 0, 1.66, 0.56);
  hull(k, HULL2).box(0.6, 0.34, 0.5, 0, 2.42, 0.1, 0, 0, 0, 0.12);
  lamp(k, 3.6).box(0.42, 0.08, 0.05, 0, 2.42, 0.37, 0, 0, 0, 0.01);
  k.mirror((s) => { hull(k).box(0.6, 0.56, 0.86, s * 0.98, 2.14, 0, 0, 0, s * -0.12, 0.15); team(k).box(0.62, 0.07, 0.6, s * 0.98, 2.45, 0, 0, 0, s * -0.12, 0.02); });
  dark(k).box(0.8, 0.6, 0.4, 0, 1.96, -0.66, 0, 0, 0, 0.1);
  k.mirror((s) => lamp(k, 1.6).cyl(0.12, 0.12, 0.1, 8, s * 0.22, 2.0, -0.88, Math.PI / 2));
  // rotary driver
  k.rig(RIG.recoil, [0, 0, 0], 0.8);
  dark(k).box(0.36, 0.4, 0.8, 1.02, 1.5, 0.4, 0, 0, 0, 0.08);
  for (let i = 0; i < 4; i++) steel(k).cyl(0.055, 0.055, 0.8, 6, 1.02 + Math.cos(i * 1.571) * 0.11, 1.5 + Math.sin(i * 1.571) * 0.11, 1.1, Math.PI / 2);
  dark(k).cyl(0.2, 0.2, 0.1, 10, 1.02, 1.5, 1.2, Math.PI / 2);
  // shield projector: three emissive slats
  k.still();
  dark(k).box(0.3, 0.3, 0.9, -1.04, 1.5, 0.4, 0, 0, 0, 0.07);
  for (let i = -1; i <= 1; i++) { hull(k, HULL2).box(0.34, 0.86, 0.12, -1.04 + i * 0.4, 1.5, 1.0 - Math.abs(i) * 0.12, 0, i * 0.4, 0, 0.04); team(k, 1.6).box(0.12, 0.7, 0.05, -1.04 + i * 0.4, 1.5, 1.08 - Math.abs(i) * 0.12, 0, i * 0.4, 0, 0.02); }
}

// ── structures ───────────────────────────────────────────────────────────

/** Octagonal foundation slab with perimeter lamps shared by all Directorate buildings. */
function slab(k: Kit, half: number, h = 0.3): void {
  const c = half * 0.35;
  dark(k).still().plate([[-half + c, -half], [half - c, -half], [half, -half + c], [half, half - c], [half - c, half], [-half + c, half], [-half, half - c], [-half, -half + c]], h, 0, 0, 0, 0.08);
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) lamp(k, 2.2).box(0.16, 0.1, 0.16, x * (half - c * 0.55), h + 0.04, z * (half - c * 0.55), 0, 0.785, 0, 0.02);
}

export function corerelay(k: Kit): void {
  slab(k, 3.4, 0.4);
  hull(k).plate([[-2.1, -1.5], [-1.5, -2.1], [1.5, -2.1], [2.1, -1.5], [2.1, 1.5], [1.5, 2.1], [-1.5, 2.1], [-2.1, 1.5]], 1.5, 0, 0.4, 0, 0.18);
  dark(k).cyl(1.75, 1.95, 0.3, 8, 0, 2.0, 0, 0, Math.PI / 8);
  hull(k, HULL2).cyl(1.3, 1.65, 1.1, 8, 0, 2.65, 0, 0, Math.PI / 8);
  // four buttress arms holding the relay spindle
  for (let i = 0; i < 4; i++) k.at(0, 0, 0, () => {
    hull(k).box(0.56, 2.6, 0.7, 0, 1.7, 2.35, -0.28, 0, 0, 0.14);
    steel(k).box(0.26, 1.7, 0.26, 0, 3.4, 1.5, -0.62);
    team(k).box(0.6, 0.12, 0.3, 0, 2.6, 2.32, -0.28, 0, 0, 0.03);
    rust(k).box(0.6, 0.3, 0.74, 0, 0.8, 2.6, -0.28, 0, 0, 0.06);
    dark(k).box(0.9, 0.7, 0.3, 0, 0.75, 2.05);
    lamp(k, 2.6).box(0.6, 0.12, 0.05, 0, 0.98, 2.22, 0, 0, 0, 0.01);
  }, (i * Math.PI) / 2);
  dark(k).cyl(0.55, 0.8, 0.7, 8, 0, 3.5, 0);
  lamp(k, 2.8).cyl(0.34, 0.34, 1.5, 8, 0, 4.4, 0);
  steel(k).rig(RIG.spin, [0, 4.4, 0], 0.8).torus(0.9, 0.1, 0, 4.4, 0, Math.PI / 2 + 0.2, 0, 0, Math.PI * 2, 24);
  steel(k).rig(RIG.spin, [0, 4.4, 0], -0.6).torus(1.2, 0.07, 0, 4.4, 0, Math.PI / 2 - 0.3, 0, 0, Math.PI * 2, 28);
  hull(k).still().cyl(0.2, 0.5, 0.5, 8, 0, 5.35, 0);
}

export function gridpylon(k: Kit): void {
  slab(k, 1.35, 0.24);
  hull(k).box(0.9, 0.7, 0.9, 0, 0.55, 0, 0, 0.785, 0, 0.14);
  for (let i = 0; i < 3; i++) k.at(0, 0, 0, () => { steel(k).box(0.12, 2.2, 0.16, 0, 1.7, 0.42, -0.16); rust(k).box(0.2, 0.3, 0.26, 0, 0.95, 0.56, -0.16); }, (i * Math.PI * 2) / 3);
  dark(k).cyl(0.3, 0.2, 0.24, 6, 0, 2.7, 0);
  team(k, 1.6).rig(RIG.pulse, [0, 3.15, 0], 0.07).ico(0.28, 0, 3.15, 0, 1, 1.4, 1);
  steel(k).rig(RIG.spin, [0, 3.15, 0], 1.2).torus(0.52, 0.045, 0, 3.15, 0, Math.PI / 2);
}

export function assemblybay(k: Kit): void {
  slab(k, 2.4, 0.3);
  hull(k).box(1.0, 2.1, 3.8, 1.5, 1.3, -0.1, 0, 0, 0, 0.18).box(1.0, 2.1, 3.8, -1.5, 1.3, -0.1, 0, 0, 0, 0.18);
  dark(k).box(2.4, 1.9, 0.6, 0, 1.2, -1.6);
  hull(k, HULL2).box(4.2, 0.34, 1.0, 0, 2.5, -0.9, 0, 0, 0, 0.1).box(4.2, 0.3, 0.6, 0, 2.48, 0.9, 0, 0, 0, 0.1);
  rust(k).box(0.5, 0.36, 0.5, 0.6, 2.86, -0.9).box(0.5, 0.36, 0.5, -0.6, 2.86, -0.9);
  k.mirror((s) => {
    team(k).box(0.08, 0.18, 3.0, s * 2.02, 1.9, -0.1, 0, 0, 0, 0.02);
    lamp(k, 2.6).box(0.05, 0.9, 0.14, s * 0.98, 1.3, 1.72, 0, 0, 0, 0.01);
    steel(k).cyl(0.22, 0.26, 1.3, 8, s * 1.5, 2.7, -1.4);
    dark(k).box(0.8, 0.16, 0.8, s * 1.5, 2.4, 0.4);
  });
  // gantry crane that works while the bay is powered
  steel(k).rig(RIG.sway, [0, 0, 0], 0.35, 1.5).box(0.2, 0.2, 1.8, 0, 2.2, 0).cyl(0.05, 0.05, 0.8, 5, 0, 1.75, 0.4);
  lamp(k, 3).sph(0.09, 0, 1.34, 0.4, 1, 1, 1, 6);
  dark(k).still().box(1.9, 0.08, 2.6, 0, 0.36, 0.7);
  for (let i = 0; i < 4; i++) lamp(k, 1.4).box(1.5, 0.03, 0.07, 0, 0.42, 0.1 + i * 0.52, 0, 0, 0, 0.005);
}

export function fluxtap(k: Kit): void {
  slab(k, 1.4, 0.22);
  for (let i = 0; i < 4; i++) k.at(0, 0, 0, () => { hull(k).box(0.34, 1.2, 0.5, 0, 0.75, 1.0, -0.32, 0, 0, 0.09); steel(k).box(0.14, 0.7, 0.14, 0, 1.55, 0.62, -0.8); }, i * 1.571 + 0.785);
  dark(k).cyl(0.62, 0.8, 0.5, 8, 0, 0.5, 0);
  k.mat('#c9f24a', { e: 1.9, r: 0.25 }).rig(RIG.pulse, [0, 1.2, 0], 0.05, 1).cyl(0.42, 0.42, 1.1, 10, 0, 1.2, 0, 0, 0, 0, false);
  hull(k, HULL2).still().cyl(0.5, 0.5, 0.18, 8, 0, 1.82, 0);
  team(k).torus(0.52, 0.06, 0, 1.94, 0, Math.PI / 2);
  steel(k).rig(RIG.spin, [0, 2.2, 0], 3).box(0.9, 0.07, 0.16, 0, 2.12, 0).box(0.16, 0.07, 0.9, 0, 2.12, 0);
}

export function signalfoundry(k: Kit): void {
  slab(k, 2.4, 0.3);
  hull(k).box(2.6, 1.5, 2.2, -0.5, 1.05, -0.4, 0, 0, 0, 0.2);
  hull(k, HULL2).box(1.5, 0.9, 1.6, -0.6, 2.1, -0.5, 0, 0, 0, 0.16);
  dark(k).box(1.4, 1.1, 1.2, 1.3, 0.85, 1.0, 0, 0, 0, 0.12).box(1.6, 0.9, 0.9, -0.8, 0.75, 1.3, 0, 0, 0, 0.1);
  lamp(k, 2.6).box(1.1, 0.12, 0.05, -0.8, 0.95, 1.78, 0, 0, 0, 0.01).box(0.05, 0.12, 0.8, 2.03, 1.0, 1.0, 0, 0, 0, 0.01);
  team(k).box(2.7, 0.1, 0.4, -0.5, 1.7, 0.5, 0, 0, 0, 0.02);
  // furnace stack and tracking dish
  steel(k).cyl(0.3, 0.38, 2.0, 10, 1.4, 2.0, -1.2);
  k.mat('#ff9a3c', { e: 2.6 }).cyl(0.24, 0.24, 0.08, 10, 1.4, 3.02, -1.2);
  rust(k).cyl(0.42, 0.42, 0.2, 10, 1.4, 1.6, -1.2);
  k.rig(RIG.spin, [-0.6, 2.7, -0.5], 0.5);
  dark(k).cyl(0.16, 0.24, 0.5, 8, -0.6, 2.75, -0.5);
  hull(k).geo(new THREE.SphereGeometry(0.95, 14, 5, 0, Math.PI * 2, 0, 0.95), -0.6, 3.05, -0.35, 2.3, 0, 0, 1, 0.8, 1);
  steel(k).cyl(0.03, 0.03, 0.9, 5, -0.6, 3.35, 0.05, 0.85);
  lamp(k, 4).sph(0.09, -0.6, 3.65, 0.38, 1, 1, 1, 6);
}

export function sentryarc(k: Kit): void {
  slab(k, 0.92, 0.22);
  hull(k).cyl(0.5, 0.7, 0.8, 6, 0, 0.6, 0);
  rust(k).cyl(0.56, 0.56, 0.14, 6, 0, 0.92, 0);
  k.rig(RIG.turret, [0, 1.2, 0], 1);
  dark(k).cyl(0.34, 0.4, 0.3, 8, 0, 1.12, 0);
  hull(k).box(0.7, 0.5, 0.8, 0, 1.5, -0.05, 0, 0, 0, 0.12);
  team(k).box(0.74, 0.07, 0.3, 0, 1.74, -0.2, 0, 0, 0, 0.02);
  steel(k).cyl(0.08, 0.08, 1.0, 8, 0.18, 1.5, 0.78, Math.PI / 2).cyl(0.08, 0.08, 1.0, 8, -0.18, 1.5, 0.78, Math.PI / 2);
  dark(k).box(0.56, 0.24, 0.2, 0, 1.5, 0.95);
  lamp(k, 3).box(0.14, 0.09, 0.05, 0, 1.68, 0.37, 0, 0, 0, 0.01);
}

