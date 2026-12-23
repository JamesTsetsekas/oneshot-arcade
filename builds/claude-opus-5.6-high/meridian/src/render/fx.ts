import { Effect } from '@babylonjs/core/Materials/effect';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Vector3, Vector4 } from '@babylonjs/core/Maths/math';
import { Constants } from '@babylonjs/core/Engines/constants';
import type { Scene } from '@babylonjs/core/scene';
import type { V3 } from '../core/math';
import { Surf } from '../world/terrain';
import type { World } from '../world/world';
import type { Vehicle } from '../vehicles/vehicle';
import type { Env } from './env';

Effect.ShadersStore['mrFxVertexShader'] = `precision highp float;attribute vec3 position;attribute vec4 color;attribute vec2 uv;uniform mat4 viewProjection;varying vec4 vC;varying vec2 vU;void main(){vC=color;vU=uv;gl_Position=viewProjection*vec4(position,1.);}`;
Effect.ShadersStore['mrFxFragmentShader'] = `precision highp float;varying vec4 vC;varying vec2 vU;uniform float soft;void main(){float d=length(vU);if(d>1.)discard;float a=pow(1.-d,soft);gl_FragColor=vec4(vC.rgb,vC.a*a);}`;
Effect.ShadersStore['mrRainVertexShader'] = `precision highp float;attribute vec3 position;attribute vec2 uv;uniform mat4 viewProjection;uniform vec4 cam;uniform float time;varying float vA;void main(){vec3 box=vec3(26.,15.,26.);vec3 p=mod(position*box+vec3(time*1.4,-time*(13.+position.x*4.),time*.6)-cam.xyz,box)-box*.5+cam.xyz;vec3 v=normalize(p-cam.xyz);vec3 s=normalize(cross(v,vec3(.1,-1.,.05)));p+=s*uv.x*.0055+vec3(-.045,.42,-.02)*uv.y;vA=(1.-uv.y)*smoothstep(13.,5.,length(p-cam.xyz))*smoothstep(.5,2.,length(p-cam.xyz));gl_Position=viewProjection*vec4(p,1.);}`;
Effect.ShadersStore['mrRainFragmentShader'] = `precision highp float;varying float vA;uniform vec4 tint;void main(){gl_FragColor=vec4(tint.rgb,vA*tint.a);}`;
Effect.ShadersStore['mrMarkVertexShader'] = `precision highp float;attribute vec3 position;attribute vec2 uv;uniform mat4 worldViewProjection;varying vec2 vU;void main(){vU=uv;gl_Position=worldViewProjection*vec4(position,1.);}`;
Effect.ShadersStore['mrMarkFragmentShader'] = `precision highp float;varying vec2 vU;uniform vec4 col;uniform float time;void main(){float r=fract(vU.x*6.+time*.12);float a=pow(1.-vU.y,2.2)*(.4+.35*step(.5,r))+.95*smoothstep(.045,.0,vU.y)+.55*smoothstep(.02,0.,abs(vU.y-.16+.03*sin(time*2.)));gl_FragColor=vec4(col.rgb*1.6,a*col.a);}`;

interface P { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; life: number; s0: number; s1: number; r: number; g: number; b: number; a: number; drag: number; grav: number; str: number }
const MAX = 900;
class Layer {
  list: P[] = []; readonly mesh: Mesh; private p = new Float32Array(MAX * 12); private c = new Float32Array(MAX * 16);
  constructor(name: string, scene: Scene, additive: boolean, soft: number) {
    const m = (this.mesh = new Mesh(name, scene)), d = new VertexData(), uv = new Float32Array(MAX * 8), ix = new Uint16Array(MAX * 6); for (let i = 0; i < MAX; i++) { uv.set([-1, -1, 1, -1, 1, 1, -1, 1], i * 8); ix.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6); }
    d.positions = this.p; d.colors = this.c; d.uvs = uv; d.indices = ix; d.applyToMesh(m, true); m.hasVertexAlpha = true; m.alwaysSelectAsActiveMesh = true; m.isPickable = false;
    const mat = new ShaderMaterial(name, scene, 'mrFx', { attributes: ['position', 'color', 'uv'], uniforms: ['viewProjection', 'soft'], needAlphaBlending: true }); mat.alphaMode = additive ? Constants.ALPHA_ADD : Constants.ALPHA_COMBINE; mat.backFaceCulling = false; mat.disableDepthWrite = true; mat.setFloat('soft', soft); m.material = mat; m.renderingGroupId = 0;
  }
  add(o: Partial<P> & { x: number; y: number; z: number }): void { if (this.list.length >= MAX) this.list.shift(); this.list.push({ vx: 0, vy: 0, vz: 0, t: 0, life: 1, s0: 0.2, s1: 0.6, r: 1, g: 1, b: 1, a: 1, drag: 1, grav: 0, str: 0, ...o }); }
  update(dt: number, cam: V3, R: V3, U: V3): void {
    const L = this.list, { p, c } = this; let n = 0;
    for (let i = L.length - 1; i >= 0; i--) { const q = L[i]!; q.t += dt; if (q.t >= q.life) { L[i] = L[L.length - 1]!; L.pop(); continue; } const k = Math.exp(-q.drag * dt); q.vx *= k; q.vy = q.vy * k - q.grav * dt; q.vz *= k; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; }
    for (const q of L) {
      const e = q.t / q.life, s = q.s0 + (q.s1 - q.s0) * Math.sqrt(e), a = q.a * (1 - e); let rx = R.x * s, ry = R.y * s, rz = R.z * s, ux = U.x * s, uy = U.y * s, uz = U.z * s;
      if (q.str > 0) { const l = Math.hypot(q.vx, q.vy, q.vz) || 1, dx = q.vx / l, dy = q.vy / l, dz = q.vz / l, wx = cam.x - q.x, wy = cam.y - q.y, wz = cam.z - q.z; let sx = dy * wz - dz * wy, sy = dz * wx - dx * wz, sz = dx * wy - dy * wx; const sl = Math.hypot(sx, sy, sz) || 1; sx /= sl; sy /= sl; sz /= sl; rx = sx * s; ry = sy * s; rz = sz * s; ux = dx * q.str; uy = dy * q.str; uz = dz * q.str; }
      const o = n * 12; p[o] = q.x - rx - ux; p[o + 1] = q.y - ry - uy; p[o + 2] = q.z - rz - uz; p[o + 3] = q.x + rx - ux; p[o + 4] = q.y + ry - uy; p[o + 5] = q.z + rz - uz; p[o + 6] = q.x + rx + ux; p[o + 7] = q.y + ry + uy; p[o + 8] = q.z + rz + uz; p[o + 9] = q.x - rx + ux; p[o + 10] = q.y - ry + uy; p[o + 11] = q.z - rz + uz;
      for (let k = 0; k < 4; k++) { const w = n * 16 + k * 4; c[w] = q.r; c[w + 1] = q.g; c[w + 2] = q.b; c[w + 3] = a; } n++;
    }
    this.mesh.isVisible = n > 0; if (!n) return; this.mesh.getVertexBuffer(VertexBuffer.PositionKind)!.updateDirectly(p.subarray(0, n * 12), 0); this.mesh.getVertexBuffer(VertexBuffer.ColorKind)!.updateDirectly(c.subarray(0, n * 16), 0); const sm = this.mesh.subMeshes[0]!; sm.indexCount = n * 6; sm.verticesCount = n * 4;
  }
}
const SKID = 700;
/** Particles, rain, tyre marks and mission beacons. */
export class Fx {
  readonly smoke: Layer; readonly fire: Layer; private rain: Mesh; private rainMat: ShaderMaterial; private skid: Mesh; private sp = new Float32Array(SKID * 12); private sc = new Float32Array(SKID * 16); private si = 0; private last = new Map<string, { x: number; y: number; z: number; px: number; pz: number }>(); private beams: { m: Mesh; mat: ShaderMaterial }[] = []; private dirty = false; reduced = false;
  constructor(private scene: Scene, private w: World, private env: Env) {
    this.smoke = new Layer('fx-smoke', scene, false, 1.3); this.fire = new Layer('fx-fire', scene, true, 1.6);
    { const n = 2600, m = (this.rain = new Mesh('rain', scene)), d = new VertexData(), p = new Float32Array(n * 9), uv = new Float32Array(n * 6), ix = new Uint16Array(n * 3); for (let i = 0; i < n; i++) { const x = Math.random(), y = Math.random(), z = Math.random(); for (let k = 0; k < 3; k++) p.set([x, y, z], i * 9 + k * 3); uv.set([-1, 0, 1, 0, 0, 1], i * 6); ix.set([i * 3, i * 3 + 1, i * 3 + 2], i * 3); } d.positions = p; d.uvs = uv; d.indices = ix; d.applyToMesh(m); m.alwaysSelectAsActiveMesh = true; m.isPickable = false; const mat = (this.rainMat = new ShaderMaterial('rain', scene, 'mrRain', { attributes: ['position', 'uv'], uniforms: ['viewProjection', 'cam', 'time', 'tint'], needAlphaBlending: true })); mat.backFaceCulling = false; mat.disableDepthWrite = true; m.material = mat; m.isVisible = false; }
    { const m = (this.skid = new Mesh('skid', scene)), d = new VertexData(), uv = new Float32Array(SKID * 8), ix = new Uint16Array(SKID * 6); for (let i = 0; i < SKID; i++) ix.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6); d.positions = this.sp; d.colors = this.sc; d.uvs = uv; d.indices = ix; d.applyToMesh(m, true); m.hasVertexAlpha = true; m.alwaysSelectAsActiveMesh = true; m.isPickable = false; const mat = new ShaderMaterial('skid', scene, 'mrFx', { attributes: ['position', 'color', 'uv'], uniforms: ['viewProjection', 'soft'], needAlphaBlending: true }); mat.backFaceCulling = false; mat.disableDepthWrite = true; mat.zOffset = -3; mat.setFloat('soft', 0); m.material = mat; }
  }
  private rnd(k: number): number { return (Math.random() - 0.5) * 2 * k; }
  sparks(p: V3, n: V3, count = 9, hot = 1): void { for (let i = 0; i < count; i++) this.fire.add({ x: p.x, y: p.y, z: p.z, vx: n.x * 4 + this.rnd(4), vy: n.y * 4 + 1.5 + Math.random() * 3, vz: n.z * 4 + this.rnd(4), life: 0.18 + Math.random() * 0.3, s0: 0.014, s1: 0.006, str: 0.07, grav: 12, drag: 1.5, r: 3 * hot, g: 1.7 * hot, b: 0.6 * hot }); }
  dust(p: V3, n: V3, c: readonly [number, number, number] = [0.6, 0.55, 0.48], count = 5, size = 0.3): void { for (let i = 0; i < count; i++) this.smoke.add({ x: p.x, y: p.y, z: p.z, vx: n.x * 1.6 + this.rnd(0.8), vy: n.y * 1.4 + Math.random(), vz: n.z * 1.6 + this.rnd(0.8), life: 0.5 + Math.random() * 0.5, s0: size * 0.3, s1: size * (1 + Math.random()), drag: 3, a: 0.5, r: c[0], g: c[1], b: c[2] }); }
  tracer(a: V3, b: V3, stun: boolean): void { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz) || 1, v = 0.001; const seg = stun ? l / 2 : Math.min(l / 2, 9); this.fire.add({ x: a.x + (dx / l) * (stun ? seg : l * 0.4), y: a.y + (dy / l) * (stun ? seg : l * 0.4), z: a.z + (dz / l) * (stun ? seg : l * 0.4), vx: dx * v, vy: dy * v, vz: dz * v, drag: 0, life: stun ? 0.22 : 0.06, s0: stun ? 0.02 : 0.012, s1: 0.004, str: seg, r: stun ? 0.4 : 2.4, g: stun ? 2.2 : 1.5, b: stun ? 2.4 : 0.7, a: 0.8 }); }
  muzzle(p: V3, stun: boolean): void { const k = this.reduced ? 0.35 : 1; this.fire.add({ ...p, life: 0.06, s0: 0.2, s1: 0.3, r: (stun ? 0.4 : 4) * k, g: (stun ? 2.2 : 2.4) * k, b: (stun ? 2.6 : 0.9) * k, a: 0.9 }); if (!stun) this.smoke.add({ ...p, vy: 0.6, life: 0.7, s0: 0.05, s1: 0.32, a: 0.22, r: 0.6, g: 0.6, b: 0.6 }); }
  splash(x: number, z: number, big: boolean): void { for (let i = 0; i < (big ? 34 : 10); i++) this.smoke.add({ x: x + this.rnd(0.5), y: -1.5, z: z + this.rnd(0.5), vx: this.rnd(big ? 3 : 1.4), vy: 2 + Math.random() * (big ? 5 : 2), vz: this.rnd(big ? 3 : 1.4), grav: 10, drag: 0.4, life: 0.7 + Math.random() * 0.5, s0: 0.08, s1: big ? 0.5 : 0.24, a: 0.55, r: 0.75, g: 0.86, b: 0.9 }); }
  wheels(v: Vehicle, dt: number, wet: number): void {
    for (let i = 0; i < v.wheels.length; i++) {
      const w = v.wheels[i]!, key = `${v.id}:${i}`, act = w.ground && w.slip > 0.32 && v.speed > 2.5, p = v.toWorld(w.lx, 0, w.lz), y = this.w.height(p.x, p.z) + 0.02, l = this.last.get(key), road = w.surf === Surf.Road || w.surf === Surf.Walk || w.surf === Surf.Paving || w.surf === Surf.Plaza;
      if (act && road && wet < 0.5) { const d = l ? Math.hypot(p.x - l.x, p.z - l.z) : 9; if (l && d > 0.22 && d < 3) { const wx = (-(p.z - l.z) / d) * 0.085, wz = ((p.x - l.x) / d) * 0.085, o = this.si * 12; this.sp.set([l.x - l.px, l.y, l.z - l.pz, l.x + l.px, l.y, l.z + l.pz, p.x + wx, y, p.z + wz, p.x - wx, y, p.z - wz], o); const a = Math.min(0.62, w.slip * 0.55); for (let k = 0; k < 4; k++) this.sc.set([0.012, 0.012, 0.014, a], this.si * 16 + k * 4); this.si = (this.si + 1) % SKID; this.dirty = true; this.last.set(key, { x: p.x, y, z: p.z, px: wx, pz: wz }); } else if (!l || d >= 3) this.last.set(key, { x: p.x, y, z: p.z, px: 0, pz: 0 }); } else if (l) this.last.delete(key);
      if (act && Math.random() < dt * 34 * Math.min(1, w.slip)) this.smoke.add({ x: p.x, y: y + 0.12, z: p.z, vx: v.vel.x * 0.12 + this.rnd(0.5), vy: 0.6, vz: v.vel.z * 0.12 + this.rnd(0.5), life: 1.1, s0: 0.16, s1: 1.25, a: wet > 0.4 ? 0.2 : 0.3, drag: 1.2, ...(road ? { r: 0.82, g: 0.82, b: 0.84 } : { r: 0.5, g: 0.42, b: 0.32 }) });
      else if (wet > 0.35 && v.speed > 7 && w.ground && Math.random() < dt * v.speed * 1.1) this.smoke.add({ x: p.x, y: y + 0.1, z: p.z, vx: v.vel.x * 0.35 + this.rnd(0.7), vy: 1 + Math.random(), vz: v.vel.z * 0.35 + this.rnd(0.7), life: 0.55, s0: 0.1, s1: 0.75, a: 0.16 * wet, grav: 2, r: 0.7, g: 0.76, b: 0.82 });
      else if (!road && v.speed > 6 && w.ground && Math.random() < dt * 8) this.smoke.add({ x: p.x, y: y + 0.1, z: p.z, vy: 0.7, life: 1, s0: 0.15, s1: 0.95, a: 0.2, r: 0.55, g: 0.47, b: 0.36 });
    }
    if (v.health < 45 && Math.random() < dt * (v.health < 18 ? 22 : 9)) { const p = v.toWorld(this.rnd(0.3), v.spec.height * 0.62, v.spec.len * 0.36), k = v.health < 18 ? 0.09 : 0.5; this.smoke.add({ x: p.x, y: p.y, z: p.z, vx: v.vel.x * 0.4, vy: 1.7, vz: v.vel.z * 0.4, life: 1.7, s0: 0.18, s1: 1.3, a: 0.5, r: k, g: k, b: k }); }
  }
  /** Pillar-of-light mission beacons, reused by index. */
  markers(list: readonly { x: number; z: number; r: number; col: readonly [number, number, number]; h: number }[], time: number): void {
    list.forEach((k, i) => {
      let b = this.beams[i]; if (!b) { const m = new Mesh('beam', this.scene), d = new VertexData(), p: number[] = [], uv: number[] = [], ix: number[] = [], n = 32; for (let q = 0; q <= n; q++) { const a = (q / n) * 6.2832; p.push(Math.cos(a), 0, Math.sin(a), Math.cos(a), 1, Math.sin(a)); uv.push(q / n, 0, q / n, 1); if (q < n) ix.push(q * 2, q * 2 + 1, q * 2 + 3, q * 2, q * 2 + 3, q * 2 + 2); } d.positions = p; d.uvs = uv; d.indices = ix; d.applyToMesh(m); const mat = new ShaderMaterial('beam', this.scene, 'mrMark', { attributes: ['position', 'uv'], uniforms: ['worldViewProjection', 'col', 'time'], needAlphaBlending: true }); mat.alphaMode = Constants.ALPHA_ADD; mat.backFaceCulling = false; mat.disableDepthWrite = true; m.material = mat; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; this.beams[i] = b = { m, mat }; }
      b.m.isVisible = true; b.m.position.set(k.x, this.w.landHeight(k.x, k.z) + 0.05, k.z); b.m.scaling.set(k.r, k.h, k.r); b.mat.setVector4('col', new Vector4(k.col[0], k.col[1], k.col[2], 0.85 * Math.min(1, Math.max(0.1, (Math.hypot(k.x - (this.scene.activeCamera?.position.x ?? 0), k.z - (this.scene.activeCamera?.position.z ?? 0)) - k.r - 2) / 11)))); b.mat.setFloat('time', time);
    });
    for (let i = list.length; i < this.beams.length; i++) this.beams[i]!.m.isVisible = false;
  }
  update(dt: number, cam: V3, R: V3, U: V3, indoors: boolean): void {
    this.smoke.update(dt, cam, R, U); this.fire.update(dt, cam, R, U); const e = this.env;
    if (this.dirty) { this.dirty = false; this.skid.getVertexBuffer(VertexBuffer.PositionKind)!.updateDirectly(this.sp, 0); this.skid.getVertexBuffer(VertexBuffer.ColorKind)!.updateDirectly(this.sc, 0); }
    this.rain.isVisible = e.rain > 0.06 && !indoors; if (this.rain.isVisible) { this.rainMat.setVector4('cam', new Vector4(cam.x, cam.y, cam.z, 0)); this.rainMat.setFloat('time', e.time); const b = 0.35 + (1 - e.night) * 0.5; this.rainMat.setVector4('tint', new Vector4(0.7 * b, 0.8 * b, 0.95 * b, e.rain * 0.42)); }
  }
}
void Vector3;
