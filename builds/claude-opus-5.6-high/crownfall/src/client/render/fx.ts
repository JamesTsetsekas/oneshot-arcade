import * as THREE from 'three';
import type { GameEvent, ZoneSnap } from '../../protocol/types';
import { GB } from './geo';
import { NOISE_GLSL, U } from './shared';
import type { ViewProj } from '../runtime/view';

type C = THREE.Color; const col = (h: string, k = 1): C => new THREE.Color(h).multiplyScalar(k);
/** Particle shapes: 0 soft glow, 1 spark streak, 2 shard, 3 smoke, 4 ring, 5 moth, 6 page, 7 leaf */
const PVERT = `attribute vec4 iPos; attribute vec4 iCol; attribute vec4 iMisc; varying vec2 vUv; varying vec4 vCol; varying float vT;
void main(){ vUv = uv*2.0-1.0; vCol = iCol; vT = iMisc.x; vec3 r = vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]), u = vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); float c = cos(iMisc.y), s = sin(iMisc.y); vec2 q = position.xy; q.x *= iMisc.z; q = vec2(q.x*c-q.y*s, q.x*s+q.y*c); if (vT > 4.5 && vT < 5.5) q.x *= 0.35+0.65*abs(sin(iMisc.w)); gl_Position = projectionMatrix * viewMatrix * vec4(iPos.xyz + (r*q.x + u*q.y)*iPos.w, 1.0); }`;
const PFRAG = `varying vec2 vUv; varying vec4 vCol; varying float vT;
void main(){ float d = length(vUv), a = 0.0; vec2 p = vUv; if (vT < 0.5) a = pow(max(0.0,1.0-d),1.8); else if (vT < 1.5) a = pow(max(0.0,1.0-abs(p.y)),2.0)*pow(max(0.0,1.0-abs(p.x)),0.7); else if (vT < 2.5) a = step(abs(p.x)*1.4+abs(p.y),0.95)*(0.55+0.45*step(p.x,0.0)); else if (vT < 3.5) a = smoothstep(1.0,0.25,d)*0.6; else if (vT < 4.5) a = smoothstep(0.16,0.0,abs(d-0.8)); else if (vT < 5.5) { vec2 q = vec2(abs(p.x)-0.42, p.y*1.2-0.1); a = smoothstep(0.5,0.3,length(q)) + smoothstep(0.35,0.0,abs(p.x)*2.4+abs(p.y)*0.7); a = min(a,1.0); } else if (vT < 6.5) a = step(abs(p.x),0.72)*step(abs(p.y),0.9)*(0.6+0.4*step(0.25,fract(p.y*3.0))); else a = smoothstep(0.1,0.0,abs(p.x)-0.35*(1.0-p.y*p.y)); if (a*vCol.a < 0.004) discard; gl_FragColor = vec4(vCol.rgb, a*vCol.a); }`;
export interface PSpec { x: number; y: number; z: number; vx?: number; vy?: number; vz?: number; size: number; end?: number; life: number; c: C; a?: number; type?: number; g?: number; drag?: number; rot?: number; spin?: number; stretch?: number; add?: boolean; delay?: number }
interface P extends PSpec { t: number; on: boolean }
class Particles {
  readonly mesh: THREE.Mesh; private list: P[] = []; private head = 0; private pos: THREE.InstancedBufferAttribute; private colr: THREE.InstancedBufferAttribute; private misc: THREE.InstancedBufferAttribute; private geo: THREE.InstancedBufferGeometry;
  constructor(readonly max: number, additive: boolean) {
    const b = new THREE.PlaneGeometry(1, 1); this.geo = new THREE.InstancedBufferGeometry(); this.geo.index = b.index; this.geo.setAttribute('position', b.attributes.position); this.geo.setAttribute('uv', b.attributes.uv); const mk = () => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); return a; }; this.pos = mk(); this.colr = mk(); this.misc = mk(); this.geo.setAttribute('iPos', this.pos); this.geo.setAttribute('iCol', this.colr); this.geo.setAttribute('iMisc', this.misc); this.geo.instanceCount = 0;
    this.mesh = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({ vertexShader: PVERT, fragmentShader: PFRAG, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending })); this.mesh.frustumCulled = false; this.mesh.renderOrder = additive ? 20 : 19;
  }
  emit(s: PSpec) { const p = { ...s, t: -(s.delay ?? 0), on: true }; if (this.list.length < this.max) this.list.push(p); else { this.list[this.head] = p; this.head = (this.head + 1) % this.max; } }
  update(dt: number) {
    let n = 0; for (let i = this.list.length - 1; i >= 0; i--) { const p = this.list[i]; p.t += dt; if (p.t >= p.life) { this.list[i] = this.list[this.list.length - 1]; this.list.pop(); continue; } }
    this.head = 0; for (const p of this.list) { if (p.t < 0) continue; const d = Math.exp(-(p.drag ?? 1.5) * dt); p.vx = (p.vx ?? 0) * d; p.vy = ((p.vy ?? 0) - (p.g ?? 0) * dt) * d; p.vz = (p.vz ?? 0) * d; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0.05 && (p.g ?? 0) > 0) { p.y = 0.05; p.vy = Math.abs(p.vy) * 0.3; } p.rot = (p.rot ?? 0) + (p.spin ?? 0) * dt; const k = p.t / p.life, a = (p.a ?? 1) * Math.min(1, (1 - k) * 2.2) * Math.min(1, k * 12 + 0.3); this.pos.setXYZW(n, p.x, p.y, p.z, p.size + ((p.end ?? p.size * 0.4) - p.size) * k); this.colr.setXYZW(n, p.c.r, p.c.g, p.c.b, a); this.misc.setXYZW(n, p.type ?? 0, p.rot, p.stretch ?? 1, p.t * 22); n++; }
    this.geo.instanceCount = n; this.mesh.visible = n > 0; if (n) this.pos.needsUpdate = this.colr.needsUpdate = this.misc.needsUpdate = true;
  }
  get count() { return this.list.length; }
}

// --- Ground decals: every telegraph, zone, ring and slash is one shader ------------------------------------
const DFRAG = `varying vec2 vP; uniform float uTime, uShape, uStyle, uR, uW, uK, uA, uHostile; uniform vec3 uC; ${NOISE_GLSL}
float sdf(vec2 p){ if (uShape < 0.5) return length(p)-uR; if (uShape < 1.5) { float l=length(p), an=abs(atan(p.y,p.x)); float side = (an-uW)*l; return max(l-uR, an < uW ? -abs(side) : min(abs(side), l)); } if (uShape < 2.5) { vec2 q=abs(p)-vec2(uR,uW)*0.5; return max(q.x,q.y); } return abs(length(p)-uR)-uW; }
void main(){ float d = sdf(vP), l = length(vP), an = atan(vP.y,vP.x); vec3 c = uC; float a = 0.0; float in_ = smoothstep(0.03,-0.03,d);
 if (uStyle < 0.5) { // telegraph
   float edge = smoothstep(0.13,0.02,abs(d+0.06)); float prog = uShape < 0.5 ? l/uR : uShape < 1.5 ? l/uR : (vP.x/uR+0.5); float fill = smoothstep(uK+0.015,uK-0.015,prog); float stripe = uHostile > 0.5 ? smoothstep(0.35,0.5,abs(fract((vP.x+vP.y)*0.9 - uTime*0.35)-0.5)*1.4) : 0.0; float front = smoothstep(0.10,0.0,abs(prog-uK))*step(0.01,uK); a = in_*(0.13 + 0.24*fill + 0.13*stripe) + edge*0.95 + front*in_*0.5; c = mix(c, vec3(1.0,0.95,0.85), edge*0.35+front*0.3);
 } else if (uStyle < 1.5) { // rune circle
   float r = l/uR; float ring = smoothstep(0.03,0.0,abs(r-0.95))+smoothstep(0.02,0.0,abs(r-0.78))*0.7+smoothstep(0.02,0.0,abs(r-0.3))*0.7; float g = step(0.5,h21(vec2(floor((an+uTime*0.4)*5.1),floor(r*14.0))))*step(0.8,r)*step(r,0.92); float star = smoothstep(0.05,0.0,abs(cos((an-uTime*0.25)*2.5)*r-0.33))*step(r,0.78); a = (ring + g*0.7 + star*0.55 + 0.10)*in_;
 } else if (uStyle < 2.5) { // marsh
   float n = fbm(vP*0.8+uTime*0.12), m = fbm(vP*2.2-uTime*0.2); float ed = smoothstep(0.0,-0.9,d+ (n-0.5)*0.9); c = mix(vec3(0.03,0.10,0.05), uC, smoothstep(0.45,0.75,m)); c += uC*smoothstep(0.05,0.0,abs(m-0.55))*0.8; a = ed*0.78; float rim = smoothstep(0.14,0.0,abs(d+0.05)); c += uC*rim*1.3; a = max(a,rim*0.85);
 } else if (uStyle < 3.5) { // hush
   float n = fbm(vec2(an*2.0,l*0.9-uTime*0.5)); c = mix(vec3(0.05,0.03,0.13), uC, smoothstep(0.55,0.8,n)); float rim = smoothstep(0.14,0.0,abs(d+0.05)); a = in_*(0.62+0.2*n); c += uC*rim*1.2; a = max(a,rim*0.9);
 } else if (uStyle < 4.5) { // wind lane
   float s = vn(vec2(vP.x*1.2-uTime*7.0, vP.y*7.0)); a = in_*smoothstep(0.55,0.95,s)*0.85 + smoothstep(0.08,0.0,abs(d+0.04))*0.35;
 } else if (uStyle < 5.5) { // shock ring
   float r = l/uR, k = uK; float w = mix(0.22,0.03,k); a = smoothstep(w,0.0,abs(r-k))*(1.0-k*k)*1.2; a += smoothstep(k,0.0,r)*0.22*(1.0-k);
 } else if (uStyle < 6.5) { a = pow(max(0.0,1.0-l/uR),1.7)*(1.0-uK);
 } else if (uStyle < 7.5) { // cracks
   float seg = floor((an+3.1416)/6.2832*9.0); float jag = (vn(vec2(l*2.5,seg*7.0))-0.5)*0.5; float ln = abs(fract((an+3.1416)/6.2832*9.0)-0.5+jag*0.35)*l; a = smoothstep(0.13,0.0,ln)*smoothstep(uR,uR*0.5,l)*(1.0-uK) + smoothstep(uR,0.0,l)*0.35*(1.0-uK); c = mix(vec3(0.05,0.03,0.05),uC,smoothstep(0.08,0.0,ln)*(1.0-uK));
 } else if (uStyle < 8.5) { // selection ring
   a = smoothstep(0.07,0.0,abs(l-uR+0.08)); a *= 0.55+0.45*step(0.0,sin(an*4.0+uTime*2.2)*uHostile+1.0-uHostile); a += smoothstep(uR,uR*0.5,l)*0.0;
 } else if (uStyle < 9.5) { // slash arc
   float aa = an/uW; float sweep = mix(-1.3,1.3,min(1.0,uK*2.6)); if (uHostile > 0.5) { aa=-aa; } float tr = smoothstep(sweep-1.5,sweep,aa)*step(aa,sweep); float rr = l/uR; a = tr*smoothstep(0.35,0.85,rr)*smoothstep(1.0,0.93,rr)*step(abs(an),uW)*(1.0-uK)*1.5; c = mix(uC,vec3(1.0),smoothstep(0.86,0.96,rr)*0.8);
 } else if (uStyle < 10.5) { // range ring
   a = smoothstep(0.09,0.0,abs(l-uR+0.05))*0.75 + in_*0.05;
 } else { // blob shadow / contact
   a = pow(max(0.0,1.0-l/uR),1.2)*0.5; c = vec3(0.01,0.01,0.03); }
 a *= uA; if (a < 0.004) discard; gl_FragColor = vec4(c, min(a,1.0)); }`;
export type Shape = 'circle' | 'cone' | 'rect' | 'ring'; const SH: Record<Shape, number> = { circle: 0, cone: 1, rect: 2, ring: 3 };
export const STYLE = { tele: 0, rune: 1, marsh: 2, hush: 3, wind: 4, shock: 5, glow: 6, crack: 7, select: 8, slash: 9, range: 10, shadow: 11 } as const;
export class Decal {
  mesh: THREE.Mesh; u: Record<string, { value: unknown }>;
  constructor(geo: THREE.BufferGeometry) { this.u = { uTime: U.uTime, uShape: { value: 0 }, uStyle: { value: 0 }, uR: { value: 1 }, uW: { value: 0 }, uK: { value: 0 }, uA: { value: 1 }, uHostile: { value: 0 }, uC: { value: new THREE.Color() } }; this.mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: 'uniform float uR, uW, uShape; varying vec2 vP; void main(){ vec2 s = uShape > 1.5 && uShape < 2.5 ? vec2(uR, uW)*0.5 + 0.3 : vec2(uR + uW*step(2.5,uShape) + 0.3); vP = position.xy * 2.0 * s; gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 0.0, 1.0); }', fragmentShader: DFRAG, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: THREE.DoubleSide })); this.mesh.frustumCulled = false; this.mesh.visible = false; }
  set(style: number, shape: Shape, x: number, z: number, a: number, r: number, w: number, c: C, alpha = 1, k = 0, hostile = false, y = 0.06) { const u = this.u; u.uStyle.value = style; u.uShape.value = SH[shape]; u.uR.value = r; u.uW.value = w; u.uK.value = k; u.uA.value = alpha; u.uHostile.value = hostile ? 1 : 0; (u.uC.value as C).copy(c); this.mesh.position.set(x, y, z); this.mesh.rotation.set(-Math.PI / 2, 0, 0); this.mesh.rotation.z = -a; this.mesh.visible = true; this.mesh.renderOrder = style === STYLE.shadow ? 1 : style === STYLE.tele ? 6 : 4; }
}
// Plane is x/y; after rotating -90deg about X, local +y becomes world -z, so the shader's y is mirrored: harmless for symmetric shapes.
class DecalPool { private pool: Decal[] = []; private n = 0; readonly group = new THREE.Group(); private geo = new THREE.PlaneGeometry(1, 1); next(): Decal { let d = this.pool[this.n]; if (!d) { d = new Decal(this.geo); this.pool.push(d); this.group.add(d.mesh); } this.n++; return d; } begin() { this.n = 0; } end() { for (let i = this.n; i < this.pool.length; i++) this.pool[i].mesh.visible = false; } }

interface Timed { t: number; dur: number; f: (k: number, dt: number) => void; end?: () => void }
const TEAMC = [col('#46b4ff'), col('#ff5340'), col('#ffb84a')];
const beamMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Color() }, uA: { value: 1 }, uTime: U.uTime, uLen: { value: 1 }, uMode: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: `varying vec2 vUv; uniform vec3 uC; uniform float uA,uTime,uLen,uMode; void main(){ if (uMode > 0.5) { float a = pow(1.0-vUv.y,1.6)*uA*(0.7+0.3*sin(vUv.x*40.0+uTime*9.0)); gl_FragColor = vec4(uC,a); } else { float v = abs(vUv.y-0.5)*2.0; float a = pow(1.0-v,1.5); a *= 0.7+0.3*sin(vUv.x*uLen*3.0-uTime*26.0); vec3 c = mix(uC, vec3(1.0), pow(1.0-v,6.0)*0.7); gl_FragColor = vec4(c*1.6, a*uA); } }` });

export class Fx {
  readonly group = new THREE.Group(); private add: Particles; private nrm: Particles; readonly decals = new DecalPool(); private timed: Timed[] = []; private pg = new THREE.Group(); private projMesh = new Map<number, { o: THREE.Object3D; kind: string }>(); private projPool = new Map<string, THREE.Object3D[]>(); private zoneT = new Map<number, number>(); quality = 1; shake = 0; private rate = 1; private beams: THREE.Mesh[] = []; private freeBeams: THREE.Mesh[] = []; private cols: THREE.Mesh[] = []; onShake: (n: number) => void = () => {};
  constructor() { this.add = new Particles(2600, true); this.nrm = new Particles(900, false); this.group.add(this.decals.group, this.add.mesh, this.nrm.mesh, this.pg); }
  setQuality(q: number) { this.quality = q; this.rate = q === 0 ? 0.35 : q === 1 ? 0.8 : 1.2; }
  p(s: PSpec) { (s.add === false ? this.nrm : this.add).emit(s); }
  timedFx(dur: number, f: Timed['f'], end?: () => void) { this.timed.push({ t: 0, dur, f, end }); }
  private n(k: number) { return Math.max(1, Math.round(k * this.rate)); }
  burst(x: number, y: number, z: number, c: C, n: number, o: Partial<PSpec> & { sp?: number; up?: number } = {}) { const sp = o.sp ?? 5; for (let i = 0; i < this.n(n); i++) { const a = Math.random() * 6.283, v = sp * (0.35 + Math.random() * 0.75); this.p({ x, y, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: (o.up ?? 2.5) * (0.4 + Math.random()), size: 0.22, life: 0.35 + Math.random() * 0.35, type: 1, stretch: 2.4, rot: Math.random() * 6.28, g: 7, ...o, c } as PSpec); } }
  ring(x: number, z: number, r: number, c: C, dur = 0.45, style: number = STYLE.shock) { const cc = c.clone(); this.timedFx(dur, (k) => this.decals.next().set(style, 'circle', x, z, 0, r, 0, cc, 1, k, false, 0.07)); }
  slash(x: number, z: number, a: number, r: number, half: number, c: C, flip = false) { const cc = c.clone(); this.timedFx(0.3, (k) => this.decals.next().set(STYLE.slash, 'cone', x, z, a, r, half, cc, 1, k, flip, 0.75)); }
  beam(x: number, y: number, z: number, x2: number, y2: number, z2: number, w: number, c: C, dur: number, live?: () => [number, number, number, number, number, number] | null) {
    const m = this.freeBeams.pop() ?? new THREE.Mesh(new THREE.PlaneGeometry(1, 1), beamMat()); m.renderOrder = 21; m.frustumCulled = false; this.pg.add(m); m.visible = true; const u = (m.material as THREE.ShaderMaterial).uniforms; u.uC.value.copy(c); u.uMode.value = 0;
    const put = (a: [number, number, number, number, number, number]) => { const A = new THREE.Vector3(a[0], a[1], a[2]), B = new THREE.Vector3(a[3], a[4], a[5]), d = B.clone().sub(A), L = d.length() || 0.01, X = d.clone().divideScalar(L), V = U.uCam.value.clone().sub(A).normalize(), Y = V.clone().cross(X).normalize(), Z = X.clone().cross(Y); m.matrixAutoUpdate = false; m.matrix.makeBasis(X.multiplyScalar(L), Y.multiplyScalar(w), Z).setPosition(A.add(B).multiplyScalar(0.5)); m.matrixWorldNeedsUpdate = true; u.uLen.value = L; };
    put([x, y, z, x2, y2, z2]); this.timedFx(dur, (k) => { u.uA.value = Math.min(1, (1 - k) * 2.2); const l = live?.(); if (l) put(l); }, () => { m.visible = false; this.pg.remove(m); this.freeBeams.push(m); });
  }
  column(x: number, z: number, r: number, h: number, c: C, dur: number) { const m = this.cols.pop() ?? new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 20, 1, true), beamMat()); const u = (m.material as THREE.ShaderMaterial).uniforms; u.uMode.value = 1; u.uC.value.copy(c); m.renderOrder = 18; this.pg.add(m); m.position.set(x, h / 2, z); m.scale.set(r, h, r); this.timedFx(dur, (k) => { u.uA.value = Math.sin(Math.min(1, k * 1.4 + 0.15) * Math.PI) * 0.75; m.scale.set(r * (1 - k * 0.4), h, r * (1 - k * 0.4)); }, () => { this.pg.remove(m); this.cols.push(m); }); }
  smoke(x: number, z: number, n: number, c: C, r = 1, size = 1) { for (let i = 0; i < this.n(n); i++) { const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * r; this.p({ x: x + Math.cos(a) * d, y: 0.25, z: z + Math.sin(a) * d, vx: Math.cos(a) * 1.6, vz: Math.sin(a) * 1.6, vy: 0.9 + Math.random(), size: 0.7 * size, end: 1.7 * size, life: 0.6 + Math.random() * 0.5, type: 3, c, a: 0.55, add: false, drag: 2.5 }); } }
  motes(x: number, z: number, c: C, n: number, o: Partial<PSpec> = {}) { for (let i = 0; i < this.n(n); i++) { const a = Math.random() * 6.283, d = 0.3 + Math.random() * 0.7; this.p({ x: x + Math.cos(a) * d, y: 0.2 + Math.random() * 0.8, z: z + Math.sin(a) * d, vy: 1.5 + Math.random() * 1.6, size: 0.2, life: 0.7 + Math.random() * 0.5, c, delay: Math.random() * 0.3, ...o }); } }

  /** Presentation for server fx events. */
  event(e: Extract<GameEvent, { e: 'fx' }>, follow: (id?: number) => { x: number; z: number } | null) {
    const { x, z } = e, r = e.r ?? 1, a = e.a ?? 0, x2 = e.x2 ?? x, z2 = e.z2 ?? z; const dirOf = Math.atan2(z2 - z, x2 - x);
    switch (e.n) {
      case 'hammer': { const px = x + Math.cos(a) * 2.6, pz = z + Math.sin(a) * 2.6; this.ring(px, pz, 3, col('#ffd28a'), 0.4); const cc = col('#ffb65c'); this.timedFx(0.9, (k) => this.decals.next().set(STYLE.crack, 'circle', px, pz, a, 2.8, 0, cc, 1, k)); this.smoke(px, pz, 10, col('#b5a58c'), 1.8); this.burst(px, 0.3, pz, col('#ffd9a0', 1.5), 16, { type: 2, size: 0.3, sp: 5, up: 5, stretch: 1 }); this.onShake(0.22); break; }
      case 'citybreaker': this.ring(x, z, r * 1.3, col('#8fe9ff', 1.4), 0.6); this.ring(x, z, r, col('#ffd28a'), 0.4); { const cc = col('#ff9a4a', 1.4); this.timedFx(1.8, (k) => this.decals.next().set(STYLE.crack, 'circle', x, z, 0, r * 1.15, 0, cc, 1, k)); } this.smoke(x, z, 26, col('#b5a58c'), r, 1.5); this.burst(x, 0.4, z, col('#ffe0ac', 1.5), 40, { type: 2, size: 0.42, sp: 9, up: 9, stretch: 1, life: 0.9 }); this.column(x, z, 1.4, 6, col('#8fe9ff'), 0.5); this.onShake(0.7); break;
      case 'rampart': this.smoke(x, z, 16, col('#cdbf9f'), 2.4); this.onShake(0.12); break;
      case 'wallhit': this.burst(x, 0.9, z, col('#e8d9b5'), 6, { type: 2, size: 0.2, stretch: 1 }); break;
      case 'wallend': this.smoke(x, z, 12, col('#cdbf9f'), 2.2); break;
      case 'anchor': case 'anchormiss': this.beam(x, 1.2, z, x2, 0.6, z2, 0.35, col('#7fe6ff', 1.2), e.n === 'anchor' ? 0.4 : 0.25); if (e.n === 'anchor') this.burst(x2, 0.6, z2, col('#7fe6ff', 1.5), 12); break;
      case 'dash': { const c = col('#ffd9a0'); for (let i = 0; i < this.n(16); i++) { const k = Math.random(); this.p({ x: x + (x2 - x) * k + (Math.random() - 0.5), y: 0.4 + Math.random() * 1.2, z: z + (z2 - z) * k + (Math.random() - 0.5), vx: -(x2 - x) * 0.5, vz: -(z2 - z) * 0.5, size: 0.5, life: 0.35, c, type: 1, stretch: 3, rot: 0.785 - dirOf, a: 0.7, delay: k * 0.15 }); } break; }
      case 'ember': case 'boltHit': this.burst(x, 1, z, col('#ff9a3d', 1.8), e.n === 'ember' ? 8 : 16, { sp: 4 * Math.max(1, r) }); this.p({ x, y: 1, z, size: 1.6 * Math.max(0.8, r), end: 0.2, life: 0.18, c: col('#ffc27a', 1.4) }); break;
      case 'bounce': this.burst(x, 0.9, z, col('#ffd166', 1.8), 14); this.ring(x, z, 1.1, col('#ffd166'), 0.3); break;
      case 'fizzle': this.burst(x, 0.8, z, col('#c9d6e6'), 5, { size: 0.15 }); break;
      case 'attach': this.ring(x, z, 1, col('#ff8a3d'), 0.3); break;
      case 'parcelboom': this.ring(x, z, r * 1.2, col('#ff8a3d', 1.5), 0.45); this.burst(x, 0.8, z, col('#ffb142', 2), 34, { sp: 8, up: 5 }); this.smoke(x, z, 14, col('#5a4038'), 1.4, 1.2); this.p({ x, y: 1, z, size: 5, end: 1, life: 0.22, c: col('#ff9a3d', 1.6) }); this.onShake(0.3); break;
      case 'redline': { const L = 42, c = col('#ff5a36', 1.8); this.beam(x, 1.1, z, x + Math.cos(a) * L, 1.1, z + Math.sin(a) * L, 1.9, c, 0.55); this.beam(x, 1.1, z, x + Math.cos(a) * L, 1.1, z + Math.sin(a) * L, 0.6, col('#fff0c0', 2), 0.35); for (let i = 0; i < this.n(60); i++) { const d = Math.random() * L; this.p({ x: x + Math.cos(a) * d, y: 0.6 + Math.random(), z: z + Math.sin(a) * d, vx: (Math.random() - 0.5) * 3, vz: (Math.random() - 0.5) * 3, vy: 1 + Math.random() * 2, size: 0.3, life: 0.5 + Math.random() * 0.5, c: col('#ffb142', 1.6), delay: d / 60 }); } this.onShake(0.45); break; }
      case 'mothburst': for (let i = 0; i < this.n(14); i++) { const q = Math.random() * 6.28; this.p({ x, y: 0.9, z, vx: Math.cos(q) * 3, vz: Math.sin(q) * 3, vy: 2 + Math.random() * 2, size: 0.4, end: 0.3, life: 0.8, c: col('#ffe9a8', 1.3), type: 5, rot: Math.random() * 6 }); } this.ring(x, z, 1.6, col('#b9a2ff'), 0.35); break;
      case 'hush': this.ring(x, z, r, col('#9a7dff', 1.3), 0.5); break;
      case 'draft': this.motes(x, z, col('#ffe9a8', 1.4), 14, { type: 5, size: 0.42 }); this.ring(x, z, 1.6, col('#ffe9a8'), 0.4); break;
      case 'mark': case 'prismmark': { const c = col(e.n === 'mark' ? '#ffe9a8' : '#ff4f8b', 1.6); this.p({ x, y: 2.8, z, size: 2.6, end: 0.8, life: 0.4, c, type: 4 }); this.burst(x, 1.4, z, c, 10); break; }
      case 'cleave': this.slash(x, z, a, r, 1.05, col(e.id ? '#e6ff8a' : '#9be07a', 1.5), !!e.id); this.burst(x + Math.cos(a) * r * 0.6, 0.6, z + Math.sin(a) * r * 0.6, col('#b9e07a'), 8, { type: 7, size: 0.35, stretch: 1, sp: 4 }); break;
      case 'bogskin': this.burst(x, 0.6, z, col('#86b56a'), 14, { type: 0, size: 0.4, add: false, sp: 2.5 }); break;
      case 'bogburst': this.ring(x, z, r, col('#a6e06a', 1.3), 0.5); this.burst(x, 0.4, z, col('#6f9a4a'), 26, { type: 0, size: 0.55, add: false, sp: 7, up: 5 }); this.onShake(0.15); break;
      case 'burrow': case 'emerge': this.smoke(x, z, 12, col('#5d6a45'), 0.9); this.burst(x, 0.2, z, col('#7d8f52'), 12, { type: 7, size: 0.35, add: false, stretch: 1, up: 5 }); break;
      case 'fen': this.ring(x, z, r, col('#d6ff72', 1.2), 0.6); this.burst(x, 0.3, z, col('#8fbf5a'), 30, { type: 0, size: 0.6, add: false, sp: 9, up: 4 }); break;
      case 'wake': this.ring(x, z, 1.1, col('#d6ff72'), 0.55); break;
      case 'sigil': this.ring(x, z, r * 1.2, col('#ff6ad5', 1.3), 0.4); this.column(x, z, r * 0.8, 2.6, col('#ff6ad5'), 0.4); break;
      case 'inkhit': this.burst(x, 1, z, col('#6c93ff', 1.7), 9); this.p({ x, y: 1, z, vy: 1.5, size: 0.4, life: 0.5, type: 6, c: col('#f2ead6'), spin: 5 }); break;
      case 'echo': this.ring(x, z, 2.2, col('#ff6ad5', 1.6), 0.35); this.burst(x, 0.9, z, col('#ff6ad5', 1.6), 14); break;
      case 'notes': for (let i = 0; i < 6; i++) { const q = i * 1.05; this.p({ x, y: 1.2, z, vx: Math.cos(q) * 4, vz: Math.sin(q) * 4, vy: 2.5, size: 0.5, end: 0.4, life: 0.65, type: 6, c: col('#fff3da'), spin: 7, add: false }); } this.ring(x, z, 1.8, col('#ff6ad5', 1.4), 0.4); break;
      case 'redact': { const c = col('#ff6ad5', 1.4), dk = col('#1c1440'); this.timedFx(0.45, (k) => { this.decals.next().set(STYLE.tele, 'rect', x, z, a, 2.8, 5.6, k < 0.25 ? c : dk, 1 - k, 1, false, 0.08); }); for (let i = 0; i < this.n(18); i++) { const u = (Math.random() - 0.5) * 2.6, v = (Math.random() - 0.5) * 5.4; this.p({ x: x + Math.cos(a) * u - Math.sin(a) * v, y: 0.2, z: z + Math.sin(a) * u + Math.cos(a) * v, vy: 3 + Math.random() * 2, size: 0.55, life: 0.45, type: 1, stretch: 3, rot: 1.57, c }); } break; }
      case 'erase': this.burst(x, 0.8, z, col('#ff6ad5', 1.4), 8, { type: 6, stretch: 1 }); break;
      case 'draftring': { const last = e.id === 2, c = col(last ? '#ff6ad5' : '#6c93ff', 1.6); this.ring(x, z, r * 1.05, c, 0.5); this.column(x, z, r * 0.95, last ? 5 : 2.4, c, 0.4); for (let i = 0; i < this.n(12 + (e.id ?? 0) * 8); i++) { const q = Math.random() * 6.28; this.p({ x: x + Math.cos(q) * r, y: 0.3, z: z + Math.sin(q) * r, vy: 2 + Math.random() * 3, size: 0.42, end: 0.3, life: 0.8, type: 6, c: col('#f6ecd8'), spin: 4, add: false }); } this.onShake(last ? 0.45 : 0.15); break; }
      case 'shardstep': { const c = col('#8ffff2', 1.6); this.beam(x, 1, z, x2, 1, z2, 0.8, c, 0.22); for (let i = 0; i < this.n(14); i++) { const k = Math.random(); this.p({ x: x + (x2 - x) * k, y: 0.4 + Math.random() * 1.3, z: z + (z2 - z) * k, vx: (Math.random() - 0.5) * 3, vz: (Math.random() - 0.5) * 3, vy: 1, size: 0.3, life: 0.5, type: 2, c, spin: 8, rot: Math.random() * 6 }); } break; }
      case 'decoy': case 'swap': case 'decoyend': this.burst(x, 1, z, col('#8ffff2', 1.5), 18, { type: 2, size: 0.32, stretch: 1, spin: 6 } as Partial<PSpec>); this.ring(x, z, 1.3, col('#7fe8e0'), 0.3); break;
      case 'cutlight': this.slash(x, z, a, r, 0.72, col('#a8fff6', 1.7)); this.slash(x, z, a, r * 0.8, 0.6, col('#ff4f8b', 1.6), true); break;
      case 'refract': case 'spike': this.p({ x, y: 1.2, z, size: 2.4, end: 0.3, life: 0.2, type: 4, c: col('#ff4f8b', 1.6) }); this.burst(x, 1.2, z, col('#ffd1e2', 1.6), 12, { type: 2, stretch: 1 }); break;
      case 'prismhit': { const c = col('#ff4f8b', 1.8); this.beam(x2, 1.2, z2, x, 1.2, z, 1.1, c, 0.3); this.slash(x, z, dirOf, 2.6, 1.5, c); this.slash(x, z, dirOf + 1.6, 2.6, 1.5, col('#a8fff6', 1.8), true); this.burst(x, 1.1, z, col('#ffd1e2', 1.9), 28, { type: 2, sp: 8, stretch: 1, size: 0.35 }); this.onShake(0.35 * r); break; }
      case 'shield': { const f = follow(e.id) ?? e; this.p({ x: f.x, y: 1.3, z: f.z, size: 3.4, end: 2.6, life: 0.35, type: 4, c: col('#7fe6ff', 1.3) }); break; }
      case 'heal': this.motes(x, z, col('#ffd76b', 1.5), 16); break;
      case 'mana': this.motes(x, z, col('#6fb1ff', 1.5), 16); break;
      case 'speed': this.motes(x, z, col('#b8ffd9', 1.2), 10, { type: 1, stretch: 3, rot: 1.57 }); this.ring(x, z, 1.4, col('#b8ffd9'), 0.35); break;
      case 'cleanse': this.ring(x, z, 1.8, col('#ffffff', 1.2), 0.45); this.column(x, z, 0.9, 3, col('#dff6ff'), 0.45); break;
      case 'cull': this.column(x, z, 0.7, 6, col('#ffe07a', 1.5), 0.35); this.burst(x, 0.6, z, col('#ffe07a', 1.8), 18); break;
      case 'dampen': this.ring(x, z, 1.6, col('#b48cff'), 0.5); break;
      case 'fold': for (const [px, pz] of [[x, z], [x2, z2]]) { this.ring(px, pz, 1.5, col('#ffe07a', 1.4), 0.35); this.column(px, pz, 0.7, 3.2, col('#ffe07a'), 0.35); } this.beam(x, 1, z, x2, 1, z2, 0.3, col('#ffe07a'), 0.2); break;
      case 'ward': this.ring(x, z, 1.2, col('#ffe07a'), 0.4); this.motes(x, z, col('#ffe07a', 1.2), 6); break;
      case 'wardoff': this.burst(x, 1, z, col('#ff4f8b', 1.5), 10); break;
      case 'recallout': this.column(x, z, 1, 9, col('#8fd0ff', 1.3), 0.6); break;
      case 'respawn': this.column(x, z, 1.1, 8, col('#8fd0ff', 1.3), 0.7); this.ring(x, z, 2.2, col('#8fd0ff'), 0.5); break;
      case 'rankup': this.motes(x, z, col('#ffe07a', 1.3), 8); break;
      case 'interrupt': this.p({ x, y: 2.4, z, size: 1.6, end: 2.2, life: 0.3, type: 4, c: col('#ffffff') }); break;
      case 'gust': { for (let i = 0; i < this.n(30); i++) { const d = Math.random() * r, o = (Math.random() - 0.5) * 3; this.p({ x: x + Math.cos(a) * d - Math.sin(a) * o, y: 0.4 + Math.random() * 1.4, z: z + Math.sin(a) * d + Math.cos(a) * o, vx: Math.cos(a) * 12, vz: Math.sin(a) * 12, size: 0.8, life: 0.35, type: 1, stretch: 4, rot: 0.785 - a, c: col('#aef3ff', 1.3) }); } this.onShake(0.2); break; }
      case 'quake': case 'aetherfall': { const c = col(e.n === 'quake' ? '#ffb14a' : '#ff7be0', 1.5); this.ring(x, z, r * 1.2, c, 0.5); this.timedFx(1.1, (k) => this.decals.next().set(STYLE.crack, 'circle', x, z, 0, r, 0, c, 1, k)); this.smoke(x, z, 10, col('#8b7a70'), r * 0.7); if (e.n === 'aetherfall') this.column(x, z, r * 0.6, 9, c, 0.45); this.burst(x, 0.4, z, c, 18, { type: 2, stretch: 1, sp: 6, up: 6 }); this.onShake(0.3); break; }
      case 'spark': this.burst(x, 0.8, z, col('#ffe0a0', 1.5), 6); break;
      default: break;
    }
  }
  die(k: string, t: string, tm: number, x: number, z: number) { const c = TEAMC[tm] ?? TEAMC[2]; if (k === 'minion') { this.smoke(x, z, 4, col('#4a4350'), 0.3, 0.7); this.burst(x, 0.7, z, c.clone().multiplyScalar(1.2), 8, { type: 2, stretch: 1, size: 0.22 }); } else if (k === 'structure') { this.ring(x, z, 9, c.clone().multiplyScalar(1.4), 0.9); this.smoke(x, z, 40, col('#a39884'), 2.4, 2); this.burst(x, 2, z, col('#e8dcc0'), 46, { type: 2, size: 0.55, sp: 10, up: 11, stretch: 1, life: 1.2 }); this.column(x, z, 1.8, 14, c, 1); this.onShake(0.9); } else if (k === 'objective') { this.ring(x, z, 8, col('#ff7be0', 1.4), 1); this.column(x, z, 2.4, 16, col('#ff9ae8'), 1.2); this.burst(x, 1.8, z, col('#ffc0f2', 1.6), 50, { sp: 10, up: 9, life: 1.1 }); this.onShake(0.7); } else if (k === 'hero') { this.ring(x, z, 2.6, c.clone(), 0.6); this.burst(x, 1, z, c.clone().multiplyScalar(1.6), 22); this.column(x, z, 0.8, 7, c, 0.8); } else if (k === 'monster') { this.smoke(x, z, 9, col('#4c5a48'), 0.7); this.burst(x, 0.8, z, col('#d8c27a'), 12, { type: 2, stretch: 1 }); } else this.burst(x, 0.8, z, col('#ffe0a0', 1.3), 8); void t; }
  hit(by: string, x: number, z: number, heavy: boolean, k = 1) { const map: Record<string, string> = { brannoch: '#ffd9a0', suri: '#ff9a3d', oru: '#ffe9a8', kesh: '#c4f07a', ilyra: '#7ea0ff', vey: '#a8fff6', tower: '#ffffff', cleave: '#d6ff72', glass: '#a8fff6' }; const h = map[by]; if (h) { this.burst(x, 1, z, col(h, 1.7), Math.round((heavy ? 14 : 7) * k), { sp: heavy ? 6 : 4, size: heavy ? 0.3 : 0.2 }); this.p({ x, y: 1, z, size: heavy ? 1.9 : 1.1, end: 0.2, life: 0.12, c: col(h, 1.2) }); } else if (Math.random() < 0.5 * this.rate) this.burst(x, 0.7, z, col('#e9dcc0'), 2, { size: 0.14, sp: 2.5 }); }

  // --- projectiles ------------------------------------------------------------------------------------------
  private mkProj(kind: string): THREE.Object3D {
    const b = new GB(); const mat = new THREE.MeshBasicMaterial({ vertexColors: true });
    const P: Record<string, () => GB> = { atk_suri: () => b.cone(0.09, 0.75, 4, '#ffb142', { r: [0, 0, -Math.PI / 2] }), ricochet: () => b.cone(0.17, 1.3, 5, '#ffc35c', { r: [0, 0, -Math.PI / 2] }).oct(0.2, '#fff0c0', { p: [0.35, 0, 0] }), redline: () => b.cone(0.45, 2.6, 6, '#ff7a4a', { r: [0, 0, -Math.PI / 2] }).oct(0.5, '#fff0c0', { p: [0.7, 0, 0] }), atk_oru: () => b.oct(0.19, '#ffe9a8'), swarm: () => b.oct(0.26, '#fff2c4'), atk_ilyra: () => b.oct(0.17, '#ff9ae4', { s: [1.8, 0.8, 0.8] }), linebreak: () => b.taper(1.5, 0.1, 0.16, 1, '#c4d4ff').box(0.5, 0.12, 0.34, '#ff8adf', { p: [0.4, 0, 0] }), tower: () => b.oct(0.34, '#ffffff', { s: [1.5, 1, 1] }), sunray: () => b.oct(0.16, '#ffe07a', { s: [2.6, 0.7, 0.7] }), atk_siege: () => b.ico(0.24, 0, '#ffcf8a'), atk_bolt: () => b.oct(0.13, '#ffffff', { s: [1.7, 1, 1] }) };
    const o = new THREE.Mesh((P[kind] ?? (() => b.oct(0.18, '#ffd9a0', { s: [1.5, 1, 1] })))().build(), mat); mat.color.setScalar(1.8); return o;
  }
  private projs(v: Map<number, ViewProj>, dt: number) {
    for (const [id, p] of v) {
      let e = this.projMesh.get(id); if (!e) { const pool = this.projPool.get(p.s.k); const o = pool?.pop() ?? this.mkProj(p.s.k); e = { o, kind: p.s.k }; this.pg.add(o); this.projMesh.set(id, e); }
      const k = p.s.k, big = k === 'tower' ? 2 : 1.05; e.o.position.set(p.x, k === 'tower' ? 1.5 : 1.05, p.z); e.o.rotation.y = -p.s.a; const tc = TEAMC[p.s.tm]; if (k === 'tower' || k === 'atk_bolt') ((e.o as THREE.Mesh).material as THREE.MeshBasicMaterial).color.copy(tc).multiplyScalar(2); void big;
      const tr = (c: C, size: number, n: number, type = 0, life = 0.3, o: Partial<PSpec> = {}) => { if (Math.random() < n * dt * 60 * this.rate) this.p({ x: p.x, y: 1.05, z: p.z, size, end: 0.05, life, c, type, vx: (Math.random() - 0.5) * 0.8, vz: (Math.random() - 0.5) * 0.8, ...o }); };
      if (k === 'ricochet') tr(col('#ff8a3d', 1.4), 0.65, 1); else if (k === 'redline') { tr(col('#ff5a36', 1.6), 1.6, 1, 0, 0.35); tr(col('#ffc35c', 1.6), 0.8, 1); } else if (k === 'swarm') { tr(col('#ffe9a8', 1.3), 0.5, 1, 5, 0.6, { vx: (Math.random() - 0.5) * 3, vz: (Math.random() - 0.5) * 3, vy: (Math.random() - 0.3) * 2, end: 0.3 }); tr(col('#b9a2ff', 0.9), 1.1, 0.6); } else if (k === 'linebreak') { tr(col('#5f86ff', 1.4), 0.8, 1); tr(col('#ff6ad5', 1.4), 0.3, 0.5); } else if (k === 'tower') tr(tc.clone().multiplyScalar(1.4), 0.8, 1, 0, 0.25); else if (k === 'atk_suri') tr(col('#ff8a3d', 1.1), 0.35, 0.6, 0, 0.2); else if (k === 'atk_oru' || k === 'atk_ilyra') tr(col(k === 'atk_oru' ? '#ffe9a8' : '#ff6ad5', 1), 0.35, 0.6, 0, 0.22); else if (k === 'sunray') tr(col('#ffe07a', 1.2), 0.35, 0.6);
    }
    for (const [id, e] of this.projMesh) if (!v.has(id)) { this.pg.remove(e.o); const l = this.projPool.get(e.kind) ?? []; l.push(e.o); this.projPool.set(e.kind, l); this.projMesh.delete(id); }
  }

  // --- persistent zones and telegraphs --------------------------------------------------------------------------
  private zones(zs: ZoneSnap[], team: number, dt: number) {
    for (const z of zs) {
      const hostile = z.tm !== team, k = Math.max(0, Math.min(1, z.t / z.d)), fade = Math.min(1, z.t * 6) * Math.min(1, (z.d - z.t) * 4 + 0.05), D = () => this.decals.next(), every = (r: number) => Math.random() < r * dt * this.rate; const rnd = (): [number, number] => { const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * z.r; return [z.x + Math.cos(a) * d, z.z + Math.sin(a) * d]; };
      if (z.tele) {
        // Mandatory telegraph: identical on every quality level.
        const c = hostile ? (z.tm === 2 ? col('#ffae3b', 1.1) : col('#ff3b30', 1.15)) : col('#55c8ff', 0.95);
        if (z.k === 'parcel') { D().set(STYLE.tele, 'circle', z.x, z.z, 0, z.r, 0, c, 0.75, k, hostile); if (every(24)) this.p({ x: z.x, y: 2.3, z: z.z, vy: 1, size: 0.4, life: 0.3, c: col('#ff8a3d', 1.6) }); this.p({ x: z.x, y: 2.5, z: z.z, size: 0.5 + 0.3 * Math.abs(Math.sin(k * k * 60)), end: 0.4, life: 0.04, c: col('#ffb142', 1.5) }); continue; }
        if (z.k === 'prism') { D().set(STYLE.rune, 'circle', z.x, z.z, 0, 1.9 - k * 0.7, 0, col('#ff4f8b', 1.4), 1, k); D().set(STYLE.tele, 'ring', z.x, z.z, 0, 3.6 * (1 - k) + 0.4, 0.05, c, 1, 1, hostile); continue; }
        if (z.k === 'cleave2') { D().set(STYLE.tele, 'cone', z.x, z.z, z.a, z.r, z.w, c, 0.55, k, hostile); continue; }
        D().set(STYLE.tele, z.sh, z.x, z.z, z.a, z.r, z.w, c, 1, k, hostile); if (z.k.startsWith('draft')) D().set(STYLE.rune, 'circle', z.x, z.z, z.i, z.r, 0, col('#ff6ad5', 1.1), 0.55 * fade, k);
        if (z.k === 'tele_suri_R' && every(60)) { const u = (Math.random() - 0.5) * z.r; this.p({ x: z.x + Math.cos(z.a) * u, y: 0.4, z: z.z + Math.sin(z.a) * u, vy: 1.5, size: 0.3, life: 0.5, c: col('#ff5a36', 1.5) }); }
        continue;
      }
      switch (z.k) {
        case 'fen': D().set(STYLE.marsh, 'circle', z.x, z.z, 0, z.r, 0, hostile ? col('#e0a93c') : col('#a5e05a'), fade); if (every(16)) { const [x, y] = rnd(); this.p({ x, y: 0.1, z: y, vy: 0.9, size: 0.3, end: 0.5, life: 0.8, type: 4, c: col('#d6ff72') }); } break;
        case 'hush': D().set(STYLE.hush, 'circle', z.x, z.z, 0, z.r, 0, hostile ? col('#ff7ab8') : col('#9a86ff'), fade); if (every(26)) { const [x, y] = rnd(); this.p({ x, y: 0.3, z: y, vy: 1.4, size: 0.42, end: 0.35, life: 1, type: 5, c: col('#cbbcff', 1.1) }); } break;
        case 'slipstream': D().set(STYLE.wind, 'rect', z.x, z.z, z.a, z.r, z.w, col('#ffd9a0', 1.3), fade); break;
        case 'footnote': D().set(STYLE.rune, 'circle', z.x, z.z, 0, z.r, 0, col('#ff6ad5', 1.25), fade * 0.95); if (every(5)) { const [x, y] = rnd(); this.p({ x, y: 0.2, z: y, vy: 1.2, size: 0.3, life: 0.9, type: 6, c: col('#f2ead6'), spin: 3 }); } break;
        case 'anchor': D().set(STYLE.rune, 'circle', z.x, z.z, 0, 0.9, 0, col('#7fe6ff', 1.4), fade); break;
        case 'migration': { D().set(STYLE.wind, 'rect', z.x, z.z, z.a, 2.6, z.w, col('#ffe9a8', 1.3), 1); const n = 7 * this.rate * dt * 60; for (let i = 0; i < n; i++) { const v = (Math.random() - 0.5) * z.w; this.p({ x: z.x - Math.sin(z.a) * v, y: 0.3 + Math.random() * 1.8, z: z.z + Math.cos(z.a) * v, vx: Math.cos(z.a) * 6, vz: Math.sin(z.a) * 6, vy: Math.random(), size: 0.62, end: 0.4, life: 0.55, type: 5, c: Math.random() < 0.5 ? col('#ffe9a8', 1.3) : col('#c8b5ff', 1.3), rot: Math.random() * 0.8 - 0.4 }); } break; }
        default: break;
      }
    }
  }
  begin() { this.decals.begin(); }
  update(dt: number, projs: Map<number, ViewProj>, zones: ZoneSnap[], team: number) {
    this.projs(projs, dt); this.zones(zones, team, dt);
    for (let i = this.timed.length - 1; i >= 0; i--) { const f = this.timed[i]; f.t += dt; if (f.t >= f.dur) { f.end?.(); this.timed.splice(i, 1); } else f.f(f.t / f.dur, dt); }
  }
  end(dt: number) { this.decals.end(); this.add.update(dt); this.nrm.update(dt); }
  get stats() { return { particles: this.add.count + this.nrm.count }; }
  clear() { for (const f of this.timed) f.end?.(); this.timed = []; void this.beams; void this.zoneT; }
}
