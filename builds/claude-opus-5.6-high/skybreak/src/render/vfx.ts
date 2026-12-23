import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Effect } from '@babylonjs/core/Materials/effect';
import { Vector4 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { TAU, type Vec3 } from '../shared/math';
import type { Layout } from '../shared/world/layout';
import type { Stage } from './engine';
import { NOISE } from './glsl';
import { rgb, type RGB } from './meshkit';
import { shared } from './style';

export const P_PUFF = 0, P_SPARK = 1, P_RING = 2, P_FLASH = 3, P_BEAM = 4, P_DISC = 5, P_CHEVRON = 6;
interface P { x: number; y: number; z: number; vx: number; vy: number; vz: number; s0: number; s1: number; life: number; max: number; r: number; g: number; b: number; a: number; type: number; sx: number; sy: number; sz: number; rot: number; grav: number; drag: number; add: boolean; floor: number }

/** One quad mesh whose instance matrix carries packed particle data: position/size, colour, stretch axis, misc. */
class Quads {
  buf: Float32Array; n = 0;
  constructor(readonly mesh: Mesh, readonly cap: number) { this.buf = new Float32Array(cap * 16); mesh.thinInstanceSetBuffer('matrix', this.buf, 16, false); mesh.thinInstanceCount = 0; mesh.alwaysSelectAsActiveMesh = true; mesh.doNotSyncBoundingInfo = true; mesh.isPickable = false; }
  push(x: number, y: number, z: number, size: number, r: number, g: number, b: number, a: number, sx: number, sy: number, sz: number, type: number, rot: number, aspect: number, t: number, seed: number): void {
    if (this.n >= this.cap) return; const k = this.n++ * 16, d = this.buf; d[k] = x; d[k + 1] = y; d[k + 2] = z; d[k + 3] = size; d[k + 4] = r; d[k + 5] = g; d[k + 6] = b; d[k + 7] = a; d[k + 8] = sx; d[k + 9] = sy; d[k + 10] = sz; d[k + 11] = type; d[k + 12] = rot; d[k + 13] = aspect; d[k + 14] = t; d[k + 15] = seed;
  }
  flush(): void { this.mesh.setEnabled(this.n > 0); this.mesh.thinInstanceCount = this.n; if (this.n) this.mesh.thinInstanceBufferUpdated('matrix'); }
}

export class Vfx {
  private list: P[] = []; private add: Quads; private alpha: Quads; private mats: ShaderMaterial[] = [];
  private tracers: { x: number; y: number; z: number; dx: number; dy: number; dz: number; left: number; c: RGB; w: number }[] = [];
  private emit = 0; private seed = 1; reduced = false;

  constructor(private readonly stage: Stage, private readonly layout: Layout) {
    Effect.ShadersStore['sbFxVertexShader'] = `precision highp float;attribute vec3 position;attribute vec4 world0;attribute vec4 world1;attribute vec4 world2;attribute vec4 world3;uniform mat4 view;uniform mat4 projection;uniform vec3 cam;varying vec2 vU;varying vec4 vC;varying vec4 vI;varying float vD;
void main(){vec2 q=position.xy;vU=q;vC=world1;vI=vec4(world2.w,world3.z,world3.w,world3.y);vec3 c=world0.xyz;float s=world0.w;vec3 p;
if(world2.w>4.5){ // ground aligned
 float cr=cos(world3.x),sr=sin(world3.x);p=c+vec3(q.x*cr+q.y*sr,0.,-q.x*sr+q.y*cr)*s;}
else if(dot(world2.xyz,world2.xyz)>1e-6){vec3 ax=world2.xyz;vec3 to=normalize(cam-c);vec3 sd=cross(normalize(ax),to);sd=normalize(sd+1e-5);p=c+ax*q.y*.5+sd*q.x*s;}
else{float cr=cos(world3.x),sr=sin(world3.x);vec2 r=vec2(q.x*cr-q.y*sr,q.x*sr+q.y*cr)*s;vec3 rt=vec3(view[0][0],view[1][0],view[2][0]),up=vec3(view[0][1],view[1][1],view[2][1]);p=c+rt*r.x+up*r.y*world3.y;}
vec4 v=view*vec4(p,1.);vD=v.z;gl_Position=projection*v;}`;
    Effect.ShadersStore['sbFxFragmentShader'] = `precision highp float;varying vec2 vU;varying vec4 vC;varying vec4 vI;varying float vD;uniform vec4 misc;${NOISE}
void main(){float t=vI.x;float r=length(vU);float a=0.;vec3 c=vC.rgb;
if(t<.5){float n=sb_f(vU*1.7+vI.z*37.);a=smoothstep(1.,.15,r+n*.55-.12);c*=.72+n*.6;}
else if(t<1.5){a=(1.-abs(vU.x))*smoothstep(1.,.2,abs(vU.y));a*=a;c+=vec3(.6)*smoothstep(.55,0.,abs(vU.x));}
else if(t<2.5){float w=.12+.1*vI.y;a=smoothstep(w,0.,abs(r-.82))*(1.-vI.y);}
else if(t<3.5){float an=atan(vU.y,vU.x);float k=.45+.55*abs(sin(an*2.5+vI.z*9.));a=smoothstep(k,0.,r);a+=smoothstep(.35,0.,r);}
else if(t<4.5){float v=vU.y*.5+.5;a=smoothstep(1.,0.,abs(vU.x))*pow(max(1.-v,0.),1.6);a*=a+.25;}
else if(t<5.5){a=smoothstep(.10,0.,abs(r-.78))+smoothstep(.8,.0,r)*.28;}
else{vec2 q=vU;float e=abs(q.x)*.9+q.y;a=smoothstep(.16,.05,abs(e-.25))*step(abs(q.x),.72)+smoothstep(.16,.05,abs(e+.25))*step(abs(q.x),.72);}
a*=vC.a;a*=mix(1.,smoothstep(.25,1.6,vD),misc.x);if(a<.004)discard;
#ifdef ADD
gl_FragColor=vec4(c*a,a);
#else
gl_FragColor=vec4(c,clamp(a,0.,1.));
#endif
}`;
    const mk = (add: boolean, cap: number): Quads => {
      const m = new Mesh(add ? 'fxAdd' : 'fxAlpha', stage.scene), vd = new VertexData(); vd.positions = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]; vd.indices = [0, 1, 2, 0, 2, 3]; vd.applyToMesh(m);
      const mat = new ShaderMaterial(m.name, stage.scene, 'sbFx', { attributes: ['position', 'world0', 'world1', 'world2', 'world3'], uniforms: ['view', 'projection', 'cam', 'misc'], needAlphaBlending: true, defines: add ? ['#define ADD'] : [] });
      mat.backFaceCulling = false; mat.alphaMode = add ? 1 : 2; mat.disableDepthWrite = true; mat.setVector4('misc', new Vector4(1, 0, 0, 0)); m.material = mat; m.alphaIndex = add ? 6 : 5; this.mats.push(mat); return new Quads(m, cap);
    };
    this.alpha = mk(false, 1600); this.add = mk(true, 3200);
  }

  private rnd(): number { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  private r(a: number, b: number): number { return a + (b - a) * this.rnd(); }
  spawn(o: Partial<P> & { x: number; y: number; z: number; life: number; s0: number }): void {
    if (this.list.length > this.stage.q.particles) return;
    this.list.push({ vx: 0, vy: 0, vz: 0, s1: o.s0, max: o.life, r: 1, g: 1, b: 1, a: 1, type: P_PUFF, sx: 0, sy: 0, sz: 0, rot: this.rnd() * TAU, grav: 0, drag: 0, add: true, floor: -1e9, ...o });
  }

  // ------------------------------------------------------------ recipes

  muzzle(p: Vec3, d: Vec3, big: number, c: RGB = [1, 0.8, 0.45]): void {
    this.spawn({ x: p.x + d.x * 0.1, y: p.y + d.y * 0.1, z: p.z + d.z * 0.1, life: 0.05, s0: 0.24 * big, s1: 0.4 * big, type: P_FLASH, r: c[0] * 4, g: c[1] * 4, b: c[2] * 4 });
    this.spawn({ x: p.x, y: p.y, z: p.z, life: 0.045, s0: 0.07 * big, type: P_SPARK, sx: d.x * 0.9 * big, sy: d.y * 0.9 * big, sz: d.z * 0.9 * big, r: c[0] * 5, g: c[1] * 4, b: c[2] * 3 });
    for (let i = 0; i < 2; i++) this.spawn({ x: p.x, y: p.y, z: p.z, vx: d.x * 2 + this.r(-0.4, 0.4), vy: d.y * 2 + 0.5, vz: d.z * 2 + this.r(-0.4, 0.4), life: 0.45, s0: 0.06 * big, s1: 0.3 * big, a: 0.22, r: 0.85, g: 0.85, b: 0.8, drag: 4, add: false });
  }
  tracer(a: Vec3, b: Vec3, c: RGB, w = 0.022): void { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz); if (l < 2.5) return; this.tracers.push({ x: a.x, y: a.y, z: a.z, dx: dx / l, dy: dy / l, dz: dz / l, left: l, c, w }); }
  impact(p: Vec3, flesh: boolean, shield = false): void {
    if (flesh) { const c: RGB = shield ? [0.35, 1.4, 2.2] : [2.4, 0.7, 0.35]; for (let i = 0; i < 7; i++) this.spawn({ ...p, vx: this.r(-3, 3), vy: this.r(0, 3.5), vz: this.r(-3, 3), life: 0.3, s0: 0.05, s1: 0.01, type: P_FLASH, r: c[0], g: c[1], b: c[2], grav: 9 }); this.spawn({ ...p, life: 0.16, s0: 0.12, s1: 0.4, type: P_RING, r: c[0], g: c[1], b: c[2], a: 0.8 }); return; }
    for (let i = 0; i < 4; i++) this.spawn({ ...p, vx: this.r(-2, 2), vy: this.r(0.5, 3), vz: this.r(-2, 2), life: 0.35, s0: 0.03, s1: 0.01, type: P_FLASH, r: 2, g: 1.4, b: 0.7, grav: 10 });
    this.spawn({ ...p, vy: 0.8, life: 0.7, s0: 0.1, s1: 0.5, a: 0.4, r: 0.72, g: 0.64, b: 0.5, add: false, drag: 2 });
  }
  boom(p: Vec3, r: number, kind: 'gale' | 'orb' | 'mist'): void {
    if (kind === 'mist') { for (let i = 0; i < 14; i++) this.spawn({ ...p, vx: this.r(-7, 7), vy: this.r(0, 4), vz: this.r(-7, 7), life: 0.8, s0: 0.5, s1: 2.6, a: 0.5, r: 0.82, g: 0.88, b: 0.9, drag: 3, add: false }); return; }
    const k = this.reduced ? 0.45 : 1; this.spawn({ ...p, life: 0.4, s0: r * 0.2, s1: r * 1.15, type: P_RING, r: 0.6 * k, g: 2 * k, b: 1.8 * k }); this.spawn({ ...p, life: 0.5, s0: r * 0.2, s1: r * 1.3, type: P_DISC, r: 0.4 * k, g: 1.3 * k, b: 1.2 * k, a: 0.7 }); this.spawn({ ...p, life: 0.12, s0: r * 0.35, s1: r * 0.6, type: P_FLASH, r: 1.5 * k, g: 2.4 * k, b: 2.2 * k });
    for (let i = 0; i < 26; i++) { const a = this.r(0, TAU), u = this.r(-0.1, 1), v = this.r(6, 15), q = Math.sqrt(1 - u * u * 0.8); const vx = Math.sin(a) * q * v, vz = Math.cos(a) * q * v; this.spawn({ ...p, vx, vy: u * v * 0.7, vz, life: this.r(0.25, 0.55), s0: 0.05, s1: 0.01, type: P_SPARK, sx: vx * 0.07, sy: u * v * 0.05, sz: vz * 0.07, r: 0.9, g: 2.2, b: 2, drag: 4 }); }
    for (let i = 0; i < 8; i++) this.spawn({ ...p, vx: this.r(-5, 5), vy: this.r(0, 3), vz: this.r(-5, 5), life: 0.9, s0: 0.4, s1: 1.7, a: 0.28, r: 0.8, g: 0.9, b: 0.88, drag: 3, add: false });
  }
  burst(p: Vec3, c: RGB, n = 18, v = 4, up = 3): void { for (let i = 0; i < n; i++) { const a = this.r(0, TAU), s = this.r(0.3, 1) * v; this.spawn({ ...p, vx: Math.sin(a) * s, vy: this.r(0.4, 1) * up, vz: Math.cos(a) * s, life: this.r(0.4, 0.9), s0: this.r(0.04, 0.09), s1: 0.01, type: P_FLASH, r: c[0] * 3, g: c[1] * 3, b: c[2] * 3, grav: 7 }); } }
  dust(x: number, y: number, z: number, n: number, s = 1): void { for (let i = 0; i < n; i++) this.spawn({ x: x + this.r(-0.2, 0.2), y: y + 0.08, z: z + this.r(-0.2, 0.2), vx: this.r(-1.4, 1.4) * s, vy: this.r(0.2, 0.9), vz: this.r(-1.4, 1.4) * s, life: 0.7, s0: 0.12 * s, s1: 0.55 * s, a: 0.34, r: 0.8, g: 0.73, b: 0.58, drag: 2.5, add: false }); }
  splash(x: number, z: number): void { for (let i = 0; i < 16; i++) this.spawn({ x, y: 0.05, z, vx: this.r(-2, 2), vy: this.r(2, 5), vz: this.r(-2, 2), life: 0.7, s0: 0.1, s1: 0.2, a: 0.7, r: 0.85, g: 0.96, b: 0.98, grav: 10, add: false }); this.spawn({ x, y: 0.06, z, life: 0.9, s0: 0.3, s1: 2.2, type: P_DISC, r: 0.8, g: 1, b: 1, a: 0.5 }); }

  /** Persistent markers drawn for this frame only. */
  beam(x: number, y: number, z: number, h: number, w: number, c: RGB, a = 1): void { this.add.push(x, y + h / 2, z, w, c[0], c[1], c[2], a, 0, h, 0, P_BEAM, 0, 1, 0, 0); }
  disc(x: number, y: number, z: number, r: number, c: RGB, a = 1, rot = 0): void { this.add.push(x, y, z, r, c[0], c[1], c[2], a, 0, 0, 0, P_DISC, rot, 1, 0, 0); }
  chevron(x: number, y: number, z: number, r: number, c: RGB, a: number, yaw: number): void { this.add.push(x, y, z, r, c[0], c[1], c[2], a, 0, 0, 0, P_CHEVRON, yaw, 1, 0, 0); }
  glow(x: number, y: number, z: number, r: number, c: RGB, a = 1): void { this.add.push(x, y, z, r, c[0], c[1], c[2], a, 0, 0, 0, P_FLASH, shared.time * 0.4, 1, 0, 0.3); }
  dot(x: number, y: number, z: number, r: number, c: RGB, a = 1): void { this.add.push(x, y, z, r, c[0], c[1], c[2], a, 0, 0, 0, P_FLASH, 0, 1, 0, 0); }
  line(a: Vec3, b: Vec3, w: number, c: RGB, al = 1): void { this.add.push((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, w, c[0], c[1], c[2], al, b.x - a.x, b.y - a.y, b.z - a.z, P_SPARK, 0, 1, 0, 0); }
  /** The mist boundary is identical on every quality preset. */
  mist(x: number, y: number, z: number, r: number, age: number, left: number): void {
    const k = Math.min(1, age / 0.5) * Math.min(1, left / 1.2);
    for (let i = 0; i < 46; i++) { const a = i * 2.39996, u = 1 - ((i + 0.5) / 46) * 1.25, q = Math.sqrt(Math.max(0, 1 - u * u)), rr = r * (0.36 + 0.42 * ((i * 0.618) % 1)) * (0.5 + 0.5 * k), t = shared.time * 0.12 + i; this.alpha.push(x + Math.sin(a + t * 0.12) * q * rr, y + 0.9 + Math.max(-0.4, u * rr * 0.75), z + Math.cos(a + t * 0.12) * q * rr, r * 0.52 * (0.6 + 0.4 * k), 0.70 + (i % 5) * 0.03, 0.78 + (i % 4) * 0.025, 0.82, 0.62 * k, 0, 0, 0, P_PUFF, t * 0.3, 1, 0, (i % 9) / 9); }
  }

  private ambient(dt: number, cam: Vec3, storm: { x: number; z: number; r: number; on: boolean } | null): void {
    this.emit += dt; if (this.emit < 0.05) return; const n = Math.min(3, Math.floor(this.emit / 0.05)); this.emit = 0;
    for (let q = 0; q < n; q++) {
      for (const v of this.layout.vents) if (Math.hypot(v.x - cam.x, v.z - cam.z) < 110) for (let i = 0; i < 2; i++) { const a = this.r(0, TAU), r = this.r(0.2, 1.3); this.spawn({ x: v.x + Math.sin(a) * r, y: v.y + 0.1, z: v.z + Math.cos(a) * r, vy: this.r(7, 13), life: this.r(0.7, 1.3), s0: 0.03, type: P_SPARK, sy: this.r(0.5, 1.2), r: 0.5, g: 1.5, b: 1.4, a: 0.5 }); }
      for (const e of this.layout.emitters) {
        const d = Math.hypot(e.x - cam.x, e.z - cam.z);
        if (e.kind === 'smoke' && d < 420 && this.rnd() < 0.22) this.spawn({ x: e.x, y: e.y, z: e.z, vx: 0.9, vy: this.r(1.5, 2.4), vz: 0.5, life: 7, s0: 0.8, s1: 5, a: 0.34, r: 0.62, g: 0.58, b: 0.56, add: false }); if (e.kind === 'embers' && d < 90 && this.rnd() < 0.7) this.spawn({ x: e.x + this.r(-1.6, 1.6), y: e.y, z: e.z + this.r(-6, 6), vx: this.r(-0.3, 0.5), vy: this.r(0.8, 2.2), vz: this.r(-0.3, 0.3), life: this.r(1, 2.4), s0: 0.035, s1: 0.01, type: P_FLASH, r: 4, g: 1.5, b: 0.4 });
      }
      if (storm?.on) { const dx = cam.x - storm.x, dz = cam.z - storm.z, d = Math.hypot(dx, dz) || 1; if (Math.abs(d - storm.r) < 70 || d > storm.r) for (let i = 0; i < 3; i++) { const out = d > storm.r; const a = Math.atan2(dx, dz) + this.r(-24, 24) / Math.max(12, storm.r), rr = out ? d + this.r(-14, 14) : storm.r + this.r(0, 5); if (rr < storm.r) continue; this.spawn({ x: storm.x + Math.sin(a) * rr, y: cam.y + this.r(-3, 7), z: storm.z + Math.cos(a) * rr, vx: (-dx / d) * this.r(1, 4), vy: this.r(-0.4, 0.7), vz: (-dz / d) * this.r(1, 4), life: this.r(1, 2.2), s0: this.r(0.03, 0.1), s1: 0.01, type: P_FLASH, r: 1.3, g: 0.8, b: 2.4, a: 0.9 }); } }
      if (cam.y < 90 && this.rnd() < 0.5) this.spawn({ x: cam.x + this.r(-14, 14), y: cam.y + this.r(-1, 4), z: cam.z + this.r(-14, 14), vx: this.r(0.2, 0.9), vy: this.r(-0.2, 0.15), vz: this.r(0, 0.5), life: 3.5, s0: 0.016, type: P_FLASH, r: 1.5, g: 1.35, b: 0.8, a: 0.6 });
    }
  }

  /** Call once at the start of a frame, before any immediate-mode markers. */
  begin(): void { this.add.n = 0; this.alpha.n = 0; }
  update(dt: number, storm: { x: number; z: number; r: number; on: boolean } | null): void {
    const cam = this.stage.camera.globalPosition; this.ambient(dt, cam, storm);
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i]!; p.life -= dt; if (p.life <= 0) { this.list[i] = this.list[this.list.length - 1]!; this.list.pop(); continue; }
      const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy = p.vy * k - p.grav * dt; p.vz *= k; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const t = 1 - p.life / p.max, s = p.s0 + (p.s1 - p.s0) * (1 - (1 - t) * (1 - t)), fade = p.type === P_FLASH || p.type === P_SPARK ? 1 - t * t : (1 - t) * Math.min(1, t * 12 + 0.3); (p.add ? this.add : this.alpha).push(p.x, p.y, p.z, s, p.r, p.g, p.b, p.a * fade, p.sx, p.sy, p.sz, p.type, p.rot + t * 0.4, 1, t, (i % 17) / 17);
    }
    for (let i = this.tracers.length - 1; i >= 0; i--) { const t = this.tracers[i]!, L = Math.min(9, t.left), step = 420 * dt; this.add.push(t.x + t.dx * L * 0.5, t.y + t.dy * L * 0.5, t.z + t.dz * L * 0.5, t.w, t.c[0], t.c[1], t.c[2], 0.95, t.dx * L, t.dy * L, t.dz * L, P_SPARK, 0, 1, 0, 0); t.x += t.dx * step; t.y += t.dy * step; t.z += t.dz * step; t.left -= step; if (t.left < 0.5) this.tracers.splice(i, 1); }
    for (const m of this.mats) m.setVector3('cam', cam); this.alpha.flush(); this.add.flush();
  }
}
export { rgb };
