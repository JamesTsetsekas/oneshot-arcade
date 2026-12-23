import * as THREE from 'three';
import { bindShared, FOW_PARS } from './materials';
import { detailOf, modelFor } from './models';

/** Low preset: draw the simple level in the main view as well. Shadows always use it. */
export const detail = { simple: false };

const RIG_GLSL = /* glsl */ `
attribute vec3 aCol; attribute vec4 aMat; attribute vec3 aRig; attribute vec3 aPiv;
attribute vec4 iA; attribute vec4 iB; attribute vec4 iC; attribute vec4 iD;
uniform float uTime;
varying vec3 vObj; varying vec4 vB; varying vec4 vC; varying vec4 vD;
void rx(inout vec3 p, inout vec3 n, vec3 o, float a){ float c=cos(a), s=sin(a); p-=o; p=vec3(p.x, c*p.y-s*p.z, s*p.y+c*p.z)+o; n=vec3(n.x, c*n.y-s*n.z, s*n.y+c*n.z); }
void ry(inout vec3 p, inout vec3 n, vec3 o, float a){ float c=cos(a), s=sin(a); p-=o; p=vec3(c*p.x+s*p.z, p.y, -s*p.x+c*p.z)+o; n=vec3(c*n.x+s*n.z, n.y, -s*n.x+c*n.z); }
void rz(inout vec3 p, inout vec3 n, vec3 o, float a){ float c=cos(a), s=sin(a); p-=o; p=vec3(c*p.x-s*p.y, s*p.x+c*p.y, p.z)+o; n=vec3(c*n.x-s*n.y, s*n.x+c*n.y, n.z); }
void rig(inout vec3 p, inout vec3 n){
  float t = uTime + iC.z * 17.0;
  int k = int(aRig.x + 0.5);
  float w = iB.x;                                     // 0..1 attack wind-up
  float strike = iA.w;                                // 1 at release, decays
  if (k == 1) {
    float s = sin(iA.x * 2.6 + aRig.y);
    rx(p, n, aPiv, s * aRig.z * iA.y);
    p.y += max(0.0, cos(iA.x * 2.6 + aRig.y)) * 0.16 * iA.y * (1.0 - clamp(p.y / max(aPiv.y, 0.1), 0.0, 1.0));
  } else if (k == 2) { p.z -= strike * 0.16 * aRig.y; ry(p, n, vec3(aPiv.x, 0.0, aPiv.z), iA.z); }
  else if (k == 3) { p.z -= strike * 0.2 * aRig.y - w * 0.05; }
  else if (k == 4) { rz(p, n, aPiv, sin(t * aRig.z) * aRig.y + aRig.y * 0.3); }
  else if (k == 5) { ry(p, n, aPiv, t * aRig.y); }
  else if (k == 6) { rx(p, n, aPiv, iA.x * aRig.y); }
  else if (k == 7) { float h = max(0.0, p.y); p.x += sin(t * 1.7 + aRig.z + p.y) * aRig.y * h * 0.5; p.z += cos(t * 1.3 + aRig.z * 2.0 + p.x) * aRig.y * h * 0.5; }
  else if (k == 8) { rx(p, n, aPiv, iB.y * aRig.y); }
  else if (k == 9) { p = aPiv + (p - aPiv) * (1.0 + sin(t * 2.4 + aRig.z * 3.0) * aRig.y); }
  else if (k == 10) { rx(p, n, aPiv, w * aRig.y + strike * aRig.z); }
  else if (k == 11) { rx(p, n, aPiv, iD.x * aRig.y); }
  // idle breathing keeps standing units alive without looking like movement
  p.y += sin(t * 2.0) * 0.012 * step(0.3, p.y) * (1.0 - iA.y);
  p += n * iC.y * 0.02;
}`;

const CLIP = /* glsl */ `
float hash3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float clipEdge(){
  float edge = 0.0;
  if (vB.w > 0.001) { float d = noise3(vObj * 4.0) - (vB.w * 1.25 - 0.2); if (d < 0.0) discard; edge = 1.0 - smoothstep(0.0, 0.12, d); }
  if (vB.z < 0.999 && vC.w < 0.5) {
    float line = vB.z * (vD.z + 0.3);
    if (vObj.y > line) {
      // the unbuilt part shows as a sparse survey hologram
      if (fract(vObj.y * 5.0 - uTime * 0.6) > 0.14 || vD.w > 0.5) discard;
      edge = 0.55;
    } else edge = max(edge, 1.0 - smoothstep(0.0, 0.14, line - vObj.y));
  }
  return edge;
}`;

function patch(s: { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string }, depth: boolean): void {
  bindShared(s);
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${RIG_GLSL}\n${depth ? '' : 'varying vec3 vCol; varying vec4 vMat; varying vec3 vW;'}`);
  if (depth) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 rn = vec3(0.0,1.0,0.0); vec3 transformed = position; rig(transformed, rn); vObj = position; vB = iB; vC = iC; vD = iD;');
  else {
    s.vertexShader = s.vertexShader
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normal; vec3 rp = position; rig(rp, objectNormal);')
      .replace('#include <begin_vertex>', 'vec3 transformed = rp; vObj = position; vB = iB; vC = iC; vD = iD; vCol = aCol; vMat = aMat;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;');
  }
  const pars = `varying vec3 vObj; varying vec4 vB; varying vec4 vC; varying vec4 vD; uniform float uTime;\n${CLIP}`;
  if (depth) {
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${pars}`).replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n clipEdge();');
    return;
  }
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', `#include <common>\n${pars}\nvarying vec3 vCol; varying vec4 vMat; varying vec3 vW; uniform vec3 uTeamA; uniform vec3 uTeamB; uniform vec3 uNeutral;\n${FOW_PARS}`)
    .replace('#include <color_fragment>', `
      float edgeK = clipEdge();
      vec3 teamC = vC.x < -0.5 ? uNeutral : vC.x < 0.5 ? uTeamA : uTeamB;
      diffuseColor.rgb = mix(vCol, teamC, vMat.w);
      float grime = noise3(vObj * 3.1) * 0.5 + noise3(vObj * 11.0) * 0.5;
      diffuseColor.rgb *= mix(1.0, 0.72 + grime * 0.5, 1.0 - min(1.0, vMat.z));
      diffuseColor.rgb *= 0.62 + 0.38 * smoothstep(0.0, 0.9, vObj.y);`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vMat.x + (grime - 0.5) * 0.25, 0.05, 1.0);')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.y;')
    .replace('#include <emissivemap_fragment>', `
      vec3 emi = mix(vCol, teamC, vMat.w) * vMat.z;
      if (vC.w > 1.5) emi *= 0.12;
      totalEmissiveRadiance += emi;
      totalEmissiveRadiance += vec3(1.0, 0.92, 0.8) * vC.y * 0.55;
      totalEmissiveRadiance += (vC.w > 0.5 && vC.w < 1.5 ? vec3(0.75, 0.35, 1.4) : vec3(1.6, 0.85, 0.3)) * edgeK * 1.6;
      float rim = pow(1.0 - max(0.0, dot(normalize(vNormal), normalize(vViewPosition))), 2.5);
      totalEmissiveRadiance += teamC * rim * (0.10 + vD.y * 0.8);`)
    .replace('#include <opaque_fragment>', `
      if (vD.w > 0.5) { float l = dot(outgoingLight, vec3(0.33)); outgoingLight = vec3(l) * vec3(0.55, 0.62, 0.72) + teamC * 0.02 + rim * 0.05; }
      else outgoingLight = applyFow(outgoingLight, vW.xz);
      #include <opaque_fragment>`);
}

export const entityMaterial = new THREE.MeshStandardMaterial({ envMapIntensity: 0.8 });
entityMaterial.onBeforeCompile = (s) => patch(s, false);
entityMaterial.customProgramCacheKey = () => 'entity';
const depthMaterial = new THREE.MeshDepthMaterial();
depthMaterial.onBeforeCompile = (s) => patch(s, true);
depthMaterial.customProgramCacheKey = () => 'entity-depth';

const MAT = new THREE.Matrix4();

/** All instances of one model. Buffers are refilled every frame from the interpolated views. */
export class Batch {
  mesh: THREE.InstancedMesh;
  count = 0;
  readonly height: number;
  private cap: number;
  private attrs: THREE.InstancedBufferAttribute[] = [];

  constructor(private readonly scene: THREE.Object3D, readonly type: number, cap = 16) {
    this.cap = cap;
    this.height = modelFor(type).boundingBox!.max.y;
    this.mesh = this.make(cap);
  }

  private make(cap: number): THREE.InstancedMesh {
    const src = modelFor(this.type);
    const g = new THREE.BufferGeometry();
    for (const n of Object.keys(src.attributes)) g.setAttribute(n, src.getAttribute(n));
    g.boundingSphere = src.boundingSphere;
    this.attrs = ['iA', 'iB', 'iC', 'iD'].map((n) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(n, a);
      return a;
    });
    const m = new THREE.InstancedMesh(g, entityMaterial, cap);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.customDepthMaterial = depthMaterial;
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    m.renderOrder = 2;
    const { full, simple } = detailOf(src);
    m.onBeforeShadow = () => g.setDrawRange(full, simple);
    m.onAfterShadow = () => (detail.simple ? g.setDrawRange(full, simple) : g.setDrawRange(0, full));
    m.onBeforeRender = () => m.onAfterShadow(null!, null!, null!, null!, null!, null!, null!);
    this.scene.add(m);
    return m;
  }

  begin(): void { this.count = 0; }

  add(m: THREE.Matrix4, a: readonly number[], b: readonly number[], c: readonly number[], d: readonly number[]): void {
    if (this.count >= this.cap) {
      const old = this.mesh;
      const oldAttrs = this.attrs;
      this.cap *= 2;
      this.mesh = this.make(this.cap);
      (this.mesh.instanceMatrix.array as Float32Array).set(old.instanceMatrix.array as Float32Array);
      this.attrs.forEach((t, i) => (t.array as Float32Array).set(oldAttrs[i].array as Float32Array));
      this.scene.remove(old);
      old.geometry.dispose();
      old.dispose();
    }
    const i = this.count++;
    m.toArray(this.mesh.instanceMatrix.array, i * 16);
    const v = [a, b, c, d];
    for (let k = 0; k < 4; k++) (this.attrs[k].array as Float32Array).set(v[k], i * 4);
  }

  end(): void {
    this.mesh.count = this.count;
    this.mesh.visible = this.count > 0;
    if (!this.count) return;
    this.mesh.instanceMatrix.clearUpdateRanges();
    this.mesh.instanceMatrix.addUpdateRange(0, this.count * 16);
    this.mesh.instanceMatrix.needsUpdate = true;
    for (const a of this.attrs) { a.clearUpdateRanges(); a.addUpdateRange(0, this.count * 4); a.needsUpdate = true; }
  }
}

export class BatchSet {
  private readonly map = new Map<number, Batch>();
  constructor(readonly group: THREE.Object3D) {}
  get(type: number): Batch {
    let b = this.map.get(type);
    if (!b) { b = new Batch(this.group, type); this.map.set(type, b); }
    return b;
  }
  begin(): void { for (const b of this.map.values()) b.begin(); }
  end(): void { for (const b of this.map.values()) b.end(); }
}
export { MAT };
