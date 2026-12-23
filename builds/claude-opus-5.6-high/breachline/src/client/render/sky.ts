/** Sky dome, ocean, environment reflections and the distant island silhouettes. */
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
import { RawCubeTexture } from '@babylonjs/core/Materials/Textures/rawCubeTexture';
import { Constants } from '@babylonjs/core/Engines/constants';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { CubeMapToSphericalPolynomialTools } from '@babylonjs/core/Misc/HighDynamicRange/cubemapToSphericalPolynomial';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { Scene } from '@babylonjs/core/scene';
import { skyRadiance, SUN_DIR } from './lighting';

const NOISE = `float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<OCT;i++){s+=a*n2(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
vec3 skyc(vec3 d,vec3 sun){float y=d.y;vec3 zen=vec3(.13,.30,.62),mid=vec3(.34,.54,.80),hor=vec3(.80,.88,.92);vec3 c=y<.18?mix(hor,mid,pow(max(y,0.)/.18,.7)):mix(mid,zen,min(1.,(y-.18)/.62));float s=max(0.,dot(d,sun));c+=vec3(1.,.88,.7)*(pow(s,6.)*.35+pow(s,60.)*.8);return c*1.12;}`;
ShaderStore.ShadersStore['skyVertexShader'] = 'precision highp float;attribute vec3 position;uniform mat4 worldViewProjection;varying vec3 vD;void main(){vD=position;gl_Position=worldViewProjection*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}';
ShaderStore.ShadersStore['skyFragmentShader'] = `precision highp float;varying vec3 vD;uniform vec3 sun;uniform float time;${NOISE}
void main(){vec3 d=normalize(vD);vec3 c=skyc(d,sun);float s=max(0.,dot(d,sun));
if(d.y>.015){vec2 p=d.xz/(d.y+.12)*1.15+vec2(time*.004,time*.0015);float a=fbm(p*1.1),b=fbm(p*3.3+a*2.);float cov=smoothstep(.50,.80,a*.78+b*.32);float fade=smoothstep(.02,.22,d.y);
float lit=clamp((fbm(p*1.1+sun.xz*.16)-a)*2.6+.62,0.,1.);vec3 cl=mix(vec3(.50,.57,.67),vec3(1.62,1.56,1.46),lit)+vec3(1.,.85,.6)*pow(s,10.)*.9;c=mix(c,cl,cov*fade*.93);
float ci=smoothstep(.45,.95,fbm(p*vec2(.5,2.4)+9.))*.28*fade;c=mix(c,vec3(1.25),ci*(1.-cov));}
c+=vec3(1.,.9,.72)*(smoothstep(.99955,.9998,s)*40.+pow(s,900.)*3.);
if(d.y<.02)c=mix(c,vec3(.72,.80,.86),smoothstep(.02,-.01,d.y));gl_FragColor=vec4(c,1.);}`;
ShaderStore.ShadersStore['seaVertexShader'] = 'precision highp float;attribute vec3 position;uniform mat4 world,viewProjection;varying vec3 vP;void main(){vec4 p=world*vec4(position,1.);vP=p.xyz;gl_Position=viewProjection*p;}';
ShaderStore.ShadersStore['seaFragmentShader'] = `precision highp float;varying vec3 vP;uniform vec3 sun,eye;uniform float time;${NOISE}
float hgt(vec2 p,float k){float t=time;return n2(p*.09+vec2(t*.13,t*.07))*1.2+n2(p*.27-vec2(t*.21,-t*.12))*.5+(n2(p*.9+vec2(t*.5,t*.36))*.16+n2(p*2.7-vec2(t*.7,t*.2))*.055)*k;}
void main(){vec3 v=eye-vP;float d=length(v);v/=d;vec2 p=vP.xz;float k=clamp(1.4-d*.0055,.0,1.),e=.12+d*.003;float a=hgt(p,k),b=hgt(p+vec2(e,0),k),c=hgt(p+vec2(0,e),k);vec3 n=normalize(vec3((a-b)/e*.6,1.,(a-c)/e*.6));n=normalize(mix(vec3(0,1,0),n,clamp(1.15-d*.0012,.25,1.)));
float f=.02+.98*pow(1.-max(dot(n,v),0.),5.);vec3 r=reflect(-v,n);r.y=abs(r.y);vec3 deep=mix(vec3(.012,.05,.068),vec3(.03,.135,.145),smoothstep(.6,1.7,a));vec3 col=mix(deep,skyc(r,sun)*.92,f);
float sp=pow(max(dot(r,sun),0.),220.);col+=vec3(1.,.88,.68)*sp*9.;vec2 q=abs(p)-vec2(58.5,48.5);float sh=length(max(q,0.));float foam=smoothstep(.5,.75,n2(p*1.4+time*.3)*.6+n2(p*4.-time*.4)*.4)*smoothstep(7.,0.,sh+sin(time*.7+p.x*.2+p.y*.16)*1.6);foam+=smoothstep(.80,.92,n2(p*.35+vec2(time*.18,0.))*.65+n2(p*2.2)*.4)*.35*k;col=mix(col,vec3(.86,.93,.95),clamp(foam,0.,1.)*.8);
float fg=1.-exp(-pow(d*.0024,1.5));col=mix(col,vec3(.74,.82,.88),fg);gl_FragColor=vec4(col,1.);}`;

/** Small HDR cubemap from the analytic sky, box-filtered per mip, with matching irradiance. */
export function makeEnvironment(scene: Scene): RawCubeTexture {
  const n = 64, t: [number, number, number] = [0, 0, 0], faces: Float32Array[] = [];
  const dirs = [(u: number, v: number) => [1, -v, -u], (u: number, v: number) => [-1, -v, u], (u: number, v: number) => [u, 1, v], (u: number, v: number) => [u, -1, -v], (u: number, v: number) => [u, -v, 1], (u: number, v: number) => [-u, -v, -1]];
  for (const f of dirs) { const d = new Float32Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const [a, b, c] = f(((x + 0.5) / n) * 2 - 1, ((y + 0.5) / n) * 2 - 1) as [number, number, number], l = Math.hypot(a, b, c); skyRadiance(a / l, b / l, c / l, t); const cloud = b > 0 ? Math.max(0, Math.sin(a * 5 + c * 3) * Math.sin(c * 6 - a * 2)) * 0.35 * Math.min(1, (b / l) * 4) : 0, i = (y * n + x) * 4; for (let k = 0; k < 3; k++) d[i + k] = t[k]! * (1 - cloud) + cloud * 1.35; d[i + 3] = 1; } faces.push(d); }
  const tex = new RawCubeTexture(scene, faces, n, Constants.TEXTUREFORMAT_RGBA, Constants.TEXTURETYPE_FLOAT, true, false, Constants.TEXTURE_TRILINEAR_SAMPLINGMODE);
  tex.gammaSpace = false; tex.lodGenerationScale = 0.85;
  tex.sphericalPolynomial = CubeMapToSphericalPolynomialTools.ConvertCubeMapToSphericalPolynomial({ size: n, right: faces[0]!, left: faces[1]!, up: faces[2]!, down: faces[3]!, front: faces[4]!, back: faces[5]!, format: Constants.TEXTUREFORMAT_RGBA, type: Constants.TEXTURETYPE_FLOAT, gammaSpace: false });
  return tex;
}

export function makeSky(scene: Scene, detail: number) {
  const sun = new Vector3(...SUN_DIR), defines = [`#define OCT ${detail}`];
  const sm = new ShaderMaterial('sky', scene, { vertex: 'sky', fragment: 'sky' }, { attributes: ['position'], uniforms: ['worldViewProjection', 'sun', 'time'], defines }); sm.setVector3('sun', sun); sm.backFaceCulling = false; sm.disableDepthWrite = true;
  const dome = CreateSphere('sky', { diameter: 900, segments: 12 }, scene); dome.material = sm; dome.infiniteDistance = true; dome.isPickable = false; dome.applyFog = false; dome.alwaysSelectAsActiveMesh = true;
  const om = new ShaderMaterial('sea', scene, { vertex: 'sea', fragment: 'sea' }, { attributes: ['position'], uniforms: ['world', 'viewProjection', 'sun', 'time', 'eye'], defines: ['#define OCT 3'] }); om.setVector3('sun', sun); om.backFaceCulling = false;
  const sea = CreateGround('sea', { width: 1800, height: 1800, subdivisions: 1 }, scene); sea.position.y = -7.5; sea.material = om; sea.isPickable = false; sea.freezeWorldMatrix();
  let t = 0; return { dome, sea, update(dt: number) { t += dt; sm.setFloat('time', t); om.setFloat('time', t); const c = scene.activeCamera; if (c) om.setVector3('eye', c.globalPosition); } };
}
export const FOG_COLOR = new Color3(0.70, 0.79, 0.86);
