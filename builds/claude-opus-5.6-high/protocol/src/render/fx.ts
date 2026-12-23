import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import type { Engine } from '@babylonjs/core/Engines/engine';
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';

/** Dynamic quad batch: one draw call regardless of count. */
export class Quads {
  mesh: Mesh; n = 0;
  private pos: Float32Array; private uv: Float32Array; private col: Float32Array; private kind: Float32Array;
  private vb: VertexBuffer[];
  constructor(name: string, scene: Scene, engine: Engine, mat: ShaderMaterial, readonly max: number, group = 0) {
    this.pos = new Float32Array(max * 12); this.uv = new Float32Array(max * 8); this.col = new Float32Array(max * 16); this.kind = new Float32Array(max * 8);
    const idx = new Uint32Array(max * 6); for (let i = 0; i < max; i++) { idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6); this.uv.set([-1, -1, 1, -1, 1, 1, -1, 1], i * 8); }
    const m = (this.mesh = new Mesh(name, scene)); this.vb = [new VertexBuffer(engine, this.pos, 'position', true, false, 3), new VertexBuffer(engine, this.uv, 'uv', false, false, 2), new VertexBuffer(engine, this.col, 'color', true, false, 4), new VertexBuffer(engine, this.kind, 'aKind', true, false, 2)];
    for (const b of this.vb) m.setVerticesBuffer(b); m.setIndices(idx, max * 4); m.material = mat; m.alwaysSelectAsActiveMesh = true; m.isPickable = false; m.alphaIndex = group; m.hasVertexAlpha = true;
  }
  begin() { this.n = 0; }
  /** quad centred at c spanned by half axes a and b */
  add(cx: number, cy: number, cz: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, r: number, g: number, b: number, a: number, kind: number, seed: number) {
    if (this.n >= this.max) return; const i = this.n++;
    const p = this.pos, o = i * 12;
    p[o] = cx - ax - bx; p[o + 1] = cy - ay - by; p[o + 2] = cz - az - bz; p[o + 3] = cx + ax - bx; p[o + 4] = cy + ay - by; p[o + 5] = cz + az - bz; p[o + 6] = cx + ax + bx; p[o + 7] = cy + ay + by; p[o + 8] = cz + az + bz; p[o + 9] = cx - ax + bx; p[o + 10] = cy - ay + by; p[o + 11] = cz - az + bz;
    for (let k = 0; k < 4; k++) { const q = i * 16 + k * 4; this.col[q] = r; this.col[q + 1] = g; this.col[q + 2] = b; this.col[q + 3] = a; this.kind[i * 8 + k * 2] = kind; this.kind[i * 8 + k * 2 + 1] = seed; }
  }
  end() { this.mesh.isVisible = this.n > 0; if (!this.n) return; this.vb[0].update(this.pos); this.vb[2].update(this.col); this.vb[3].update(this.kind); if (this.mesh.subMeshes?.[0]) this.mesh.subMeshes[0].indexCount = this.n * 6; }
}

export interface Particle { x: number; y: number; z: number; vx: number; vy: number; vz: number; g: number; drag: number; age: number; life: number; s0: number; s1: number; r: number; gr: number; b: number; a: number; kind: number; seed: number; len: number; add: boolean; floor: number; spin: number }
export type Emit = Partial<Particle> & { x: number; y: number; z: number; life: number };

/** Cosmetic particles only; nothing here is read by gameplay. */
export class Particles {
  list: Particle[] = []; cap = 1400;
  constructor(private alpha: Quads, private add: Quads) {}
  emit(e: Emit) { if (this.list.length >= this.cap) this.list.shift(); this.list.push({ vx: 0, vy: 0, vz: 0, g: 0, drag: 0, age: 0, s0: 0.05, s1: 0.05, r: 1, gr: 1, b: 1, a: 1, kind: 0, seed: Math.random(), len: 0, add: false, floor: -99, spin: 0, ...e }); }
  /** r,u: camera right/up; e: eye */
  update(dt: number, r: number[], u: number[], e: { x: number; y: number; z: number }) {
    const L = this.list; let w = 0;
    for (const p of L) {
      p.age += dt; if (p.age >= p.life) continue; L[w++] = p;
      p.vy -= p.g * dt; const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy *= k; p.vz *= k; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < p.floor) { p.y = p.floor; p.vy = Math.abs(p.vy) * 0.35; p.vx *= 0.5; p.vz *= 0.5; }
      const t = p.age / p.life, s = p.s0 + (p.s1 - p.s0) * Math.sqrt(t), a = p.a * (p.kind === 1 ? Math.min(1, t * 8) * (1 - t) : p.kind === 6 ? 1 : 1 - t * t), q = p.add ? this.add : this.alpha;
      if (p.len > 0) { // stretched along velocity
        let vx = p.vx, vy = p.vy, vz = p.vz; const vl = Math.hypot(vx, vy, vz) || 1; vx /= vl; vy /= vl; vz /= vl; const ex = p.x - e.x, ey = p.y - e.y, ez = p.z - e.z; let sx = vy * ez - vz * ey, sy = vz * ex - vx * ez, sz = vx * ey - vy * ex; const sl = Math.hypot(sx, sy, sz) || 1; sx /= sl; sy /= sl; sz /= sl; const l = p.len * Math.min(1, vl / 8);
        q.add(p.x, p.y, p.z, sx * s, sy * s, sz * s, vx * l, vy * l, vz * l, p.r, p.gr, p.b, a, p.kind, p.seed);
      } else { const c = Math.cos(p.seed * 6.28 + p.spin * p.age), n = Math.sin(p.seed * 6.28 + p.spin * p.age), up = p.kind === 4 ? 1 : 0; const cc = up ? 1 : c, nn = up ? 0 : n; q.add(p.x, p.y, p.z, (r[0] * cc + u[0] * nn) * s, (r[1] * cc + u[1] * nn) * s, (r[2] * cc + u[2] * nn) * s, (u[0] * cc - r[0] * nn) * s, (u[1] * cc - r[1] * nn) * s, (u[2] * cc - r[2] * nn) * s, p.r, p.gr, p.b, a, p.kind, p.seed); }
    }
    L.length = w;
  }
}

export interface Decal { x: number; y: number; z: number; nx: number; ny: number; nz: number; s: number; r: number; g: number; b: number; a: number; kind: number; seed: number; until: number }
