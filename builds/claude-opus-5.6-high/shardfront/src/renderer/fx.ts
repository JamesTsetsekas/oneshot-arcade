import * as THREE from 'three';
import { DEFS } from '../faction-data';
import { FL } from '../network-protocol/snapshot';
import type { SimEvent } from '../simulation-core/state';
import { groundAt } from './heightfield';
import { MK, type Marks } from './marks';
import { Particles, PK } from './particles';
import type { View, World } from './views';

/** Muzzle position per attacker in model space: right, up, forward. */
const MUZZLE: Record<string, [number, number, number]> = {
  bulwark: [0.62, 1.18, 1.5], kestrel: [0, 0.88, 0.5], arclancer: [0.44, 1.63, 1.6], aegisframe: [1.02, 1.5, 1.6], mortarcrawler: [0, 2.3, 0.95], sentryarc: [0, 1.5, 1.35],
  sporecaster: [0, 1.65, 0.7], bloomsage: [0, 1.4, 0.6], needlepod: [0, 1.42, 1.2], riftstag: [0, 3, 1.2],
};
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

interface Timed { kind: number; x: number; z: number; r: number; rot: number; t: number; dur: number; c: THREE.Color; a: number }

/** Camera-facing strips between two points: tracers, lances, tool beams. */
export class Beams {
  readonly mesh: THREE.Mesh;
  private n = 0;
  private readonly cap = 500;
  private readonly geo = new THREE.InstancedBufferGeometry();
  private readonly a: THREE.InstancedBufferAttribute[];
  constructor() {
    this.geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
    this.geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = ['sA', 'sB', 'sC'].map((n) => { const t = new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 4), 4); t.setUsage(THREE.DynamicDrawUsage); this.geo.setAttribute(n, t); return t; });
    this.mesh = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 sA; attribute vec4 sB; attribute vec4 sC; varying vec2 vQ; varying vec4 vC;
        void main(){ vec3 a = (viewMatrix * vec4(sA.xyz,1.0)).xyz, b = (viewMatrix * vec4(sB.xyz,1.0)).xyz; vec2 d = b.xy - a.xy; float l = length(d); d = l > 0.0001 ? d / l : vec2(0.0,1.0);
          vec3 p = mix(a, b, position.y); p.xy += vec2(-d.y, d.x) * position.x * sA.w; vQ = position.xy; vC = sC; vC.a *= mix(sB.w, 1.0, position.y); gl_Position = projectionMatrix * vec4(p, 1.0); }`,
      fragmentShader: `varying vec2 vQ; varying vec4 vC; void main(){ float a = pow(max(0.0, 1.0 - abs(vQ.x)), 1.6) * vC.a; gl_FragColor = vec4(mix(vC.rgb, vec3(3.0), pow(max(0.0, 1.0 - abs(vQ.x)), 6.0) * 0.5), a); }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 22;
  }
  begin(): void { this.n = 0; }
  add(ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, r: number, g: number, b: number, a: number, tail = 0): void {
    if (this.n >= this.cap) return;
    const i = this.n++ * 4;
    (this.a[0].array as Float32Array).set([ax, ay, az, w], i);
    (this.a[1].array as Float32Array).set([bx, by, bz, tail], i);
    (this.a[2].array as Float32Array).set([r, g, b, a], i);
  }
  end(): void {
    this.geo.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    for (const t of this.a) { t.clearUpdateRanges(); t.addUpdateRange(0, this.n * 4); t.needsUpdate = true; }
  }
}

interface Lance { ax: number; ay: number; az: number; bx: number; by: number; bz: number; t: number }
interface Eruption { x: number; z: number; t: number }

export class Fx {
  readonly add: Particles;
  readonly soft: Particles;
  readonly beams = new Beams();
  private timed: Timed[] = [];
  private lances: Lance[] = [];
  eruptions: Eruption[] = [];
  shake = 0;
  reduced = false;
  density = 1;

  constructor(private readonly world: World, cap: number) {
    this.add = new Particles(cap, true);
    this.soft = new Particles(Math.round(cap * 0.5), false);
  }

  private burst(n: number, fn: (i: number) => void): void {
    const m = Math.max(1, Math.round(n * this.density));
    for (let i = 0; i < m; i++) fn(i);
  }
  decal(kind: number, x: number, z: number, r: number, dur: number, c: THREE.Color, a = 1, rot = 0): void {
    this.timed.push({ kind, x, z, r, rot, t: 0, dur, c, a });
    if (this.timed.length > 160) this.timed.shift();
  }

  private muzzle(v: View): [number, number, number] {
    const m = MUZZLE[v.def?.id ?? ''] ?? [0, 1, 0.6];
    const a = v.def?.kind === 'structure' ? v.aim : v.def?.id === 'kestrel' || v.def?.id === 'mortarcrawler' ? v.aim : v.facing;
    const s = Math.sin(a);
    const c = Math.cos(a);
    return [v.x + m[0] * c + m[2] * s, v.y + m[1], v.z - m[0] * s + m[2] * c];
  }

  private sparks(x: number, y: number, z: number, n: number, sp: number, r: number, g: number, b: number, size = 0.09, dx = 0, dz = 0): void {
    this.burst(n, () => { const a = rnd(0, 6.28); const u = rnd(0.2, 1) * sp; this.add.spawn({ x, y, z, vx: Math.cos(a) * u + dx * sp, vy: rnd(0.3, 1) * sp * 0.8, vz: Math.sin(a) * u + dz * sp, life: rnd(0.18, 0.5), size, end: size * 0.4, r, g, b, kind: PK.streak, gravity: 14, drag: 1.5 }); });
  }
  private smoke(x: number, y: number, z: number, n: number, size: number, shade: number, life = 1.4, spread = 1, tint: [number, number, number] = [1, 1, 1], a = 0.5): void {
    shade = shade * 1.35 + 0.05;
    a *= 0.78;
    this.burst(n, () => this.soft.spawn({ x: x + rnd(-1, 1) * spread * 0.4, y: y + rnd(0, 0.4), z: z + rnd(-1, 1) * spread * 0.4, vx: rnd(-1, 1) * spread, vy: rnd(0.4, 1.4), vz: rnd(-1, 1) * spread, life: life * rnd(0.7, 1.2), size: size * 0.5, end: size * rnd(1.1, 1.7), r: shade * tint[0], g: shade * tint[1], b: shade * tint[2], a, kind: PK.smoke, drag: 1.6 }));
  }
  private chunks(x: number, y: number, z: number, n: number, sp: number, r: number, g: number, b: number, size: number): void {
    this.burst(n, () => { const a = rnd(0, 6.28); this.soft.spawn({ x, y, z, vx: Math.cos(a) * rnd(0.3, 1) * sp, vy: rnd(0.6, 1.3) * sp, vz: Math.sin(a) * rnd(0.3, 1) * sp, life: rnd(0.5, 1), size: size * rnd(0.6, 1.2), r, g, b, kind: PK.shard, gravity: 16 }); });
  }

  event(e: SimEvent): void {
    const w = this.world;
    const v = e.id ? w.views.get(e.id) : undefined;
    const y = groundAt(e.x, e.z);
    const d = e.type !== undefined && e.type >= 0 ? DEFS[e.type] : undefined;
    const bio = d?.faction === 'chorus';
    switch (e.k) {
      case 'shot': {
        if (!v) return;
        v.recoil = 1;
        const [x, my, z] = this.muzzle(v);
        if (v.def?.id === 'arclancer') this.add.spawn({ x, y: my, z, life: 0.22, size: 1.5, end: 0.6, r: 0.6, g: 1.4, b: 2.4, kind: PK.flash });
        else if (v.def?.id === 'mortarcrawler') { this.add.spawn({ x, y: my, z, life: 0.16, size: 1.7, end: 1, r: 2.4, g: 1.4, b: 0.5, kind: PK.flash }); this.smoke(x, my, z, 6, 1.1, 0.35, 1.1, 1.2); }
        else if (bio) this.add.spawn({ x, y: my, z, life: 0.18, size: 0.7, end: 0.3, r: 1.1, g: 0.5, b: 1.9, kind: PK.soft });
        else this.add.spawn({ x, y: my, z, life: 0.08, size: v.def?.id === 'aegisframe' ? 1.1 : 0.8, end: 0.4, r: 2.4, g: 1.5, b: 0.6, kind: PK.flash });
        break;
      }
      case 'hit': {
        const src = d;
        const size = v?.def?.kind === 'structure' ? 1.4 : 0.9;
        if (v) v.flash = Math.min(1, 0.35 + (e.n ?? 5) / 60);
        const hy = y + size * 0.8;
        const l = Math.max(0.1, Math.hypot(e.x - (e.tx ?? 0), e.z - (e.tz ?? 0)));
        const off = v?.def ? v.def.radius * 0.7 : 0.4;
        const ix = e.x - ((e.x - (e.tx ?? e.x)) / l) * off;
        const iz = e.z - ((e.z - (e.tz ?? e.z)) / l) * off;
        if (src?.weapon?.kind === 'shell' || src?.weapon?.kind === 'eruption') break;
        if (src?.faction === 'chorus') {
          this.burst(src.weapon?.kind === 'melee' ? 3 : 5, () => this.add.spawn({ x: ix, y: hy, z: iz, vx: rnd(-1.6, 1.6), vy: rnd(0.2, 1.8), vz: rnd(-1.6, 1.6), life: rnd(0.3, 0.6), size: 0.22, end: 0.05, r: 0.8, g: 0.35, b: 1.5, kind: PK.soft, drag: 2 }));
        } else this.sparks(ix, hy, iz, src?.id === 'arclancer' ? 9 : 4, 5, 2, 1.2, 0.5);
        if (v?.def?.tags.includes('bio')) this.chunks(ix, hy, iz, 2, 2.4, 0.22, 0.12, 0.28, 0.1);
        break;
      }
      case 'melee': {
        if (v) v.recoil = 1;
        const big = d && d.radius > 0.9;
        this.add.spawn({ x: e.x, y: y + 0.9, z: e.z, life: 0.15, size: big ? 1.4 : 0.75, end: big ? 1.8 : 1, r: 1.5, g: 1.2, b: 0.9, a: 0.7, kind: PK.flash });
        if (big) { this.smoke(e.x, y, e.z, 3, 0.8, 0.3, 0.7, 1.6); this.shake = Math.max(this.shake, 0.15); }
        break;
      }
      case 'shield': {
        if (!v) break;
        v.shieldHit = 1;
        const a = Math.atan2((e.tx ?? 0) - e.x, (e.tz ?? 0) - e.z);
        this.burst(3, () => this.add.spawn({ x: e.x + Math.sin(a) * 1.9 + rnd(-0.4, 0.4), y: y + rnd(0.9, 2.1), z: e.z + Math.cos(a) * 1.9 + rnd(-0.4, 0.4), life: 0.25, size: 0.55, end: 0.8, r: 0.5, g: 1.1, b: 2, kind: PK.soft }));
        break;
      }
      case 'blast': {
        const r = e.n ?? 2;
        this.add.spawn({ x: e.x, y: y + 0.7, z: e.z, life: 0.2, size: r * 1.5, end: r * 2, r: 2.4, g: 1.3, b: 0.5, kind: PK.flash });
        this.sparks(e.x, y + 0.4, e.z, 14, 9, 2.4, 1.1, 0.35, 0.12);
        this.chunks(e.x, y + 0.3, e.z, 10, 6, 0.09, 0.09, 0.1, 0.18);
        this.smoke(e.x, y + 0.2, e.z, 7, r * 0.9, 0.24, 1.3, 2.4);
        this.decal(MK.shock, e.x, e.z, r * 1.25, 0.45, new THREE.Color(1, 0.75, 0.45), 0.9);
        this.decal(MK.scorch, e.x, e.z, r * 1.1, 9, new THREE.Color(0.01, 0.01, 0.012), 0.8);
        this.shake = Math.max(this.shake, 0.5);
        break;
      }
      case 'erupt': {
        const r = e.n ?? 2;
        this.eruptions.push({ x: e.x, z: e.z, t: 0 });
        this.add.spawn({ x: e.x, y: y + 0.6, z: e.z, life: 0.28, size: r * 1.3, end: r * 2, r: 1.1, g: 0.45, b: 2.2, kind: PK.flash });
        this.burst(14, () => this.add.spawn({ x: e.x + rnd(-r, r) * 0.6, y, z: e.z + rnd(-r, r) * 0.6, vx: rnd(-2, 2), vy: rnd(3, 8), vz: rnd(-2, 2), life: rnd(0.4, 0.9), size: 0.24, end: 0.05, r: 0.9, g: 0.4, b: 1.8, kind: PK.soft, gravity: 9 }));
        this.chunks(e.x, y + 0.3, e.z, 10, 6, 0.12, 0.09, 0.14, 0.2);
        this.smoke(e.x, y, e.z, 5, r * 0.8, 0.2, 1.1, 2, [1, 0.85, 1.2]);
        this.decal(MK.scorch, e.x, e.z, r * 1.1, 8, new THREE.Color(0.03, 0.01, 0.05), 0.8);
        this.shake = Math.max(this.shake, 0.35);
        break;
      }
      case 'death': this.death(e, y); break;
      case 'place':
        this.smoke(e.x, y, e.z, 10, 1.4, 0.4, 1, (d?.radius ?? 1) * 1.6);
        break;
      case 'alert.built': case 'alert.research': {
        const c = w.hud?.faction === 'chorus' ? new THREE.Color(0.75, 0.45, 1.3) : new THREE.Color(1.3, 0.85, 0.4);
        const r = v?.def?.radius ?? 2;
        this.decal(MK.shock, e.x, e.z, r * 2.1, 0.8, c, 0.9);
        this.burst(18, () => { const a = rnd(0, 6.28); this.add.spawn({ x: e.x + Math.cos(a) * r, y: y + 0.2, z: e.z + Math.sin(a) * r, vy: rnd(1.5, 4), life: rnd(0.6, 1.1), size: 0.16, end: 0.04, r: c.r, g: c.g, b: c.b, kind: PK.soft, drag: 1 }); });
        break;
      }
      case 'spawn':
        this.decal(MK.shock, e.x, e.z, 1.7, 0.45, new THREE.Color(0.7, 0.9, 1), 0.6);
        break;
      case 'cancel': this.smoke(e.x, y + 0.5, e.z, 14, 1.8, 0.35, 1.2, 2.4); break;
      case 'depleted': this.sparks(e.x, y + 0.6, e.z, 14, 4, 0.6, 1.4, 1.8, 0.1); break;
      case 'deposit': {
        const flux = e.type === 2;
        this.burst(3, () => this.add.spawn({ x: e.x + rnd(-0.3, 0.3), y: y + 0.8, z: e.z + rnd(-0.3, 0.3), vy: rnd(1.2, 2.4), life: 0.5, size: 0.17, end: 0.03, r: flux ? 0.9 : 0.5, g: flux ? 1.3 : 1.1, b: flux ? 0.3 : 1.4, kind: PK.soft }));
        break;
      }
      case 'pod':
        this.decal(MK.shock, e.x, e.z, 3, 0.7, new THREE.Color(1, 0.85, 0.5), 1);
        this.sparks(e.x, y + 0.5, e.z, 22, 6, 2, 1.6, 0.7, 0.12);
        break;
      case 'cast': this.cast(e, y); break;
      case 'rootstep':
        this.decal(MK.shock, e.x, e.z, 1.8, 0.5, new THREE.Color(0.7, 0.4, 1.2), 1);
        this.burst(12, () => this.add.spawn({ x: e.x + rnd(-0.6, 0.6), y: y + rnd(0, 1.2), z: e.z + rnd(-0.6, 0.6), vy: rnd(1, 4), life: 0.6, size: 0.24, end: 0.02, r: 0.8, g: 0.4, b: 1.6, kind: PK.soft }));
        break;
      case 'pulse':
        this.decal(MK.shock, 80, 80, 112, 3.2, new THREE.Color(0.5, 1.4, 1.3), 1);
        break;
      case 'alert.captured':
        this.decal(MK.shock, e.x, e.z, 21, 1.4, new THREE.Color(0.5, 0.9, 1.3), 0.8);
        break;
    }
  }

  private cast(e: SimEvent, y: number): void {
    if (e.s === 'mend') { this.decal(MK.shock, e.x, e.z, 4.4, 0.5, new THREE.Color(0.5, 1.3, 0.7), 1); this.burst(20, () => { const a = rnd(0, 6.28); const r = rnd(0, 4); this.add.spawn({ x: e.x + Math.cos(a) * r, y: y + 0.1, z: e.z + Math.sin(a) * r, vy: rnd(0.6, 2), life: rnd(0.8, 1.8), size: 0.2, end: 0.05, r: 0.5, g: 1.4, b: 0.6, kind: PK.soft }); }); }
    else if (e.s === 'rootstep') this.event({ ...e, k: 'rootstep' });
    else if (e.s === 'weld') this.sparks(e.x, y + 1.5, e.z, 24, 6, 2.2, 1.5, 0.7);
    else if (e.s === 'spike') this.decal(MK.shock, e.x, e.z, 10, 0.9, new THREE.Color(0.6, 0.9, 1.2), 0.8);
    else if (e.s === 'brace' || e.s === 'curl' || e.s === 'emplace') { this.decal(MK.shock, e.x, e.z, 1.7, 0.35, new THREE.Color(1, 0.9, 0.7), 0.6); this.smoke(e.x, y, e.z, 3, 0.6, 0.35, 0.6, 1.2); }
  }

  private death(e: SimEvent, y: number): void {
    const d = e.type !== undefined ? DEFS[e.type] : undefined;
    const r = d?.radius ?? 1.6;
    if (!d) { // barrier or spike
      this.chunks(e.x, y + 0.8, e.z, 26, 7, 0.12, 0.5, 0.48, 0.3);
      this.sparks(e.x, y + 1, e.z, 20, 7, 0.4, 1.6, 1.5, 0.12);
      return;
    }
    if (d.kind === 'structure') {
      const n = Math.round(4 + r * 3);
      for (let i = 0; i < n; i++) {
        const dl = i * 0.07;
        const x = e.x + rnd(-r, r) * 0.8;
        const z = e.z + rnd(-r, r) * 0.8;
        this.add.spawn({ x, y: y + rnd(0.4, r), z, life: 0.24, size: r * 0.9, end: r * 1.4, r: d.faction === 'helix' ? 2.4 : 1.2, g: d.faction === 'helix' ? 1.2 : 0.5, b: d.faction === 'helix' ? 0.4 : 2.1, kind: PK.flash, delay: dl });
      }
      this.sparks(e.x, y + 1, e.z, 40, 11, d.faction === 'helix' ? 2.4 : 1.1, d.faction === 'helix' ? 1.2 : 0.5, d.faction === 'helix' ? 0.4 : 2, 0.14);
      this.chunks(e.x, y + 1, e.z, 34, 8, 0.12, 0.11, 0.11, 0.34);
      // Many small, uneven puffs along the footprint read as a collapse; a few big ones merge into a ball.
      for (let i = 0; i < 9; i++) { const a = i * 0.7 + rnd(-0.3, 0.3); const q = r * rnd(0.35, 1.15); this.smoke(e.x + Math.sin(a) * q, y + rnd(0, 0.5), e.z + Math.cos(a) * q, 2, r * rnd(0.3, 0.62), rnd(0.12, 0.24), rnd(1.4, 2.4), 1.5, [1, 1, 1], 0.42); }
      this.decal(MK.shock, e.x, e.z, r * 3, 0.7, new THREE.Color(1.2, 0.8, 0.5), 1);
      this.decal(MK.scorch, e.x, e.z, r * 1.7, 22, new THREE.Color(0.008, 0.008, 0.01), 0.95);
      this.shake = Math.max(this.shake, 0.9);
      return;
    }
    if (d.tags.includes('mech')) {
      this.add.spawn({ x: e.x, y: y + r, z: e.z, life: 0.2, size: r * 1.7, end: r * 2.4, r: 2.4, g: 1.3, b: 0.45, kind: PK.flash });
      this.sparks(e.x, y + r * 0.8, e.z, 8 + r * 8, 7, 2.4, 1.2, 0.4, 0.11);
      this.chunks(e.x, y + r * 0.7, e.z, 6 + r * 6, 5, 0.2, 0.19, 0.17, 0.18);
      this.smoke(e.x, y + 0.3, e.z, 3 + r * 4, r * 1.1, 0.17, 1.6, 1.1);
    } else {
      this.burst(12 + r * 10, () => this.add.spawn({ x: e.x + rnd(-r, r) * 0.5, y: y + rnd(0.2, r * 1.3), z: e.z + rnd(-r, r) * 0.5, vx: rnd(-1.8, 1.8), vy: rnd(0.6, 3), vz: rnd(-1.8, 1.8), life: rnd(0.6, 1.5), size: 0.2, end: 0.04, r: 0.85, g: 0.4, b: 1.6, kind: PK.soft, drag: 1.8 }));
      this.chunks(e.x, y + r * 0.6, e.z, 5 + r * 6, 4, 0.16, 0.2, 0.12, 0.18);
      this.smoke(e.x, y + 0.2, e.z, 3 + r * 2, r * 1.1, 0.26, 1.3, 0.9, [0.9, 0.75, 1.2], 0.4);
    }
    this.decal(MK.scorch, e.x, e.z, r * 1.3, 8, d.tags.includes('mech') ? new THREE.Color(0.01, 0.01, 0.012) : new THREE.Color(0.04, 0.015, 0.05), 0.7);
  }

  /** Per-frame effects tied to living entities, plus fading decals. */
  /** Drops everything that would leak from one match into the next. */
  reset(): void { this.timed = []; this.lances = []; this.eruptions = []; this.shake = 0; }

  update(dt: number, now: number, marks: Marks): void {
    this.add.update(now);
    this.soft.update(now);
    const w = this.world;
    const b = this.beams;
    b.begin();
    const paused = w.paused;
    if (paused) dt = 0;
    for (const v of w.views.values()) {
      if (v.flags & FL.ghost || !v.def) continue;
      const near = v.y;
      if (v.flags & FL.gathering) {
        const t = w.views.get(v.target);
        const a = v.facing;
        const tx = t?.x ?? v.x + Math.sin(a) * 1.3;
        const tz = t?.z ?? v.z + Math.cos(a) * 1.3;
        if (v.def.faction === 'helix') b.add(v.x + Math.sin(a) * 0.9 + Math.cos(a) * 0.36, near + 0.65, v.z + Math.cos(a) * 0.9 - Math.sin(a) * 0.36, tx + Math.sin(now * 13 + v.id) * 0.2, near + 0.5 + Math.sin(now * 9 + v.id) * 0.15, tz, 0.05 + 0.02 * Math.sin(now * 40), 1.8, 1.1, 0.45, 0.9, 1);
        if (!paused && Math.random() < dt * 9 * this.density) this.add.spawn({ x: v.x + Math.sin(a) * 1.1, y: near + 0.5, z: v.z + Math.cos(a) * 1.1, vx: rnd(-1.4, 1.4), vy: rnd(1, 3), vz: rnd(-1.4, 1.4), life: 0.4, size: 0.1, end: 0.03, r: 0.7, g: 1.4, b: 1.7, kind: PK.ember, gravity: 9 });
      } else if (v.flags & FL.working && v.def.worker) {
        const a = v.facing;
        const x = v.x + Math.sin(a) * 1.2;
        const z = v.z + Math.cos(a) * 1.2;
        if (!paused && Math.random() < dt * 26 * this.density) this.add.spawn({ x, y: near + rnd(0.5, 1.1), z, vx: rnd(-2.4, 2.4), vy: rnd(0.6, 3.4), vz: rnd(-2.4, 2.4), life: 0.4, size: 0.08, r: 2.4, g: 1.6, b: 0.7, kind: PK.streak, gravity: 13 });
        if (!paused && Math.random() < dt * 12) this.add.spawn({ x, y: near + 0.8, z, life: 0.07, size: rnd(0.5, 1), r: 1.4, g: 1.3, b: 1.6, kind: PK.flash });
      }
      if (v.flags & FL.healing) {
        const t = w.views.get(v.target);
        if (t && Math.hypot(t.x - v.x, t.z - v.z) < 9) {
          b.add(v.x, near + 1.2, v.z, t.x, t.y + 0.8, t.z, 0.09 + 0.03 * Math.sin(now * 14), 0.4, 1.7, 1.1, 0.75, 0.8);
          if (!paused && Math.random() < dt * 14) this.add.spawn({ x: t.x + rnd(-0.5, 0.5), y: t.y + 0.4, z: t.z + rnd(-0.5, 0.5), vy: 1.6, life: 0.5, size: 0.14, end: 0.02, r: 0.4, g: 1.6, b: 1, kind: PK.soft });
        }
      }
      if (v.flags & FL.weld && Math.random() < dt * 24) this.sparks(v.x + rnd(-1.5, 1.5), near + rnd(0.6, 2), v.z + rnd(-1.5, 1.5), 1, 3, 2.2, 1.5, 0.7);
      // damaged machines and buildings smoke
      const f = v.hp / v.maxHp;
      if (!paused && f < 0.45 && v.def.tags.includes('mech') && v.flags & FL.complete && Math.random() < dt * (v.def.kind === 'structure' ? 5 : 2.5)) this.smoke(v.x + rnd(-0.6, 0.6) * v.def.radius, near + v.def.radius, v.z + rnd(-0.6, 0.6) * v.def.radius, 1, 0.6 + v.def.radius * 0.2, 0.14, 1.6, 0.3);
      if (!paused && v.def.faction === 'chorus' && v.def.kind === 'structure' && v.flags & FL.complete && Math.random() < dt * 1.4 * this.density) this.add.spawn({ x: v.x + rnd(-1, 1) * v.def.radius, y: near + rnd(0.5, 2.5), z: v.z + rnd(-1, 1) * v.def.radius, vx: rnd(-0.3, 0.3), vy: rnd(0.15, 0.6), vz: rnd(-0.3, 0.3), life: rnd(2, 4), size: 0.09, end: 0.05, r: 0.6, g: 0.3, b: 1.2, a: 0.8, kind: PK.soft });
      if (!paused && v.def.tap && v.flags & FL.complete && Math.random() < dt * 5) this.add.spawn({ x: v.x + rnd(-0.3, 0.3), y: near + 2.1, z: v.z + rnd(-0.3, 0.3), vy: rnd(0.8, 1.6), life: 1.1, size: 0.3, end: 0.7, r: 0.3, g: 0.42, b: 0.06, a: 0.5, kind: PK.soft });
      // footfall dust
      if (!paused && v.move > 0.6 && !v.def.hover && v.def.kind === 'unit' && v.def.radius > 0.8 && Math.random() < dt * 4 * this.density) this.smoke(v.x, near, v.z, 1, 0.45, 0.34, 0.7, 0.3, [1, 1, 1], 0.22);
      if (v.flags & FL.frenzy && Math.random() < dt * 8) this.add.spawn({ x: v.x, y: near + 0.5, z: v.z, life: 0.35, size: 0.3, end: 0.1, r: 1.3, g: 0.3, b: 0.5, a: 0.6, kind: PK.soft });
    }

    // projectiles
    for (const p of w.shots.values()) {
      const d = DEFS[p.type];
      const m = MUZZLE[d.id] ?? [0, 1, 0];
      const total = Math.max(0.1, Math.hypot(p.gx - p.sx, p.gz - p.sz));
      const done = Math.min(1, Math.hypot(p.x - p.sx, p.z - p.sz) / total);
      const y0 = groundAt(p.sx, p.sz) + m[1];
      const y1 = groundAt(p.gx, p.gz) + 0.9;
      const y = y0 + (y1 - y0) * done;
      const dx = (p.gx - p.sx) / total;
      const dz = (p.gz - p.sz) / total;
      if (p.kind === 1) {
        this.lance(p, y0, y);
      } else if (p.kind === 0 && d.faction === 'helix') {
        const l = d.id === 'aegisframe' ? 1.7 : 1.4;
        b.add(p.x - dx * l, y - ((y1 - y0) / total) * l, p.z - dz * l, p.x, y, p.z, d.id === 'aegisframe' || d.id === 'sentryarc' ? 0.11 : 0.08, 2.4, 1.35, 0.45, 1, 0);
      } else if (p.kind === 0) {
        const needle = d.id === 'needlepod';
        b.add(p.x - dx * 0.9, y, p.z - dz * 0.9, p.x, y, p.z, needle ? 0.07 : 0.15, needle ? 1.7 : 1, needle ? 1.5 : 0.45, needle ? 0.9 : 2.2, 1, 0);
        if (!needle) { if (!paused && Math.random() < dt * 40) this.add.spawn({ x: p.x, y, z: p.z, vx: rnd(-0.3, 0.3), vy: rnd(-0.1, 0.4), vz: rnd(-0.3, 0.3), life: 0.4, size: 0.2, end: 0.03, r: 0.6, g: 0.3, b: 1.2, kind: PK.soft }); }
      } else if (p.kind === 2 && !paused && Math.random() < dt * 40) {
        const pos = shellPos(p, w.zoneTime);
        this.soft.spawn({ x: pos.x, y: pos.y, z: pos.z, life: 0.6, size: 0.18, end: 0.5, r: 0.3, g: 0.29, b: 0.28, a: 0.4, kind: PK.smoke });
      }
    }
    for (const l of this.lances) {
      l.t += dt * 4.2;
      const a = Math.max(0, 1 - l.t);
      b.add(l.ax, l.ay, l.az, l.bx, l.by, l.bz, 0.16 * a + 0.02, 0.5, 1.3, 2.6, a, 0.7);
    }
    this.lances = this.lances.filter((l) => l.t < 1);
    b.end();

    for (const e of this.eruptions) e.t += dt * 1.25;
    this.eruptions = this.eruptions.filter((e) => e.t < 1);
    for (const t of this.timed) {
      t.t += dt / t.dur;
      if (t.t < 1) marks.add(t.kind, t.x, groundAt(t.x, t.z) + 0.05, t.z, t.r, t.r, t.rot, t.t, t.c, t.a);
    }
    this.timed = this.timed.filter((t) => t.t < 1);
    this.shake = Math.max(0, this.shake - dt * 3.2);
  }

  private lanceIds = new Map<number, Lance>();
  private lance(p: { id: number; x: number; z: number; sx: number; sz: number }, y0: number, y: number): void {
    let l = this.lanceIds.get(p.id);
    if (!l) {
      l = { ax: p.sx, ay: y0, az: p.sz, bx: p.x, by: y, bz: p.z, t: 0 };
      this.lanceIds.set(p.id, l);
      this.lances.push(l);
      if (this.lanceIds.size > 60) this.lanceIds.delete(this.lanceIds.keys().next().value!);
    }
    l.bx = p.x; l.by = y; l.bz = p.z; l.t = 0;
  }
}

/** Arc drawn for mortar shells. The simulation only knows ground position and flight progress. */
export function shellPos(p: { sx: number; sz: number; gx: number; gz: number; progress: number; pp: number }, a: number): THREE.Vector3 {
  const f = p.pp + (p.progress - p.pp) * Math.min(1, a);
  const l = Math.hypot(p.gx - p.sx, p.gz - p.sz);
  const y0 = groundAt(p.sx, p.sz) + 2.2;
  const y1 = groundAt(p.gx, p.gz);
  return new THREE.Vector3(p.sx + (p.gx - p.sx) * f, y0 + (y1 - y0) * f + Math.sin(f * Math.PI) * (2.5 + l * 0.38), p.sz + (p.gz - p.sz) * f);
}
