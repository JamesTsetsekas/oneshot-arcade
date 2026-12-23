import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { Effect } from "@babylonjs/core/Materials/effect";
import { RawCubeTexture } from "@babylonjs/core/Materials/Textures/rawCubeTexture";
import { Constants } from "@babylonjs/core/Engines/constants";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { CubeMapToSphericalPolynomialTools } from "@babylonjs/core/Misc/HighDynamicRange/cubemapToSphericalPolynomial";
import type { Scene } from "@babylonjs/core/scene";
import { DEST_DEFS } from "../world/content";
import { facadeTextures, fromCanvas, groundTextures, normalFrom, signAtlas, Surf } from "./textures";

export const SUN = new Vector3(-0.62, 0.52, -0.58).normalize(); // toward the sun: late afternoon over the sea
const mix = (a: number[], b: number[], t: number): number[] => a.map((v, k) => v + (b[k] - v) * t);
const sat = (x: number): number => Math.min(1, Math.max(0, x));
const HORIZON = [0.62, 0.83, 0.93], ZENITH = [0.075, 0.29, 0.66], WARM = [1.0, 0.74, 0.48], GROUND = [0.42, 0.36, 0.32];
export const FOG = new Color3(0.66, 0.82, 0.88);

/** Linear sky radiance, shared by the dome shader (GLSL twin below) and the lighting cube. */
function sky(x: number, y: number, z: number): number[] {
  const s = Math.max(0, x * SUN.x + y * SUN.y + z * SUN.z), up = Math.pow(sat(y), 0.55);
  let c = mix(HORIZON, ZENITH, up); c = mix(c, WARM, Math.pow(s, 5) * 0.55 * (1 - up * 0.6)); if (y < 0) c = mix(c, GROUND, sat(-y * 5));
  const g = Math.pow(s, 180) * 9 + Math.pow(s, 24) * 0.5; return [c[0] + g, c[1] + g * 0.82, c[2] + g * 0.55];
}
export function makeEnvironment(scene: Scene): RawCubeTexture {
  const N = 64, faces: Float32Array[] = [], D: ((u: number, v: number) => number[])[] = [(u, v) => [1, -v, -u], (u, v) => [-1, -v, u], (u, v) => [u, 1, v], (u, v) => [u, -1, -v], (u, v) => [u, -v, 1], (u, v) => [-u, -v, -1]];
  for (const d of D) { const f = new Float32Array(N * N * 4); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const [x, y, z] = d(((i + 0.5) / N) * 2 - 1, ((j + 0.5) / N) * 2 - 1), l = Math.hypot(x, y, z), c = sky(x / l, y / l, z / l), k = (j * N + i) * 4; f[k] = c[0]; f[k + 1] = c[1]; f[k + 2] = c[2]; f[k + 3] = 1; } faces.push(f); }
  const half = scene.getEngine().getCaps().textureFloatLinearFiltering, conv = half ? faces : faces.map((f) => Uint8Array.from(f, (v) => Math.min(255, v * 255)));
  const t = new RawCubeTexture(scene, conv as ArrayBufferView[], N, Constants.TEXTUREFORMAT_RGBA, half ? Constants.TEXTURETYPE_FLOAT : Constants.TEXTURETYPE_UNSIGNED_BYTE, true, false, Constants.TEXTURE_TRILINEAR_SAMPLINGMODE);
  t.gammaSpace = false; t.name = "sky-env"; t.lodGenerationScale = 0.8;
  t.sphericalPolynomial = CubeMapToSphericalPolynomialTools.ConvertCubeMapToSphericalPolynomial({ size: N, right: faces[0], left: faces[1], up: faces[2], down: faces[3], front: faces[4], back: faces[5], format: Constants.TEXTUREFORMAT_RGBA, type: Constants.TEXTURETYPE_FLOAT, gammaSpace: false });
  return t;
}

const NOISE = `float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,r=0.;for(int i=0;i<5;i++){r+=a*vn(p);p=p*2.03+17.1;a*=.5;}return r;}`;
const V = (v: number[]): string => `vec3(${v.map((q) => q.toFixed(4)).join(",")})`;
const SKYFN = `vec3 skyCol(vec3 d,vec3 sun){float s=max(0.,dot(d,sun)),up=pow(clamp(d.y,0.,1.),.55);vec3 c=mix(${V(HORIZON)},${V(ZENITH)},up);c=mix(c,${V(WARM)},pow(s,5.)*.55*(1.-up*.6));return c;}`;

export function skyMaterial(scene: Scene): ShaderMaterial {
  Effect.ShadersStore.fsSkyVertexShader = `precision highp float;attribute vec3 position;uniform mat4 viewProjection;uniform vec3 eye;varying vec3 d;void main(){d=position;vec4 p=viewProjection*vec4(position*1900.+eye,1.);gl_Position=p.xyww*vec4(1.,1.,.99999,1.);}`;
  Effect.ShadersStore.fsSkyFragmentShader = `precision highp float;varying vec3 d;uniform vec3 sun;uniform float time;${NOISE}${SKYFN}
  void main(){vec3 n=normalize(d);vec3 c=skyCol(n,sun);float s=max(0.,dot(n,sun));
  if(n.y>0.015){vec2 q=n.xz/(n.y+.16);float a=fbm(q*1.15+vec2(time*.004,2.));float m=smoothstep(.5,.68,a)*smoothstep(.015,.16,n.y);float b=fbm(q*1.15+vec2(time*.004,2.)+sun.xz*.16);float lit=clamp(.62+(a-b)*3.2,0.,1.);vec3 cl=mix(vec3(.56,.60,.78),vec3(1.12,1.0,.9),lit)+vec3(1.,.6,.3)*pow(s,8.)*.4;c=mix(c,cl,m*.92);}
  c+=vec3(1.,.82,.55)*(smoothstep(.9993,.9997,s)*14.+pow(s,350.)*2.+pow(s,28.)*.28);gl_FragColor=vec4(c,1.);}`;
  const m = new ShaderMaterial("sky", scene, { vertex: "fsSky", fragment: "fsSky" }, { attributes: ["position"], uniforms: ["viewProjection", "eye", "sun", "time"] });
  m.backFaceCulling = false; m.disableDepthWrite = true; m.setVector3("sun", SUN); m.setFloat("time", 0); return m;
}
export function waterMaterial(scene: Scene): ShaderMaterial {
  Effect.ShadersStore.fsSeaVertexShader = `precision highp float;attribute vec3 position;uniform mat4 viewProjection;uniform mat4 world;varying vec3 w;void main(){vec4 p=world*vec4(position,1.);w=p.xyz;gl_Position=viewProjection*p;}`;
  Effect.ShadersStore.fsSeaFragmentShader = `precision highp float;varying vec3 w;uniform vec3 eye;uniform vec3 sun;uniform vec3 fogC;uniform float time;${NOISE}${SKYFN}
  float H(vec2 p){return vn(p*.11+vec2(time*.16,time*.1))*1.6+vn(p*.33-vec2(time*.3,0.))*.55+vn(p*.9+vec2(0.,time*.55))*.22;}
  void main(){vec3 v=eye-w;float dist=length(v);v/=dist;float e=.35+dist*.004;float fade=clamp(1.-dist/900.,.12,1.);float a=H(w.xz),bx=H(w.xz+vec2(e,0.)),bz=H(w.xz+vec2(0.,e));vec3 n=normalize(vec3((a-bx)*.34*fade/e,1.,(a-bz)*.34*fade/e));
  float f=.03+.97*pow(1.-max(0.,dot(n,v)),5.);vec3 r=reflect(-v,n);r.y=abs(r.y);vec3 deep=vec3(.004,.085,.235),sh=vec3(.02,.36,.46);
  float coast=smoothstep(70.,0.,-(w.z+430.)-30.*sin(w.x*.012))*step(w.x,-120.)*step(-760.,w.x);vec3 c=mix(deep,sh,clamp(coast*.75+.22*a*.5,0.,1.));
  c=mix(c,skyCol(r,sun),clamp(f,0.,.85));c+=vec3(1.,.78,.5)*pow(max(0.,dot(r,sun)),220.)*7.*fade;
  float foam=smoothstep(1.62,1.95,a+.1*sin(time+w.x*.1));c=mix(c,vec3(.85,.95,.98),foam*.5*fade);
  float g=1.-exp(-pow(dist*.00105,1.6));c=mix(c,fogC,g);gl_FragColor=vec4(c,1.);}`;
  const m = new ShaderMaterial("sea", scene, { vertex: "fsSea", fragment: "fsSea" }, { attributes: ["position"], uniforms: ["world", "viewProjection", "eye", "sun", "fogC", "time"] });
  m.setVector3("sun", SUN); m.setColor3("fogC", FOG); m.setFloat("time", 0); m.backFaceCulling = false; return m;
}

export type MatName = string;
export function makeMaterials(scene: Scene): Map<MatName, PBRMaterial> {
  const M = new Map<MatName, PBRMaterial>();
  const pbr = (name: string, f: (m: PBRMaterial) => void): PBRMaterial => { const m = new PBRMaterial(name, scene); m.metallic = 0; m.roughness = 0.8; m.albedoColor = Color3.White(); f(m); M.set(name, m); return m; };
  const surf = (name: string, s: Surf, uvM: number): PBRMaterial => pbr(name, (m) => {
    const t = fromCanvas(scene, s.albedo); t.uScale = t.vScale = 1 / uvM; m.albedoTexture = t; m.roughness = s.rough;
    if (s.height) { const n = normalFrom(scene, s.height, s.strength ?? 1); n.uScale = n.vScale = 1 / uvM; m.bumpTexture = n; }
    if (s.orm) { const o = fromCanvas(scene, s.orm, 4); o.uScale = o.vScale = 1 / uvM; m.metallicTexture = o; m.useRoughnessFromMetallicTextureAlpha = false; m.useRoughnessFromMetallicTextureGreen = true; m.useMetallnessFromMetallicTextureBlue = true; m.metallic = 1; m.roughness = 1; }
    if (s.glow) { const g = fromCanvas(scene, s.glow, 4); g.uScale = g.vScale = 1 / uvM; m.emissiveTexture = g; m.emissiveColor = Color3.White(); m.emissiveIntensity = name === "f-neon" ? 1.5 : name === "f-shop" ? 0.7 : 0.55; }
  });
  for (const [n, s] of Object.entries(groundTextures())) surf(n, s, s.scale);
  for (const [n, s] of Object.entries(facadeTextures())) surf(`f-${n}`, s, 1);
  M.get("canalbed")!.metallic = 0.35; M.get("metal")!.metallic = 0.6;
  pbr("solid", (m) => { m.roughness = 0.62; }); pbr("kerb", (m) => { m.roughness = 0.75; });
  pbr("paint", (m) => { m.roughness = 0.6; m.zOffset = -2; m.zOffsetUnits = -4; });
  pbr("gloss", (m) => { m.roughness = 0.34; m.metallic = 0.12; m.clearCoat.isEnabled = true; m.clearCoat.intensity = 0.9; m.clearCoat.roughness = 0.08; });
  pbr("glass", (m) => { m.roughness = 0.06; m.metallic = 0.75; m.environmentIntensity = 1.25; });
  pbr("neon", (m) => { m.unlit = true; });
  const sg = pbr("sign", (m) => { const t = fromCanvas(scene, signAtlas(DEST_DEFS.map((d) => ({ name: d.name, color: d.color }))), 8, true); m.albedoTexture = t; m.emissiveTexture = t; m.emissiveColor = Color3.White(); m.emissiveIntensity = 0.55; m.roughness = 0.5; }); void sg;
  pbr("foliage", (m) => { m.roughness = 0.85; m.backFaceCulling = false; m.twoSidedLighting = true; });
  return M;
}
