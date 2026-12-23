import * as THREE from 'three';
import { FOW_PARS, shared } from './materials';

export const PK = { soft: 0, streak: 1, smoke: 2, shard: 3, flash: 4, ember: 5 } as const;

export interface Spawn {
  x: number; y: number; z: number;
  vx?: number; vy?: number; vz?: number;
  life: number; size: number; end?: number;
  r: number; g: number; b: number; a?: number;
  kind?: number; gravity?: number; drag?: number; delay?: number;
}

/**
 * Ring buffer of GPU particles. The CPU writes a particle once; motion, fading and death are
 * evaluated in the vertex shader.
 */
export class Particles {
  readonly mesh: THREE.Mesh;
  private readonly cap: number;
  private head = 0;
  private dirtyFrom = 0;
  private dirtyCount = 0;
  private readonly a: THREE.InstancedBufferAttribute[];
  private readonly geo = new THREE.InstancedBufferGeometry();
  time = 0;
  live = 0;

  constructor(cap: number, additive: boolean) {
    this.cap = cap;
    this.geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    this.geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = ['pA', 'pB', 'pC', 'pD'].map((n) => {
      const t = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
      t.setUsage(THREE.DynamicDrawUsage);
      this.geo.setAttribute(n, t);
      return t;
    });
    (this.a[0].array as Float32Array).fill(-999);
    this.geo.instanceCount = cap;
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...shared, uNow: { value: 0 } },
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: /* glsl */ `
        attribute vec4 pA; attribute vec4 pB; attribute vec4 pC; attribute vec4 pD; // pos+birth, vel+life, size,end,gravity,kind+drag, color
        uniform float uNow; varying vec2 vQ; varying vec4 vCol; varying float vKind; varying float vT; varying float vSeed; varying vec3 vW;
        void main(){
          float age = uNow - pA.w; float t = age / pB.w;
          if (t < 0.0 || t >= 1.0) { gl_Position = vec4(2.0,2.0,2.0,1.0); return; }
          float kind = floor(pC.w); float drag = fract(pC.w) * 10.0;
          float s = drag > 0.01 ? (1.0 - exp(-drag * age)) / drag : age;
          vec3 p = pA.xyz + pB.xyz * s; p.y -= 0.5 * pC.z * age * age;
          vec3 v = pB.xyz * exp(-drag * age); v.y -= pC.z * age;
          float size = mix(pC.x, pC.y, sqrt(t));
          vec4 mv = viewMatrix * vec4(p, 1.0);
          vec2 q = position.xy; vQ = q;
          if (kind == 1.0 || kind == 5.0) {
            vec2 d = (viewMatrix * vec4(v, 0.0)).xy; float l = length(d); d = l > 0.001 ? d / l : vec2(0.0,1.0);
            float len = kind == 1.0 ? clamp(l * 0.05, 1.0, 9.0) : 1.0;
            mv.xy += d * q.y * size * len + vec2(-d.y, d.x) * q.x * size * 0.34;
          } else {
            float a = pA.x * 13.0 + pA.z * 7.0 + (kind == 2.0 ? t * 1.2 : kind == 3.0 ? age * 7.0 : 0.0); float c = cos(a), n = sin(a);
            mv.xy += mat2(c, n, -n, c) * q * size;
          }
          vCol = pD; vKind = kind; vT = t; vSeed = fract(pA.x * 3.7 + pA.z * 5.3); vW = p;
          gl_Position = projectionMatrix * mv;
          // Test depth as if the sprite stood closer by its own radius, so round puffs are not sliced by the ground.
          if (kind != 1.0 && kind != 5.0 && kind != 3.0) { vec4 near = projectionMatrix * vec4(mv.xy, mv.z + size * 0.95, 1.0); gl_Position.z = near.z / near.w * gl_Position.w; }
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vQ; varying vec4 vCol; varying float vKind; varying float vT; varying float vSeed; varying vec3 vW;
        uniform sampler2D uDetail; ${FOW_PARS}
        void main(){
          float r = length(vQ); float a = 0.0; vec3 c = vCol.rgb;
          if (vKind < 0.5) a = pow(max(0.0, 1.0 - r), 2.0) * (1.0 - vT);
          else if (vKind < 1.5) a = (1.0 - smoothstep(0.2, 1.0, abs(vQ.x))) * (1.0 - smoothstep(0.3, 1.0, abs(vQ.y))) * (1.0 - vT * vT);
          else if (vKind < 2.5) { float n = clamp((texture2D(uDetail, vQ * 0.09 + vSeed).r - 0.5) * 1.9 + 0.5, 0.0, 1.0); a = smoothstep(1.0, 0.2, r + (n - 0.5) * 1.1) * smoothstep(0.0, 0.12, vT) * (1.0 - vT) ; c *= 0.7 + n * 0.6; }
          else if (vKind < 3.5) { a = step(abs(vQ.x) * 1.5 + abs(vQ.y), 1.0) * (1.0 - vT * vT); c *= 0.7 + 0.5 * step(0.0, vQ.x); }
          else if (vKind < 4.5) { float star = max(0.0, 1.0 - abs(vQ.x * vQ.y) * 14.0) * max(0.0, 1.0 - r); a = (pow(max(0.0, 1.0 - r), 3.0) * 1.3 + star * 0.7) * (1.0 - vT); }
          else a = (1.0 - smoothstep(0.1, 1.0, r)) * (1.0 - vT);
          a *= vCol.a * mix(1.0, fowAt(vW.xz).x, 0.9);
          if (a < 0.004) discard;
          gl_FragColor = vec4(c, a);
        }`,
    });
    this.mesh = new THREE.Mesh(this.geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = additive ? 21 : 20;
  }

  spawn(s: Spawn): void {
    const i = this.head;
    this.head = (this.head + 1) % this.cap;
    const at = i * 4;
    const k = (s.kind ?? 0) + Math.min(0.99, (s.drag ?? 0) / 10);
    (this.a[0].array as Float32Array).set([s.x, s.y, s.z, this.time + (s.delay ?? 0)], at);
    (this.a[1].array as Float32Array).set([s.vx ?? 0, s.vy ?? 0, s.vz ?? 0, s.life], at);
    (this.a[2].array as Float32Array).set([s.size, s.end ?? s.size, s.gravity ?? 0, k], at);
    (this.a[3].array as Float32Array).set([s.r, s.g, s.b, s.a ?? 1], at);
    if (this.dirtyCount === 0) this.dirtyFrom = i;
    this.dirtyCount = Math.min(this.cap, this.dirtyCount + 1);
  }

  update(now: number): void {
    this.time = now;
    (this.mesh.material as THREE.ShaderMaterial).uniforms.uNow.value = now;
    if (!this.dirtyCount) return;
    const end = this.dirtyFrom + this.dirtyCount;
    for (const t of this.a) {
      t.clearUpdateRanges();
      t.addUpdateRange(this.dirtyFrom * 4, Math.min(this.dirtyCount, this.cap - this.dirtyFrom) * 4);
      if (end > this.cap) t.addUpdateRange(0, (end - this.cap) * 4);
      t.needsUpdate = true;
    }
    this.live = Math.min(this.cap, this.live * 0.98 + this.dirtyCount);
    this.dirtyCount = 0;
  }
}
