import { Mesh } from '@babylonjs/core/Meshes/mesh';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
import { Constants } from '@babylonjs/core/Engines/constants';
import type { Scene } from '@babylonjs/core/scene';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';

/**
 * Two pooled draw calls carry every particle and every ground mark. Per-instance data is packed into the
 * thin-instance matrix: particles = [pos, size][vel, stretch][rgb, additive][shape, seed, alpha, roll].
 */
ShaderStore.ShadersStore.puffVertexShader = `
precision highp float; attribute vec3 position; attribute vec4 world0; attribute vec4 world1; attribute vec4 world2; attribute vec4 world3;
uniform mat4 viewProjection; uniform vec3 eye; uniform vec3 camR; uniform vec3 camU; varying vec2 vU; varying vec4 vC; varying vec4 vP; varying vec3 vW;
void main(void){ vec3 c = world0.xyz; float s = world0.w; vec2 q = position.xy; vec3 r = camR, u = camU;
 if (world1.w > 0.0) { vec3 f = normalize(c - eye); vec3 v = world1.xyz; float l = length(v); vec3 d = l > 1e-4 ? v / l : u; u = d * (1.0 + world1.w * l); r = normalize(cross(f, d)); }
 else { float a = world3.w, k = cos(a), m = sin(a); q = vec2(q.x * k - q.y * m, q.x * m + q.y * k); }
 vec3 p = c + (r * q.x + u * q.y) * s; vU = position.xy; vC = vec4(world2.rgb, world3.z); vP = vec4(world3.xy, world2.w, 0.0); vW = p; gl_Position = viewProjection * vec4(p, 1.0); }`;
ShaderStore.ShadersStore.puffFragmentShader = `
precision highp float; varying vec2 vU; varying vec4 vC; varying vec4 vP; varying vec3 vW; uniform sampler2D noiseTex; uniform vec4 focus; uniform vec4 fogP;
void main(void){ float r = length(vU), a = 0.0; vec3 c = vC.rgb; float k = vP.x;
 if (k < 0.5) { a = pow(max(1.0 - r, 0.0), 2.2); }
 else if (k < 1.5) { a = max(1.0 - abs(vU.x) * 2.2, 0.0) * max(1.0 - vU.y * vU.y, 0.0); a *= a; c += vec3(0.5) * a * a; }
 else if (k < 2.5) { float n = texture2D(noiseTex, vU * 0.16 + vP.y * vec2(7.3, 3.1)).r; a = smoothstep(1.0, 0.25, r + (0.55 - n) * 1.1) * 0.8; c *= 0.6 + 0.8 * n; }
 else if (k < 3.5) { a = smoothstep(0.16, 0.0, abs(r - 0.84)); }
 else if (k < 4.5) { a = step(abs(vU.x) + abs(vU.y) * 0.6, 0.55); }
 else if (k < 5.5) { float t = vU.y * 0.5 + 0.5, n = texture2D(noiseTex, vec2(vU.x * 0.22 + vP.y * 5.0, vU.y * 0.16 - vP.w)).r; float w = 0.02 + 1.5 * sqrt(max(t, 0.0)) * (1.0 - t); a = smoothstep(w, w * 0.15, abs(vU.x + (n - 0.5) * t * 0.7) + abs(0.5 - n) * 0.25); c = mix(c, vec3(1.0, 0.62, 0.18) * 1.15, a * a * 0.45); }
 if (k > 1.5 && k < 3.5) a *= smoothstep(0.0, 0.4, vW.y); // soft where smoke and shells meet the floor
 a *= vC.a; a *= 1.0 - smoothstep(fogP.x, fogP.y + 6.0, length(vW.xz - focus.xz)); if (a < 0.004) discard; gl_FragColor = vec4(c * a, a * (1.0 - vP.z)); }`;

/** Ground marks = [x, y, z, rot][sx, sz, shape, progress][rgb, alpha][param, age, pattern, seed]. */
ShaderStore.ShadersStore.markVertexShader = `
precision highp float; attribute vec3 position; attribute vec4 world0; attribute vec4 world1; attribute vec4 world2; attribute vec4 world3; uniform mat4 viewProjection;
varying vec2 vU; varying vec4 vC; varying vec4 vA; varying vec4 vB; varying vec2 vS; varying vec3 vW;
void main(void){ vec2 q = position.xy * world1.xy; float a = world0.w, c = cos(a), s = sin(a); vec3 p = vec3(world0.x + q.x * c + q.y * s, world0.y, world0.z - q.x * s + q.y * c); vU = position.xy; vS = world1.xy; vC = world2; vA = world1; vB = world3; vW = p; gl_Position = viewProjection * vec4(p, 1.0); }`;
ShaderStore.ShadersStore.markFragmentShader = `
precision highp float; varying vec2 vU; varying vec4 vC; varying vec4 vA; varying vec4 vB; varying vec2 vS; varying vec3 vW; uniform sampler2D noiseTex; uniform float time; uniform vec4 focus; uniform vec4 fogP;
float line(float d, float w){ return smoothstep(w, w * 0.25, abs(d)); }
void main(void){ float r = length(vU), k = vA.z, p = vA.w, a = 0.0, add = 0.0; vec3 c = vC.rgb; float n = texture2D(noiseTex, vW.xz * 0.23).r; float px = 0.055 / vS.x;
 float pat = vB.z > 0.5 ? step(0.5, fract((vW.x + vW.z) * 1.6)) * 0.35 : 0.0;
 if (k < 0.5) { a = pow(max(1.0 - r, 0.0), 1.3) * 0.75; }                                   // contact shadow
 else if (k < 1.5) {                                                                        // circle or cone telegraph
   float ang = abs(atan(vU.x, vU.y)), half_ = vB.x; float inA = smoothstep(half_ + 0.012, half_ - 0.012, ang); if (half_ > 3.1) inA = 1.0; if (r > 1.0) discard;
   float fill = smoothstep(p, p - 0.05, r); float edge = line(r - 0.985, px * 1.6); float side = half_ > 3.1 ? 0.0 : line((ang - half_) * r, px * 1.4) * step(ang, half_ + px * 2.0);
   a = inA * (0.13 + 0.24 * fill * (0.6 + 0.8 * n) + pat) + (edge * inA + side) * 0.95; a += inA * line(r - p, px * 2.2) * 0.8; add = 0.55; }
 else if (k < 2.5) {                                                                        // lane telegraph
   float e = min((1.0 - abs(vU.x)) * vS.x, (1.0 - abs(vU.y)) * vS.y), y = vU.y * 0.5 + 0.5; a = 0.14 + 0.25 * step(y, p) * (0.6 + 0.8 * n) + smoothstep(0.085, 0.03, e) * 0.85 + pat; a += smoothstep(0.05, 0.0, abs(y - p)) * 0.6; a += smoothstep(0.16, 0.0, abs(fract(y * vS.y * 0.7 - time * 1.4 + abs(vU.x) * 0.5) - 0.5)) * 0.12; add = 0.55; }
 else if (k < 3.5) { float w = vB.x; a = line(r - (1.0 - w), w); add = 0.7; }                // ring
 else if (k < 4.5) { float nn = texture2D(noiseTex, vU * 0.21 + vB.w).r; a = smoothstep(1.0, 0.35, r + (0.5 - nn) * 0.9) * smoothstep(1.0, 0.85, r); }   // stain
 else if (k < 5.5) { float n1 = texture2D(noiseTex, vW.xz * 0.19 + time * vec2(0.05, 0.03)).r, n2 = texture2D(noiseTex, vW.xz * 0.31 - time * vec2(0.04, 0.06)).r; float b = smoothstep(1.0, 0.72, r + (0.5 - n1) * 0.35); a = b * (0.3 + 1.1 * n1 * n2) + line(r - 0.9 + (0.5 - n1) * 0.3, 0.1) * 0.55; a *= smoothstep(1.0, 0.92, r); c *= 0.7 + 1.4 * n1 * n2; add = 0.5; if (vB.x < 3.1) { float ang = abs(atan(vU.x, vU.y)); if (r > 1.0) discard; a = (0.25 + 0.9 * n1 * n2) * smoothstep(vB.x, vB.x - 0.05, ang) * smoothstep(1.0, 0.95, r) + 0.6 * smoothstep(0.03, 0.0, abs(ang - vB.x)); } }   // liquid pool
 else if (k < 6.5) { float seg = step(0.25, fract((atan(vU.x, vU.y) / 6.2831 + time * 0.05) * 6.0)); a = line(r - 0.86, 0.13) * seg; add = 0.6; }   // selection
 else if (k < 7.5) { float w = 1.0 - abs(vU.x); float core = pow(w, 5.0); a = pow(w, 1.4) * 0.6 + core; a *= 0.8 + 0.35 * sin(vU.y * vS.y * 3.0 - time * 26.0) * n; c = mix(c, vec3(1.0, 0.93, 0.8), core * 0.8); add = 0.95; }   // beam
 else { float ang = atan(vU.x, vU.y); float rays = 0.5 + 0.5 * sin(ang * 8.0 + vB.w); float w = texture2D(noiseTex, vec2(ang * 0.4, r * 0.3)).r; a = smoothstep(1.0, 0.1, r + rays * 0.25 + (0.5 - w) * 0.6) * smoothstep(1.0, 0.8, r); }   // cracked scorch
 a *= vC.a; a *= 1.0 - smoothstep(fogP.x, fogP.y, length(vW.xz - focus.xz)); if (a < 0.004) discard; a = min(a, 1.0); gl_FragColor = vec4(c * a, a * (1.0 - add)); }`;

const quad = (name: string, scene: Scene) => { const m = new Mesh(name, scene), d = new VertexData(); d.positions = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]; d.indices = [0, 1, 2, 0, 2, 3]; d.applyToMesh(m); m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.doNotSyncBoundingInfo = true; return m; };

class Batch {
  mesh: Mesh; buf: Float32Array; n = 0; private vb: VertexBuffer[] = [];
  constructor(name: string, scene: Scene, public mat: ShaderMaterial, public cap: number, group: number) {
    this.mesh = quad(name, scene); this.mesh.material = mat; this.mesh.renderingGroupId = group; this.buf = new Float32Array(cap * 16);
    this.mesh.thinInstanceSetBuffer('matrix', this.buf, 16, false); this.mesh.thinInstanceCount = 0; void this.vb;
  }
  flush() { this.mesh.thinInstanceCount = this.n; this.mesh.isVisible = this.n > 0; if (this.n) this.mesh.thinInstanceBufferUpdated('matrix'); }
}
function mat(name: string, scene: Scene, noise: BaseTexture, uniforms: string[]) {
  const m = new ShaderMaterial(name, scene, name, { attributes: ['position', 'world0', 'world1', 'world2', 'world3'], uniforms: ['viewProjection', 'time', 'focus', 'fogP', ...uniforms], samplers: ['noiseTex'], needAlphaBlending: true });
  m.setTexture('noiseTex', noise); m.backFaceCulling = false; m.disableDepthWrite = true; m.alphaMode = Constants.ALPHA_PREMULTIPLIED; return m;
}
export interface PSpec { x: number; y: number; z: number; vx?: number; vy?: number; vz?: number; size: number; end?: number; life: number; c: [number, number, number]; add?: number; shape?: number; alpha?: number; g?: number; drag?: number; stretch?: number; spin?: number; ground?: boolean; fadeIn?: number }
export const SHAPE = { glow: 0, spark: 1, smoke: 2, ring: 3, flake: 4, flame: 5 } as const;

/** CPU particles in flat arrays: no per-particle allocation, no collection spikes in combat. */
export class Particles {
  batch: Batch; mat: ShaderMaterial; private d: Float32Array; private n = 0; budget = 1; static S = 24;
  constructor(scene: Scene, noise: BaseTexture, public cap = 3600) { this.mat = mat('puff', scene, noise, ['eye', 'camR', 'camU']); this.batch = new Batch('particles', scene, this.mat, cap, 1); this.d = new Float32Array(cap * Particles.S); }
  get count() { return this.n; }
  emit(p: PSpec) {
    if (this.n >= this.cap || (this.budget < 1 && Math.random() > this.budget)) return; const o = this.n++ * Particles.S, d = this.d;
    d[o] = p.x; d[o + 1] = p.y; d[o + 2] = p.z; d[o + 3] = p.vx ?? 0; d[o + 4] = p.vy ?? 0; d[o + 5] = p.vz ?? 0; d[o + 6] = p.size; d[o + 7] = p.end ?? p.size; d[o + 8] = 0; d[o + 9] = p.life; d[o + 10] = p.c[0]; d[o + 11] = p.c[1]; d[o + 12] = p.c[2]; d[o + 13] = p.add ?? 1; d[o + 14] = p.shape ?? 0; d[o + 15] = p.alpha ?? 1; d[o + 16] = p.g ?? 0; d[o + 17] = p.drag ?? 0; d[o + 18] = p.stretch ?? 0; d[o + 19] = p.shape === SHAPE.flame ? (Math.random() - 0.5) * 0.6 : Math.random() * 6.28; d[o + 20] = p.spin ?? 0; d[o + 21] = Math.random(); d[o + 22] = p.ground ? 1 : 0; d[o + 23] = p.fadeIn ?? 0.08;
  }
  update(dt: number) {
    const d = this.d, S = Particles.S, b = this.batch.buf; let i = 0;
    while (i < this.n) {
      const o = i * S; d[o + 8]! += dt;
      if (d[o + 8]! >= d[o + 9]!) { const l = --this.n * S; if (l !== o) d.copyWithin(o, l, l + S); continue; }
      const k = Math.max(0, 1 - d[o + 17]! * dt); d[o + 3]! *= k; d[o + 4]! = d[o + 4]! * k - d[o + 16]! * dt; d[o + 5]! *= k;
      d[o]! += d[o + 3]! * dt; d[o + 1]! += d[o + 4]! * dt; d[o + 2]! += d[o + 5]! * dt; d[o + 19]! += d[o + 20]! * dt;
      if (d[o + 22]! && d[o + 1]! < 0.05) { d[o + 1] = 0.05; d[o + 4] = -d[o + 4]! * 0.35; d[o + 3]! *= 0.6; d[o + 5]! *= 0.6; }
      const t = d[o + 8]! / d[o + 9]!, q = i * 16, sz = d[o + 6]! + (d[o + 7]! - d[o + 6]!) * (1 - (1 - t) * (1 - t));
      b[q] = d[o]!; b[q + 1] = d[o + 1]!; b[q + 2] = d[o + 2]!; b[q + 3] = sz; b[q + 4] = d[o + 3]!; b[q + 5] = d[o + 4]!; b[q + 6] = d[o + 5]!; b[q + 7] = d[o + 18]!; b[q + 8] = d[o + 10]!; b[q + 9] = d[o + 11]!; b[q + 10] = d[o + 12]!; b[q + 11] = d[o + 13]!; b[q + 12] = d[o + 14]!; b[q + 13] = d[o + 21]!;
      const fi = d[o + 23]!; b[q + 14] = d[o + 15]! * Math.min(1, t / Math.max(0.001, fi)) * (1 - t * t); b[q + 15] = d[o + 19]!; i++;
    }
    this.batch.n = this.n;
  }
  /** One-frame sprite, for things whose position the simulation already owns (projectiles, beams of loot light). */
  now(x: number, y: number, z: number, dx: number, dy: number, dz: number, size: number, stretch: number, shape: number, c: readonly number[], add = 1, alpha = 1, roll = 0) {
    if (this.batch.n >= this.cap) return; const q = this.batch.n++ * 16, b = this.batch.buf; b[q] = x; b[q + 1] = y; b[q + 2] = z; b[q + 3] = size; b[q + 4] = dx; b[q + 5] = dy; b[q + 6] = dz; b[q + 7] = stretch; b[q + 8] = c[0]!; b[q + 9] = c[1]!; b[q + 10] = c[2]!; b[q + 11] = add; b[q + 12] = shape; b[q + 13] = 0.37; b[q + 14] = alpha; b[q + 15] = roll;
  }
  flush() { this.batch.flush(); }
  clear() { this.n = 0; }
}
export const MARK = { shadow: 0, area: 1, lane: 2, ring: 3, stain: 4, pool: 5, select: 6, beam: 7, scorch: 8 } as const;
/** Immediate-mode ground marks, rebuilt every frame, plus a ring buffer of lasting stains. */
export class Marks {
  batch: Batch; top: Batch; mat: ShaderMaterial; private stains: { x: number; z: number; r: number; rot: number; c: [number, number, number]; a: number; life: number; t: number; k: number; seed: number }[] = []; pattern = false;
  constructor(scene: Scene, noise: BaseTexture) { this.mat = mat('mark', scene, noise, []); this.mat.zOffset = -2; this.batch = new Batch('marks', scene, this.mat, 420, 0); this.top = new Batch('marksTop', scene, this.mat, 160, 0); this.batch.mesh.alphaIndex = 1; this.top.mesh.alphaIndex = 2; }
  begin() { this.batch.n = 0; this.top.n = 0; }
  put(top: boolean, x: number, z: number, rot: number, sx: number, sz: number, shape: number, c: readonly [number, number, number], alpha: number, progress = 1, param = 3.2, seed = 0, y = 0.03) {
    const B = top ? this.top : this.batch; if (B.n >= B.cap) return; const q = B.n++ * 16, b = B.buf;
    b[q] = x; b[q + 1] = y + (top ? 0.015 : 0); b[q + 2] = z; b[q + 3] = rot; b[q + 4] = sx; b[q + 5] = sz; b[q + 6] = shape; b[q + 7] = progress; b[q + 8] = c[0]; b[q + 9] = c[1]; b[q + 10] = c[2]; b[q + 11] = alpha; b[q + 12] = param; b[q + 13] = 0; b[q + 14] = this.pattern && (shape === 1 || shape === 2) ? 1 : 0; b[q + 15] = seed;
  }
  stain(x: number, z: number, r: number, c: [number, number, number], a: number, life: number, k: number = MARK.stain) { if (this.stains.length > 70) this.stains.shift(); this.stains.push({ x, z, r, rot: Math.random() * 6.28, c, a, life, t: 0, k, seed: Math.random() * 9 }); }
  drawStains(dt: number) { for (const s of this.stains) { s.t += dt; this.put(false, s.x, s.z, s.rot, s.r, s.r, s.k, s.c, s.a * Math.min(1, s.t * 8) * Math.min(1, (s.life - s.t) / 2), 1, 3.2, s.seed, 0.018); } this.stains = this.stains.filter((s) => s.t < s.life); }
  end() { this.batch.flush(); this.top.flush(); }
  clear() { this.stains = []; }
}

/** Weapon ribbons: a fading strip rebuilt from the last few tip positions. */
ShaderStore.ShadersStore.trailVertexShader = `precision highp float; attribute vec3 position; attribute vec4 color; uniform mat4 viewProjection; varying vec4 vC; void main(void){ vC = color; gl_Position = viewProjection * vec4(position, 1.0); }`;
ShaderStore.ShadersStore.trailFragmentShader = `precision highp float; varying vec4 vC; void main(void){ gl_FragColor = vec4(vC.rgb * vC.a, 0.0); }`;
export class Trails {
  mesh: Mesh; private pos: Float32Array; private col: Float32Array; private strips = new Map<number, { p: number[][]; c: [number, number, number]; }>(); static MAX = 1400;
  constructor(scene: Scene) {
    this.mesh = new Mesh('trails', scene); this.pos = new Float32Array(Trails.MAX * 3); this.col = new Float32Array(Trails.MAX * 4); const idx: number[] = []; for (let i = 0; i + 5 < Trails.MAX; i += 6) idx.push(i, i + 1, i + 2, i + 3, i + 4, i + 5);
    const m = new ShaderMaterial('trail', scene, 'trail', { attributes: ['position', 'color'], uniforms: ['viewProjection'], needAlphaBlending: true }); m.backFaceCulling = false; m.disableDepthWrite = true; m.alphaMode = Constants.ALPHA_PREMULTIPLIED; this.mesh.material = m;
    this.mesh.setVerticesData(VertexBuffer.PositionKind, this.pos, true); this.mesh.setVerticesData(VertexBuffer.ColorKind, this.col, true, 4); this.mesh.setIndices(idx); this.mesh.alwaysSelectAsActiveMesh = true; this.mesh.isPickable = false; this.mesh.renderingGroupId = 1; this.mesh.hasVertexAlpha = true;
  }
  push(id: number, a: number[], b: number[], c: [number, number, number]) { let s = this.strips.get(id); if (!s) this.strips.set(id, (s = { p: [], c })); s.c = c; s.p.push([...a, ...b, 0]); if (s.p.length > 16) s.p.shift(); }
  update(dt: number) {
    let v = 0; this.pos.fill(0);
    for (const [id, s] of this.strips) {
      for (const p of s.p) p[6]! += dt; s.p = s.p.filter((p) => p[6]! < 0.16); if (!s.p.length) { this.strips.delete(id); continue; }
      for (let i = 0; i < s.p.length - 1 && v + 6 < Trails.MAX; i++) { const A = s.p[i]!, B = s.p[i + 1]!, fa = 1 - A[6]! / 0.16, fb = 1 - B[6]! / 0.16; const put = (p: number[], o: number, a: number) => { this.pos.set([p[o]!, p[o + 1]!, p[o + 2]!], v * 3); this.col.set([s.c[0], s.c[1], s.c[2], a], v * 4); v++; }; put(A, 0, 0); put(A, 3, fa * fa); put(B, 3, fb * fb); put(A, 0, 0); put(B, 3, fb * fb); put(B, 0, 0); }
    }
    this.mesh.isVisible = v > 0; if (v) { this.mesh.updateVerticesData(VertexBuffer.PositionKind, this.pos); this.mesh.updateVerticesData(VertexBuffer.ColorKind, this.col); }
  }
}
