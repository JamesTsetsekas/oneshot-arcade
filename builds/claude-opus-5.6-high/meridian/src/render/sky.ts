import { Effect } from '@babylonjs/core/Materials/effect';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { RawCubeTexture } from '@babylonjs/core/Materials/Textures/rawCubeTexture';
import '@babylonjs/core/Engines/Extensions/engine.rawTexture';
import { Constants } from '@babylonjs/core/Engines/constants';
import { Vector3, Vector4 } from '@babylonjs/core/Maths/math';
import type { Scene } from '@babylonjs/core/scene';
import { clamp01, hash2 } from '../core/math';
import type { Env } from './env';

void MeshBuilder;
Effect.ShadersStore['mrSkyVertexShader'] = `precision highp float;attribute vec3 position;uniform mat4 worldViewProjection;varying vec3 vD;void main(){vD=position;vec4 p=worldViewProjection*vec4(position,1.);gl_Position=p.xyww;gl_Position.z=p.w*.99999;}`;
Effect.ShadersStore['mrSkyFragmentShader'] = `precision highp float;varying vec3 vD;uniform vec4 zen,hor,gnd,sun,sunDir;uniform float time,night,rain;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+vec2(17.,9.);a*=.5;}return s;}
void main(){vec3 d=normalize(vD);float y=d.y;vec3 c=y>=0.?mix(hor.rgb,zen.rgb,pow(clamp(y,0.,1.),.42)):mix(hor.rgb*.8,gnd.rgb,clamp(-y*5.,0.,1.));
float sd=max(0.,dot(d,sunDir.xyz));float k=min(1.,sun.w*.3);c+=sun.rgb*k*(pow(sd,7.)*.35+pow(sd,48.)*.6*(1.-rain));
float day=1.-night;
if(y>.005){vec2 q=d.xz/(y+.09);vec2 w=vec2(time*.006,time*.0025);float f=fbm(q*.85+w);float cov=mix(.52,.2,rain);float cl=smoothstep(cov,cov+.34,f)*smoothstep(.0,.16,y);
 float lit=clamp((f-fbm(q*.85+w+sunDir.xz*.22))*2.6+.55,0.,1.);
 vec3 cc=mix(hor.rgb*.62+zen.rgb*.3,hor.rgb*.75+sun.rgb*k*1.05,lit*(1.-rain*.8));c=mix(c,cc,cl*mix(.85,.96,rain));
 float hi=smoothstep(.5,.8,fbm(q*vec2(.35,1.5)+w*2.+7.))*.35*(1.-rain)*smoothstep(.02,.3,y);c=mix(c,hor.rgb*.9+sun.rgb*k*.4,hi);
 if(night>.05){vec2 sp=d.xz/(1.+y)*190.;float s=h(floor(sp));float tw=.6+.4*sin(time*2.+s*60.);float st=step(.985,s)*smoothstep(.42,.05,length(fract(sp)-.5))*tw;c+=vec3(.8,.9,1.)*st*smoothstep(.55,1.,night)*(1.-cl)*(1.-rain)*smoothstep(.02,.25,y)*.9;}}
float disc=smoothstep(night>.5?.99955:.99968,night>.5?.9997:.99985,sd)*(1.-rain);c+=disc*(night>.5?vec3(1.6,1.7,1.8):sun.rgb*14.);
gl_FragColor=vec4(c,1.);}`;

const HALF = new Float32Array(1), HI = new Uint32Array(HALF.buffer);
function toHalf(v: number): number { HALF[0] = v; const x = HI[0]!, e = ((x >> 23) & 255) - 112; if (e <= 0) return 0; if (e >= 31) return 0x7bff; return (e << 10) | ((x >> 13) & 0x3ff); }

export class Sky {
  readonly mesh: Mesh; readonly mat: ShaderMaterial; cube: RawCubeTexture; private last = -9; private readonly N = 32; private faces: Uint16Array[]; private i = 0;
  constructor(private scene: Scene, private env: Env) {
    this.mat = new ShaderMaterial('sky', scene, 'mrSky', { attributes: ['position'], uniforms: ['worldViewProjection', 'zen', 'hor', 'gnd', 'sun', 'sunDir', 'time', 'night', 'rain'] }); this.mat.backFaceCulling = false; this.mat.disableDepthWrite = true;
    this.mesh = CreateSphere('sky', { diameter: 200, segments: 12 }, scene); this.mesh.material = this.mat; this.mesh.infiniteDistance = true; this.mesh.isPickable = false; this.mesh.alwaysSelectAsActiveMesh = true; this.mesh.applyFog = false;
    this.faces = Array.from({ length: 6 }, () => new Uint16Array(this.N * this.N * 4)); for (let f = 0; f < 6; f++) this.bake(f);
    this.cube = new RawCubeTexture(scene, this.faces, this.N, Constants.TEXTUREFORMAT_RGBA, Constants.TEXTURETYPE_HALF_FLOAT, true, false, Constants.TEXTURE_TRILINEAR_SAMPLINGMODE); this.cube.gammaSpace = false; this.cube.lodGenerationScale = 0.8;
    scene.environmentTexture = this.cube;
  }
  /** Analytic sky plus a cheap procedural skyline, so glass and wet asphalt reflect a city rather than a gradient. */
  private bake(f: number): void {
    const N = this.N, o = this.faces[f]!, e = this.env, k = e.amb;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const u = (2 * (i + 0.5)) / N - 1, v = (2 * (j + 0.5)) / N - 1, d = [[1, -v, -u], [-1, -v, u], [u, 1, v], [u, -1, -v], [u, -v, 1], [-u, -v, -1]][f]!, l = Math.hypot(d[0]!, d[1]!, d[2]!), x = d[0]! / l, y = d[1]! / l, z = d[2]! / l;
      let c = e.sky(x, y, z); const a = Math.floor((Math.atan2(x, z) + Math.PI) * 9), sk = 0.06 + hash2(a, 3) * 0.34;
      if (y < sk && y > -0.25) { const lit = hash2(a * 31 + Math.floor(y * 40), 7) > 0.62 ? e.night : 0, b = 0.32; c = [c[0] * b + e.gnd[0] * 0.5 + lit * 0.5, c[1] * b + e.gnd[1] * 0.5 + lit * 0.32, c[2] * b + e.gnd[2] * 0.5 + lit * 0.16]; }
      const q = (j * N + i) * 4; o[q] = toHalf(c[0] * k); o[q + 1] = toHalf(c[1] * k); o[q + 2] = toHalf(c[2] * k); o[q + 3] = 0x3c00;
    }
  }
  update(force = false): void {
    const e = this.env, m = this.mat, v = (c: readonly number[], w = 0): Vector4 => new Vector4(c[0], c[1], c[2], w);
    m.setVector4('zen', v(e.zen)); m.setVector4('hor', v(e.hor)); m.setVector4('gnd', v(e.gnd)); m.setVector4('sun', v(e.sun, e.sunI)); m.setVector4('sunDir', new Vector4(e.sunDir.x, e.sunDir.y, e.sunDir.z, 0)); m.setFloat('time', e.time); m.setFloat('night', e.night); m.setFloat('rain', e.rain);
    // One face per tick keeps the refresh invisible in the frame budget.
    if (force) { for (let f = 0; f < 6; f++) this.bake(f); this.cube.update(this.faces, Constants.TEXTUREFORMAT_RGBA, Constants.TEXTURETYPE_HALF_FLOAT, false); }
    else if (e.time - this.last > 0.4) { this.last = e.time; this.bake(this.i); this.i = (this.i + 1) % 6; if (this.i === 0) this.cube.update(this.faces, Constants.TEXTUREFORMAT_RGBA, Constants.TEXTURETYPE_HALF_FLOAT, false); }
    const p = e.polynomial(); if (p) this.cube.sphericalPolynomial = p;
  }
}
void Vector3; void clamp01;
