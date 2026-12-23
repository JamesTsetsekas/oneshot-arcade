import * as THREE from 'three';
import { FOW_PARS, shared } from './materials';

/** Ground decals: selection, telegraphs, ranges, order lines. One draw call, rebuilt per frame. */
export const MK = { ring: 0, dashed: 1, telegraph: 2, hush: 3, ping: 4, range: 5, square: 6, cone: 7, scorch: 8, blob: 9, arc: 10, shock: 11, line: 12, mend: 13, fill: 14 } as const;

export class Marks {
  readonly mesh: THREE.Mesh;
  private n = 0;
  private readonly cap = 1400;
  private readonly geo = new THREE.InstancedBufferGeometry();
  private readonly a: THREE.InstancedBufferAttribute[];

  constructor(order = 1, depthTest = false) {
    this.geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, -1, 0, 1, 1, 0, 1, 1, 0, -1], 3));
    this.geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = ['mA', 'mB', 'mC'].map((n) => {
      const t = new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 4), 4);
      t.setUsage(THREE.DynamicDrawUsage);
      this.geo.setAttribute(n, t);
      return t;
    });
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...shared },
      // Custom blending keeps this in the opaque pass, so it lands between terrain and units.
      transparent: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.SrcAlphaFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      depthWrite: false,
      depthTest,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        attribute vec4 mA; attribute vec4 mB; attribute vec4 mC; // pos+rot, sx,sz,kind,param, color
        varying vec2 vQ; varying vec4 vC; varying vec4 vB; varying vec3 vW;
        void main(){ vec2 q = position.xz; vQ = q; float c = cos(mA.w), s = sin(mA.w); vec2 p = q * mB.xy; p = vec2(c*p.x + s*p.y, -s*p.x + c*p.y);
          vW = vec3(mA.x + p.x, mA.y, mA.z + p.y); vC = mC; vB = mB; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fragmentShader: /* glsl */ `
        varying vec2 vQ; varying vec4 vC; varying vec4 vB; varying vec3 vW; uniform float uTime; uniform sampler2D uDetail; ${FOW_PARS}
        float ringA(float r, float w, float aa){ return smoothstep(1.0 - w - aa, 1.0 - w, r) * (1.0 - smoothstep(1.0 - aa, 1.0, r)); }
        void main(){
          float r = length(vQ), R = vB.x, aa = 0.07 / R + 0.004; int k = int(vB.z + 0.5); float p = vB.w; float a = 0.0; vec3 c = vC.rgb; float ang = atan(vQ.x, vQ.y);
          if (k == 0) { a = ringA(r, 0.09 / R + 0.02, aa) + (1.0 - smoothstep(0.55, 1.0, r)) * 0.13 * step(r, 1.0); }
          else if (k == 1) { a = ringA(r, 0.10 / R + 0.02, aa) * step(0.4, fract(ang * 1.2732 + uTime * 0.5)); }
          else if (k == 2) { // incoming strike: outline fixed, fill closes in as it lands
            a = ringA(r, 0.12 / R, aa) + step(r, 1.0) * (0.13 + 0.42 * smoothstep(p - 0.12, p, r) * step(r, p)); a += step(r, 1.0) * 0.18 * step(0.5, fract((vW.x + vW.z) * 0.8)) * p; }
          else if (k == 3) { vec2 h = vW.xz * 1.3; float g = min(abs(fract(h.x + h.y * 0.5) - 0.5), abs(fract(h.y) - 0.5)); a = ringA(r, 0.13 / R, aa) + step(r, 1.0) * (0.16 + 0.35 * (1.0 - smoothstep(0.02, 0.08, g))) * (0.75 + 0.25 * sin(uTime * 3.0)); if (p < 1.0) a *= step(0.5, fract(uTime * 5.0)) * 0.6 + 0.4 ; }
          else if (k == 4) { float q = 1.0 - p; float rr = r / max(0.05, q); a = (ringA(rr, 0.22, 0.05) + 0.9 * step(abs(abs(vQ.x) - abs(vQ.y)), 0.10) * step(0.35 * q, r) * step(r, 0.8 * q)) * (1.0 - p * p); }
          else if (k == 5) { a = ringA(r, 0.07 / R, aa) * (0.55 + 0.45 * step(0.3, fract(ang * R * 0.55 / 3.1416 * 2.0))) ; }
          else if (k == 6) { vec2 d = abs(vQ); float e = max(d.x, d.y); float w = 0.10 / R; a = smoothstep(1.0 - w * 2.0, 1.0 - w, e) * 0.95 + 0.20; vec2 g = abs(fract(vW.xz) - 0.5); a += 0.16 * step(0.46, max(g.x, g.y)); }
          else if (k == 7) { float inC = step(abs(ang), p); a = step(r, 1.0) * inC * (0.13 + 0.14 * r) + ringA(r, 0.10 / R, aa) * inC + step(r, 1.0) * (1.0 - smoothstep(0.0, 0.05, abs(abs(ang) - p) * r * R)) * 0.6; }
          else if (k == 8) { float n = texture2D(uDetail, vW.xz * 0.12).r; a = smoothstep(1.0, 0.3, r + (n - 0.5) * 0.9) * (1.0 - p) * 0.75; }
          else if (k == 9) { a = pow(max(0.0, 1.0 - r), 1.4) * 0.6; }
          else if (k == 10) { float w = 0.16; a = smoothstep(1.0 - w - aa, 1.0 - w, r) * (1.0 - smoothstep(1.0 - aa, 1.0, r)) * (step((ang + 3.14159) / 6.28318, p) * 0.85 + 0.15); }
          else if (k == 11) { float rr = r / max(0.03, p); a = smoothstep(0.72, 0.97, rr) * (1.0 - smoothstep(0.97, 1.02, rr)) * (1.0 - p) * 1.2; }
          else if (k == 12) { float l = vQ.y * vB.y; a = (1.0 - smoothstep(0.55, 1.0, abs(vQ.x))) * (p > 0.5 ? step(0.45, fract(l * 0.7 - uTime * 1.4)) : 1.0); }
          else if (k == 13) { float n = texture2D(uDetail, vW.xz * 0.22 + uTime * 0.02).g; a = ringA(r, 0.12 / R, aa) + step(r, 1.0) * (0.14 + 0.35 * (1.0 - smoothstep(0.0, 0.2, n)) * (0.6 + 0.4 * sin(uTime * 4.0 - r * 7.0))); }
          else { a = step(r, 1.0) * 0.2 + ringA(r, 0.12 / R, aa); }
          a = min(1.0, a) * vC.a; if (a < 0.01) discard;
          gl_FragColor = vec4(c * (k == 8 || k == 9 ? 1.0 : 1.25), a);
        }`,
    });
    this.mesh = new THREE.Mesh(this.geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
  }

  begin(): void { this.n = 0; }

  add(kind: number, x: number, y: number, z: number, sx: number, sz: number, rot: number, param: number, c: THREE.Color, alpha: number): void {
    if (this.n >= this.cap) return;
    const i = this.n++ * 4;
    (this.a[0].array as Float32Array).set([x, y, z, rot], i);
    (this.a[1].array as Float32Array).set([sx, sz, kind, param], i);
    (this.a[2].array as Float32Array).set([c.r, c.g, c.b, alpha], i);
  }

  end(): void {
    this.geo.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    for (const t of this.a) { t.clearUpdateRanges(); t.addUpdateRange(0, this.n * 4); t.needsUpdate = true; }
  }
}

/** Screen-space health, shield, energy and progress bars. Drawn after post so colours stay exact. */
export class Bars {
  readonly mesh: THREE.Mesh;
  private n = 0;
  private readonly cap = 700;
  private readonly geo = new THREE.InstancedBufferGeometry();
  private readonly a: THREE.InstancedBufferAttribute[];
  readonly res = new THREE.Vector2(1, 1);

  constructor() {
    this.geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3));
    this.geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = ['bA', 'bB', 'bC'].map((n) => {
      const t = new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 4), 4);
      t.setUsage(THREE.DynamicDrawUsage);
      this.geo.setAttribute(n, t);
      return t;
    });
    const mat = new THREE.ShaderMaterial({
      uniforms: { uRes: { value: this.res } },
      transparent: true, depthTest: false, depthWrite: false,
      vertexShader: /* glsl */ `
        attribute vec4 bA; attribute vec4 bB; attribute vec4 bC; uniform vec2 uRes; varying vec2 vQ; varying vec4 vB; varying vec4 vC;
        void main(){ vec4 p = projectionMatrix * viewMatrix * vec4(bA.xyz, 1.0); vec2 s = floor((p.xy / p.w * 0.5 + 0.5) * uRes) ; s += vec2(-floor(bB.x * 0.5), bA.w) + position.xy * bB.xy;
          vQ = position.xy * bB.xy; vB = bB; vC = bC; gl_Position = vec4(s / uRes * 2.0 - 1.0, 0.0, 1.0); }`,
      fragmentShader: /* glsl */ `
        varying vec2 vQ; varying vec4 vB; varying vec4 vC;
        void main(){ vec2 e = min(vQ, vB.xy - vQ); if (min(e.x, e.y) < 1.0) { gl_FragColor = vec4(0.01, 0.015, 0.02, 0.85); return; }
          float x = (vQ.x - 1.0) / (vB.x - 2.0); vec3 c = vC.rgb * (0.82 + 0.3 * step(vB.y * 0.5, vQ.y));
          float seg = vB.w > 0.0 ? step(1.0, mod(vQ.x - 1.0, vB.w)) : 1.0;
          gl_FragColor = x < vB.z ? vec4(c * mix(0.62, 1.0, seg), 1.0) : vec4(0.06, 0.07, 0.085, 0.82); }`,
    });
    this.mesh = new THREE.Mesh(this.geo, mat);
    this.mesh.frustumCulled = false;
  }

  begin(): void { this.n = 0; }
  /** width/height in device pixels; `up` offsets vertically; segment 0 disables ticks. */
  add(x: number, y: number, z: number, up: number, w: number, h: number, v: number, seg: number, r: number, g: number, b: number): void {
    if (this.n >= this.cap) return;
    const i = this.n++ * 4;
    (this.a[0].array as Float32Array).set([x, y, z, up], i);
    (this.a[1].array as Float32Array).set([w, h, v, seg], i);
    (this.a[2].array as Float32Array).set([r, g, b, 1], i);
  }
  end(): void {
    this.geo.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    for (const t of this.a) { t.clearUpdateRanges(); t.addUpdateRange(0, this.n * 4); t.needsUpdate = true; }
  }
}
