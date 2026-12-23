import * as THREE from 'three';
import { Kit, RIG } from './kit';

/**
 * Verdant Chorus: layered membranes over dark sinew, asymmetrical branches, violet light.
 * Everything breathes, sways or flaps; nothing is boxy.
 */
const SINEW = '#3a2f3f';
const BARK = '#5c4a52';
const SHELL = '#7fa06a';
const SHELL2 = '#a9bf86';
const MEM = '#c4a2d8';
const GLOW = '#b06bff';

const sinew = (k: Kit) => k.mat(SINEW, { r: 0.7 });
const bark = (k: Kit) => k.mat(BARK, { r: 0.8 });
const shell = (k: Kit, c = SHELL) => k.mat(c, { r: 0.42, m: 0.05 });
const mem = (k: Kit, e = 0.25) => k.mat(MEM, { r: 0.35, e });
const glow = (k: Kit, e = 2.2) => k.mat(GLOW, { r: 0.4, e });
const team = (k: Kit, e = 1.1) => k.mat('#ffffff', { r: 0.4, e, t: 1 });

/** Curved insectile limb. */
function limb(k: Kit, x: number, y: number, z: number, outX: number, footZ: number, phase: number, r = 0.08, amp = 0.5): void {
  k.rig(RIG.leg, [x, y, z], phase, amp);
  const s = Math.sign(outX);
  sinew(k).tube([[x, y, z], [x + outX * 0.6, y + 0.18, z + footZ * 0.4], [x + outX, y * 0.45, z + footZ * 0.8], [x + outX * 1.05 + s * 0.02, 0.02, z + footZ]], r, r * 0.35, 8, 5);
}

export function tender(k: Kit): void {
  // hunched gardener with a basket of membranes
  limb(k, 0.16, 0.5, 0.16, 0.34, 0.2, 0, 0.06);
  limb(k, -0.16, 0.5, 0.16, -0.34, 0.2, Math.PI, 0.06);
  limb(k, 0.16, 0.5, -0.12, 0.34, -0.26, Math.PI, 0.06);
  limb(k, -0.16, 0.5, -0.12, -0.34, -0.26, 0, 0.06);
  shell(k).still().sph(0.32, 0, 0.62, -0.02, 0.95, 0.72, 1.25, 12);
  shell(k, SHELL2).sph(0.18, 0, 0.72, 0.4, 1, 0.9, 1.1, 10);
  glow(k, 2.8).sph(0.05, 0.09, 0.78, 0.54, 1, 1, 1, 6).sph(0.05, -0.09, 0.78, 0.54, 1, 1, 1, 6);
  team(k).petal(0.5, 0.3, 0.12, 0, 0.86, -0.1, 0.1, Math.PI, 0);
  k.rig(RIG.sway, [0, 0, 0], 0.05, 1);
  mem(k).petal(0.44, 0.34, 0.3, 0.14, 0.8, -0.24, -0.3, 2.6).petal(0.44, 0.34, 0.3, -0.14, 0.8, -0.24, -0.3, -2.6);
  k.mirror((s) => { k.rig(RIG.strike, [s * 0.18, 0.66, 0.34], -0.4, 0.5); sinew(k).tube([[s * 0.18, 0.62, 0.34], [s * 0.3, 0.6, 0.6], [s * 0.14, 0.4, 0.78]], 0.05, 0.02, 6, 5); });
}

export function glimmerwing(k: Kit): void {
  shell(k, SHELL2).still().sph(0.17, 0, 0, 0.1, 0.9, 0.85, 1.7, 10);
  glow(k, 3).sph(0.14, 0, -0.02, -0.28, 0.9, 0.9, 1.5, 8);
  glow(k, 3).sph(0.04, 0.08, 0.05, 0.36, 1, 1, 1, 6).sph(0.04, -0.08, 0.05, 0.36, 1, 1, 1, 6);
  k.mirror((s) => {
    k.rig(RIG.flap, [s * 0.08, 0.06, 0], s * 0.6, 9);
    mem(k, 0.6).petal(1.15, 0.42, 0.12, s * 0.08, 0.06, 0.12, 0, s * 1.35, 0, 0.02);
    k.rig(RIG.flap, [s * 0.08, 0.04, -0.1], s * 0.5, 9);
    team(k, 0.8).petal(0.8, 0.32, 0.06, s * 0.08, 0.04, -0.1, 0, s * 1.95, 0, 0.02);
  });
  k.rig(RIG.sway, [0, 0, 0], 0.09, 2);
  sinew(k).tube([[0, -0.02, -0.4], [0.06, -0.22, -0.66], [-0.04, -0.4, -0.8]], 0.035, 0.01, 6, 4).tube([[0, -0.02, -0.35], [-0.1, -0.24, -0.5], [0, -0.44, -0.6]], 0.03, 0.01, 6, 4);
}

export function thornling(k: Kit): void {
  limb(k, 0.14, 0.44, 0.22, 0.32, 0.26, 0, 0.065, 0.8);
  limb(k, -0.14, 0.44, 0.22, -0.32, 0.26, Math.PI, 0.065, 0.8);
  limb(k, 0.14, 0.44, -0.18, 0.34, -0.22, Math.PI, 0.075, 0.8);
  limb(k, -0.14, 0.44, -0.18, -0.34, -0.22, 0, 0.075, 0.8);
  shell(k, '#6b8f5c').still().sph(0.26, 0, 0.54, -0.04, 0.95, 0.8, 1.7, 10);
  shell(k, SHELL2).petal(0.62, 0.4, 0.14, 0, 0.66, 0.24, 0.15, Math.PI);
  team(k).petal(0.34, 0.2, 0.05, 0, 0.8, 0.1, 0.1, Math.PI);
  // thorn crest
  bark(k);
  for (let i = 0; i < 4; i++) k.cyl(0, 0.05, 0.34 - i * 0.04, 4, 0, 0.88 - i * 0.05, 0.08 - i * 0.2, -0.6);
  shell(k).sph(0.15, 0, 0.56, 0.5, 0.9, 0.8, 1.3, 8);
  glow(k, 3).sph(0.035, 0.08, 0.62, 0.62, 1, 1, 1, 5).sph(0.035, -0.08, 0.62, 0.62, 1, 1, 1, 5);
  k.mirror((s) => { k.rig(RIG.strike, [s * 0.14, 0.6, 0.36], -0.9, 0.8); k.mat('#e6d9b8', { r: 0.35 }).tube([[s * 0.16, 0.56, 0.36], [s * 0.34, 0.66, 0.66], [s * 0.12, 0.42, 1.0]], 0.06, 0.01, 7, 5); });
}

export function sporecaster(k: Kit): void {
  // upright stalk with a bell-shaped spore organ
  limb(k, 0.12, 0.6, 0.05, 0.3, 0.26, 0, 0.07);
  limb(k, -0.12, 0.6, 0.05, -0.3, 0.26, Math.PI, 0.07);
  limb(k, 0, 0.6, -0.1, 0.02, -0.46, Math.PI / 2, 0.07);
  bark(k).still().tube([[0, 0.55, -0.06], [0.04, 0.9, -0.12], [0, 1.24, 0.04]], 0.16, 0.13, 8, 7);
  shell(k).sph(0.24, 0, 0.72, -0.06, 1, 0.9, 1, 10);
  team(k).torus(0.21, 0.04, 0.02, 0.98, -0.1, Math.PI / 2 - 0.2);
  k.rig(RIG.recoil, [0, 0, 0], 0.8);
  shell(k, SHELL2).geo(new THREE.CylinderGeometry(0.4, 0.14, 0.52, 12, 1, true), 0, 1.36, 0.28, 1.25);
  mem(k, 0.5).geo(new THREE.CylinderGeometry(0.38, 0.12, 0.5, 12, 1, true), 0, 1.36, 0.28, 1.25, 0, 0, -1, 1, 1);
  glow(k, 3).rig(RIG.pulse, [0, 1.36, 0.3], 0.18, 1).sph(0.15, 0, 1.36, 0.3, 1, 1, 1, 8);
  k.rig(RIG.sway, [0, 0, 0], 0.07, 1.4);
  mem(k).petal(0.6, 0.32, 0.3, 0.12, 1.3, -0.04, -0.7, 2.5).petal(0.7, 0.34, 0.3, -0.1, 1.3, -0.06, -0.6, -2.7);
}

export function carapace(k: Kit): void {
  // low wall of overlapping plates
  for (const [z, ph] of [[0.45, 0], [0, Math.PI], [-0.45, 0]] as const) { limb(k, 0.4, 0.5, z, 0.42, 0.06, ph, 0.12, 0.35); limb(k, -0.4, 0.5, z, -0.42, 0.06, ph + Math.PI, 0.12, 0.35); }
  sinew(k).still().sph(0.62, 0, 0.62, 0, 1, 0.6, 1.4, 12);
  for (let i = 0; i < 4; i++) {
    k.rig(RIG.mode, [0, 0.4, -0.2], (1.5 - i) * 0.28);
    shell(k, i % 2 ? SHELL : '#8fae74').geo(new THREE.SphereGeometry(0.86 - i * 0.07, 14, 6, 0, Math.PI * 2, 0, 1.35), 0, 0.5 + i * 0.03, 0.5 - i * 0.44, 0.35, 0, 0, 1.02, 0.82, 0.55);
    team(k, 0.8).torus(0.8 - i * 0.07, 0.03, 0, 0.62 + i * 0.03, 0.68 - i * 0.44, 0.35, 0, 0, Math.PI, 14);
  }
  k.rig(RIG.strike, [0, 0.55, 0.6], -0.35, 0.45);
  shell(k, SHELL2).box(0.9, 0.46, 0.3, 0, 0.58, 1.08, -0.25, 0, 0, 0.14);
  bark(k).cyl(0, 0.1, 0.44, 5, 0.32, 0.66, 1.34, 1.3).cyl(0, 0.1, 0.44, 5, -0.32, 0.66, 1.34, 1.3);
  glow(k, 3).sph(0.05, 0.2, 0.74, 1.22, 1, 1, 1, 5).sph(0.05, -0.2, 0.74, 1.22, 1, 1, 1, 5);
}

export function bloomsage(k: Kit): void {
  // floating-robed figure under a halo of petals
  k.rig(RIG.sway, [0, 0, 0], 0.05, 1);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; mem(k, 0.18).petal(0.95, 0.38, 0.22, Math.sin(a) * 0.08, 0.98, Math.cos(a) * 0.08, 1.25, a, 0); }
  shell(k, SHELL2).still().sph(0.2, 0, 1.08, 0, 1, 1.2, 1, 10);
  shell(k).sph(0.15, 0, 1.42, 0.06, 1, 1.1, 1.1, 10);
  glow(k, 3.2).sph(0.04, 0.06, 1.44, 0.2, 1, 1, 1, 5).sph(0.04, -0.06, 1.44, 0.2, 1, 1, 1, 5);
  k.rig(RIG.spin, [0, 1.62, 0], 0.7);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283; team(k, 0.9).petal(0.4, 0.2, 0.18, Math.sin(a) * 0.16, 1.62, Math.cos(a) * 0.16, -0.5, a, 0, 0.03); }
  glow(k, 2.6).rig(RIG.pulse, [0, 1.95, 0], 0.2, 0).sph(0.12, 0, 1.95, 0, 1, 1, 1, 8);
  k.mirror((s) => { k.rig(RIG.strike, [s * 0.18, 1.16, 0.05], -0.5, 0.3); sinew(k).tube([[s * 0.18, 1.14, 0.04], [s * 0.4, 1.0, 0.26], [s * 0.3, 1.12, 0.52]], 0.05, 0.03, 6, 5); });
}

export function riftstag(k: Kit): void {
  limb(k, 0.26, 1.0, 0.5, 0.2, 0.1, 0, 0.12, 0.5);
  limb(k, -0.26, 1.0, 0.5, -0.2, 0.1, Math.PI, 0.12, 0.5);
  limb(k, 0.26, 1.0, -0.6, 0.22, -0.14, Math.PI, 0.13, 0.5);
  limb(k, -0.26, 1.0, -0.6, -0.22, -0.14, 0, 0.13, 0.5);
  shell(k, '#6f8d78').still().sph(0.46, 0, 1.14, -0.06, 0.9, 0.86, 1.9, 14);
  bark(k).tube([[0, 1.2, 0.6], [0, 1.6, 0.86], [0, 1.86, 1.02]], 0.24, 0.17, 8, 7);
  shell(k, SHELL2).sph(0.2, 0, 1.92, 1.14, 0.8, 0.9, 1.6, 10);
  team(k).petal(1.1, 0.42, 0.14, 0, 1.52, 0.4, 0.05, Math.PI);
  glow(k, 3).sph(0.045, 0.13, 1.98, 1.28, 1, 1, 1, 5).sph(0.045, -0.13, 1.98, 1.28, 1, 1, 1, 5);
  // rift antlers: asymmetrical, glowing at the tips
  k.rig(RIG.strike, [0, 1.8, 0.95], -0.3, 0.5);
  bark(k).tube([[0.1, 2.05, 1.08], [0.5, 2.5, 0.94], [0.62, 3.1, 1.2]], 0.075, 0.03, 8, 5).tube([[0.42, 2.42, 0.96], [0.86, 2.62, 1.1], [1.02, 3.0, 1.3]], 0.055, 0.02, 7, 5).tube([[-0.1, 2.05, 1.08], [-0.42, 2.46, 0.9], [-0.44, 2.94, 1.06]], 0.07, 0.03, 8, 5).tube([[-0.36, 2.4, 0.92], [-0.78, 2.6, 1.2], [-0.8, 2.86, 1.44]], 0.05, 0.02, 7, 5);
  glow(k, 3.4).ico(0.1, 0.62, 3.14, 1.2, 1, 1.6, 1).ico(0.08, 1.02, 3.04, 1.3, 1, 1.6, 1).ico(0.09, -0.44, 2.98, 1.06, 1, 1.6, 1).ico(0.07, -0.8, 2.9, 1.44, 1, 1.6, 1);
  k.rig(RIG.sway, [0, 0, 0], 0.1, 0.8);
  mem(k).petal(0.8, 0.3, 0.2, 0.06, 1.3, -0.85, 0.5, Math.PI).petal(0.6, 0.24, 0.2, -0.1, 1.24, -0.85, 0.9, Math.PI - 0.4);
}

export function crownbeast(k: Kit): void {
  limb(k, 0.62, 1.15, 0.62, 0.34, 0.2, 0, 0.26, 0.36);
  limb(k, -0.62, 1.15, 0.62, -0.34, 0.2, Math.PI, 0.26, 0.36);
  limb(k, 0.56, 1.0, -0.72, 0.32, -0.22, Math.PI, 0.24, 0.36);
  limb(k, -0.56, 1.0, -0.72, -0.32, -0.22, 0, 0.24, 0.36);
  sinew(k).still().sph(0.86, 0, 1.3, 0, 1.0, 0.84, 1.5, 16);
  for (let i = 0; i < 3; i++) shell(k, i % 2 ? SHELL : '#88a96e').geo(new THREE.SphereGeometry(1.02 - i * 0.12, 16, 6, 0, Math.PI * 2, 0, 1.25), 0, 1.24, 0.44 - i * 0.62, 0.25, 0, 0, 1, 0.9, 0.62);
  team(k).petal(1.5, 0.5, 0.1, 0, 2.2, 0.55, 0.12, Math.PI);
  // crown of living tines around the skull
  shell(k, SHELL2).sph(0.46, 0, 1.36, 1.36, 1, 0.92, 1.1, 12);
  glow(k, 3.2).sph(0.07, 0.2, 1.5, 1.74, 1, 1, 1, 6).sph(0.07, -0.2, 1.5, 1.74, 1, 1, 1, 6);
  k.rig(RIG.strike, [0, 1.3, 0.9], -0.3, 0.42);
  for (let i = 0; i < 7; i++) {
    const a = (i / 6 - 0.5) * 2.7;
    const l = 1 - Math.abs(a) * 0.16;
    k.mat('#e9ddbf', { r: 0.35 }).tube([[Math.sin(a) * 0.4, 1.55 + Math.cos(a) * 0.2, 1.3], [Math.sin(a) * 0.9 * l, 1.8 + Math.cos(a) * 0.6 * l, 1.5], [Math.sin(a) * 1.05 * l, 1.7 + Math.cos(a) * 1.05 * l, 2.0]], 0.09, 0.015, 8, 5);
  }
  sinew(k).tube([[0.3, 1.1, 1.6], [0.44, 0.76, 1.96], [0.16, 0.62, 2.2]], 0.1, 0.02, 6, 5).tube([[-0.3, 1.1, 1.6], [-0.44, 0.76, 1.96], [-0.16, 0.62, 2.2]], 0.1, 0.02, 6, 5);
  glow(k, 1.6).rig(RIG.pulse, [0, 2.0, -0.6], 0.1, 0.5).sph(0.3, 0.2, 2.02, -0.5, 1, 0.8, 1, 9).sph(0.22, -0.28, 1.98, -0.8, 1, 0.8, 1, 9);
}

// ── structures ───────────────────────────────────────────────────────────

/** Spreading root skirt shared by all Chorus buildings. */
function roots(k: Kit, r: number, n: number, seed: number, thick = 0.2): void {
  k.still();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + Math.sin(seed + i * 2.7) * 0.22;
    const l = r * (0.86 + 0.14 * Math.sin(seed * 3 + i * 5.1));
    const b = a + Math.sin(seed + i) * 0.35;
    bark(k).tube([[Math.sin(a) * r * 0.25, 0.55, Math.cos(a) * r * 0.25], [Math.sin(a) * r * 0.6, 0.26, Math.cos(a) * r * 0.6], [Math.sin(b) * l, 0.02, Math.cos(b) * l]], thick, thick * 0.25, 7, 5);
  }
}

export function heartgrove(k: Kit): void {
  roots(k, 3.7, 11, 1, 0.42);
  shell(k, '#5e7c56').sph(2.0, 0, 0.7, 0, 1.12, 0.62, 1.12, 20);
  bark(k).tube([[0, 1.2, 0], [0.2, 2.4, 0.1], [-0.1, 3.5, 0]], 1.0, 0.62, 10, 9);
  // layered membrane canopy
  for (let ring = 0; ring < 3; ring++) for (let i = 0; i < 7 - ring; i++) {
    const a = (i / (7 - ring)) * 6.283 + ring * 0.5;
    k.rig(RIG.sway, [0, 0, 0], 0.05 + ring * 0.02, ring * 1.3 + i);
    (ring === 1 ? shell(k, SHELL2) : ring === 0 ? shell(k) : mem(k, 0.4)).petal(2.7 - ring * 0.55, 1.35 - ring * 0.2, 0.5 + ring * 0.4, Math.sin(a) * 0.4, 2.2 + ring * 0.75, Math.cos(a) * 0.4, -0.12 - ring * 0.28, a, 0, 0.09);
  }
  k.still();
  for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283 + 0.3; team(k).petal(0.9, 0.4, 0.2, Math.sin(a) * 1.7, 1.35, Math.cos(a) * 1.7, 0.35, a, 0, 0.05); }
  glow(k, 2.6).rig(RIG.pulse, [0, 4.3, 0], 0.09, 0).sph(0.6, 0, 4.3, 0, 1, 1.15, 1, 14);
  glow(k, 1.8).rig(RIG.pulse, [0, 1, 0], 0.03, 2);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; k.sph(0.2, Math.sin(a) * 2.05, 0.85, Math.cos(a) * 2.05, 1, 1, 1, 8); }
}

export function rootnode(k: Kit): void {
  roots(k, 1.5, 7, 4, 0.18);
  shell(k).sph(0.75, 0, 0.45, 0, 1.1, 0.7, 1.1, 14);
  k.rig(RIG.sway, [0, 0, 0], 0.08, 0.6);
  bark(k).tube([[0, 0.7, 0], [0.16, 1.4, 0.1], [-0.06, 2.1, 0.0]], 0.2, 0.09, 8, 6);
  for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.4; (i % 2 ? shell(k, SHELL2) : mem(k, 0.4)).petal(0.95, 0.5, 0.36, -0.04, 1.95, 0, -0.35, a, 0, 0.05); }
  team(k, 1.6).rig(RIG.pulse, [0, 2.35, 0], 0.14, 0.8).sph(0.2, -0.05, 2.35, 0, 1, 1.2, 1, 10);
}

export function broodhollow(k: Kit): void {
  roots(k, 2.6, 9, 7, 0.28);
  shell(k, '#5e7c56').sph(1.7, 0, 0.6, -0.2, 1.12, 0.7, 1.05, 18);
  // open maw facing +z, ribbed by curved spines
  k.mat('#241a2c', { r: 0.9 }).sph(1.05, 0, 0.75, 0.75, 1, 0.75, 0.9, 14);
  glow(k, 1.2).rig(RIG.pulse, [0, 0.7, 1.0], 0.06, 1).sph(0.62, 0, 0.6, 0.95, 1.1, 0.5, 0.9, 12);
  k.still();
  for (let i = 0; i < 6; i++) {
    const a = (i / 5 - 0.5) * 2.6;
    bark(k).tube([[Math.sin(a) * 1.5, 0.3, 0.1], [Math.sin(a) * 1.55, 1.2 + Math.cos(a) * 0.9, 0.5], [Math.sin(a) * 0.85, 1.3 + Math.cos(a) * 0.7, 1.7]], 0.17, 0.04, 9, 6);
  }
  k.mirror((s) => {
    k.rig(RIG.pulse, [s * 1.5, 1.2, -0.7], 0.07, s);
    mem(k, 0.5).sph(0.62, s * 1.5, 1.15, -0.7, 1, 1.25, 1, 12);
    glow(k, 1.6).sph(0.3, s * 1.5, 1.25, -0.5, 1, 1.2, 1, 8);
  });
  mem(k, 0.5).rig(RIG.pulse, [0, 1.9, -1.0], 0.08, 0.4).sph(0.55, 0.1, 1.75, -1.0, 1, 1.3, 1, 12);
  k.still();
  team(k).petal(1.5, 0.6, 0.3, 0, 1.85, -0.2, -0.1, 0, 0, 0.06).petal(1.0, 0.5, 0.3, 0.9, 1.4, 0, 0.1, 0.9, 0, 0.05).petal(1.0, 0.5, 0.3, -0.9, 1.4, 0, 0.1, -0.9, 0, 0.05);
}

export function fluxroot(k: Kit): void {
  roots(k, 1.6, 8, 11, 0.2);
  k.mat('#c9f24a', { e: 1.7, r: 0.3 }).rig(RIG.pulse, [0, 0.9, 0], 0.08, 0).sph(0.62, 0, 0.95, 0, 1, 1.25, 1, 14);
  k.still();
  for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283; shell(k, i % 2 ? SHELL : SHELL2).petal(1.7, 0.62, -0.5, Math.sin(a) * 0.95, 0.15, Math.cos(a) * 0.95, -1.35, a + 0.0, 0, 0.07); }
  team(k).torus(0.78, 0.06, 0, 0.42, 0, Math.PI / 2);
}

export function memorybloom(k: Kit): void {
  roots(k, 2.6, 9, 13, 0.26);
  bark(k).tube([[0.3, 0.3, -0.2], [0.5, 1.4, -0.3], [-0.1, 2.5, 0.1], [0, 3.2, 0]], 0.62, 0.3, 12, 8);
  shell(k, '#5e7c56').sph(1.25, 0.1, 0.45, -0.1, 1.2, 0.6, 1.1, 16);
  // one great flower, tilted toward the front, slowly breathing
  for (let r = 0; r < 2; r++) for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.283 + r * 0.39;
    k.rig(RIG.sway, [0, 0, 0], 0.05, i * 0.8 + r);
    (r ? mem(k, 0.55) : shell(k, SHELL2)).petal(1.75 - r * 0.45, 0.8, 0.55 + r * 0.35, Math.sin(a) * 0.2, 3.1 + r * 0.12, Math.cos(a) * 0.2, -0.15 - r * 0.4, a, 0, 0.06);
  }
  glow(k, 3).rig(RIG.pulse, [0, 3.55, 0], 0.12, 0).ico(0.42, 0, 3.6, 0, 1, 1.2, 1, 1);
  k.rig(RIG.spin, [0, 3.6, 0], 0.6);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; glow(k, 2.4).ico(0.09, Math.sin(a) * 0.95, 3.9, Math.cos(a) * 0.95, 1, 1.8, 1); }
  k.still();
  for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.6; team(k).petal(0.9, 0.42, 0.24, Math.sin(a) * 1.3, 0.75, Math.cos(a) * 1.3, 0.25, a, 0, 0.05); }
  mem(k, 0.6).rig(RIG.pulse, [-1.4, 0.7, 1.0], 0.1, 2).sph(0.42, -1.4, 0.65, 1.0, 1, 1.2, 1, 10).sph(0.3, 1.5, 0.5, 1.1, 1, 1.2, 1, 10);
}

export function needlepod(k: Kit): void {
  roots(k, 1.15, 7, 17, 0.14);
  bark(k).tube([[0, 0.2, 0], [0.06, 0.7, 0], [0, 1.1, 0]], 0.34, 0.24, 7, 7);
  team(k).torus(0.33, 0.05, 0.02, 0.86, 0, Math.PI / 2);
  k.rig(RIG.turret, [0, 1.35, 0], 0.8);
  shell(k).sph(0.5, 0, 1.4, -0.05, 1, 0.92, 1.1, 14);
  glow(k, 2.6).sph(0.2, 0, 1.42, 0.38, 1, 1, 0.8, 8);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; k.mat('#e6d9b8', { r: 0.35 }).cyl(0, 0.055, 0.8, 5, Math.sin(a) * 0.32, 1.42 + Math.cos(a) * 0.32, 0.72, Math.PI / 2); }
  shell(k, SHELL2).petal(0.8, 0.5, 0.3, 0, 1.75, 0.1, -0.35, Math.PI, 0, 0.05);
}

