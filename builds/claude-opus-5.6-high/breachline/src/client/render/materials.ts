/** PBR material library plus the shader plugin that adds baked light, wet ground, large-scale grime and tinted emissives. */
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import type { Material } from '@babylonjs/core/Materials/material';
import { MaterialDefines } from '@babylonjs/core/Materials/materialDefines';
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Constants } from '@babylonjs/core/Engines/constants';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import type { Scene } from '@babylonjs/core/scene';
import { LIGHTMAP_RANGE } from './lighting';

export type BakeMode = 'lightmap' | 'vertex' | 'cube';
class BakeDefines extends MaterialDefines { BL_LM = false; BL_VERT = false; BL_CUBE = false; BL_WET = false; BL_FLASH = false }

/** Ambient cube: +x,-x,+y,-y,+z,-z as rgb triples. */
export type AmbientCube = Float32Array;
const NEUTRAL = new Float32Array(18).fill(0.6);

export class BakedLightPlugin extends MaterialPluginBase {
  cube: AmbientCube = NEUTRAL; lightmap: BaseTexture | null = null; /** hurt/hit tint, additive */ glow = new Color3(0, 0, 0); wet = false;
  constructor(m: PBRMaterial, readonly mode: BakeMode) { super(m, 'BakedLight', 210, new BakeDefines()); this._enable(true); }
  override getClassName() { return 'BakedLightPlugin'; }
  override prepareDefines(d: BakeDefines) { d.BL_LM = this.mode === 'lightmap'; d.BL_VERT = this.mode === 'vertex'; d.BL_CUBE = this.mode === 'cube'; d.BL_WET = this.wet; }
  override getAttributes(a: string[]) { if (this.mode === 'lightmap') a.push('lmuv'); if (this.mode === 'vertex') a.push('probe'); }
  override getSamplers(s: string[]) { if (this.mode === 'lightmap') s.push('blLightmap'); }
  override getUniforms() {
    return { ubo: [...(this.mode === 'cube' ? [0, 1, 2, 3, 4, 5].map((i) => ({ name: `blCube${i}`, size: 3, type: 'vec3' })) : []), { name: 'blGlow', size: 3, type: 'vec3' }],
      fragment: (this.mode === 'cube' ? 'uniform vec3 blCube0,blCube1,blCube2,blCube3,blCube4,blCube5;' : '') + 'uniform vec3 blGlow;' };
  }
  override bindForSubMesh(u: UniformBuffer) {
    if (this.mode === 'cube') for (let i = 0; i < 6; i++) u.updateFloat3(`blCube${i}`, this.cube[i * 3]!, this.cube[i * 3 + 1]!, this.cube[i * 3 + 2]!, '');
    u.updateFloat3('blGlow', this.glow.r, this.glow.g, this.glow.b, '');
    if (this.lightmap) u.setTexture('blLightmap', this.lightmap);
  }
  override isReadyForSubMesh() { return !this.lightmap || this.lightmap.isReadyOrNotBlocking(); }
  override getCustomCode(type: string): { [k: string]: string } | null {
    if (type === 'vertex') return {
      CUSTOM_VERTEX_DEFINITIONS: '#ifdef BL_LM\nattribute vec2 lmuv;varying vec2 vLm;\n#endif\n#ifdef BL_VERT\nattribute vec3 probe;varying vec3 vProbe;\n#endif\n',
      CUSTOM_VERTEX_MAIN_END: '#ifdef BL_LM\nvLm=lmuv;\n#endif\n#ifdef BL_VERT\nvProbe=probe;\n#endif\n',
    };
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: `
#ifdef BL_LM
varying vec2 vLm;uniform sampler2D blLightmap;
#endif
#ifdef BL_VERT
varying vec3 vProbe;
#endif
float blH(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float blN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(blH(i),blH(i+vec2(1,0)),f.x),mix(blH(i+vec2(0,1)),blH(i+vec2(1,1)),f.x),f.y);}
`,
      CUSTOM_FRAGMENT_BEFORE_LIGHTS: `
vec3 blGeoN=normalize(vNormalW);float blWet=0.;
#ifndef BL_CUBE
{
vec2 q=abs(blGeoN.y)>.6?vPositionW.xz:(abs(blGeoN.x)>.6?vPositionW.zy:vPositionW.xy);
float big=blN(q*.23)*.6+blN(q*.71+7.)*.4;surfaceAlbedo*=mix(.80,1.14,big);
#ifdef BL_WET
if(blGeoN.y>.7){float n=blN(vPositionW.xz*.19+3.7)*.62+blN(vPositionW.xz*.55)*.28+blN(vPositionW.xz*2.3)*.1;blWet=smoothstep(.56,.66,n);float damp_=smoothstep(.42,.62,n);surfaceAlbedo*=mix(1.,.62,damp_);normalW=normalize(mix(normalW,blGeoN,blWet*.96));}
#endif
}
#endif
`,
      '!reflectivityOut=reflectivityBlock\\(': '\n#ifdef REFLECTIVITY\nsurfaceMetallicOrReflectivityColorMap.g=mix(surfaceMetallicOrReflectivityColorMap.g,.04,blWet);\n#endif\nreflectivityOut=reflectivityBlock(',
      CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION: `
{
vec3 blL=vec3(.6);
#ifdef BL_LM
blL=texture2D(blLightmap,vLm).rgb;blL=pow(blL,vec3(2.2))*${LIGHTMAP_RANGE.toFixed(2)};
#endif
#ifdef BL_VERT
blL=vProbe;
#endif
#ifdef BL_CUBE
vec3 n2=normalW*normalW;blL=n2.x*(normalW.x>0.?blCube0:blCube1)+n2.y*(normalW.y>0.?blCube2:blCube3)+n2.z*(normalW.z>0.?blCube4:blCube5);
#endif
blL=pow(max(blL,vec3(0.)),vec3(.8))*1.08+.018;\nblL*=1.+.45*max(0.,-blGeoN.y);
#ifndef BL_CUBE
blL*=mix(1.,clamp(dot(normalW,blGeoN)*1.15-.1,0.,1.2),.8);
#endif
#ifdef REFLECTION
finalIrradiance=blL*surfaceAlbedo*aoOut.ambientOcclusionColor;
float blS=clamp(dot(blL,vec3(.33))*1.35,0.,1.1);finalRadianceScaled*=blS;
#endif
#if defined(VERTEXCOLOR)
finalEmissive*=vColor.rgb;
#endif
finalEmissive+=blGlow*(.35+.65*pow(1.-clamp(dot(normalW,viewDirectionW),0.,1.),2.));
}
`,
    };
  }
}

export interface MatSet { lit: PBRMaterial; prop: PBRMaterial }
export class Materials {
  readonly tiles = new Map<string, MatSet>(); kitProp!: PBRMaterial; readonly plugins = new Map<Material, BakedLightPlugin>(); private readonly tex = new Map<string, Texture>(); aniso = 8;
  constructor(private readonly scene: Scene, private readonly base: string, readonly env: BaseTexture) {}

  texture(name: string, srgb: boolean, mip = true): Texture {
    const k = name + srgb; let t = this.tex.get(k); if (t) return t;
    t = new Texture(this.base + name, this.scene, { noMipmap: !mip, invertY: false, samplingMode: mip ? Texture.TRILINEAR_SAMPLINGMODE : Texture.BILINEAR_SAMPLINGMODE, useSRGBBuffer: srgb }); t.anisotropicFilteringLevel = this.aniso; t.gammaSpace = srgb;
    this.tex.set(k, t); return t;
  }
  pending() { return [...this.tex.values()].filter((t) => !t.isReady()).length; }
  setAniso(n: number) { this.aniso = n; for (const t of this.tex.values()) t.anisotropicFilteringLevel = n; }

  make(name: string, tex: string, mode: BakeMode, lightmap?: BaseTexture): PBRMaterial {
    const m = new PBRMaterial(name, this.scene);
    m.albedoTexture = this.texture(`tex/${tex}_a.webp`, true); m.bumpTexture = this.texture(`tex/${tex}_n.webp`, false); m.metallicTexture = this.texture(`tex/${tex}_r.webp`, false);
    m.useRoughnessFromMetallicTextureGreen = true; m.useRoughnessFromMetallicTextureAlpha = false; m.useMetallnessFromMetallicTextureBlue = true; m.useAmbientOcclusionFromMetallicTextureRed = true; m.metallic = 1; m.roughness = 1;
    m.reflectionTexture = this.env; m.environmentIntensity = 1; m.useRadianceOcclusion = false; m.useHorizonOcclusion = true; m.enableSpecularAntiAliasing = true; m.maxSimultaneousLights = 3; m.sideOrientation = Constants.MATERIAL_ClockWiseSideOrientation; m.backFaceCulling = true; m.invertNormalMapX = false; m.invertNormalMapY = false;
    const p = new BakedLightPlugin(m, mode); if (lightmap) p.lightmap = lightmap; this.plugins.set(m, p); return m;
  }
  /** Shared kit atlas with emissive swatches. */
  kit(name: string, mode: BakeMode) { const m = this.make(name, 'kit', mode); m.emissiveTexture = this.texture('tex/kit_e.webp', true); m.emissiveColor = new Color3(2.6, 2.6, 2.6); if (mode === 'cube') { const n = new Texture(this.base + 'tex/kit_n.webp', this.scene, { invertY: false, useSRGBBuffer: false }); n.gammaSpace = false; n.level = name === 'vm' ? 0.09 : 0.4; n.anisotropicFilteringLevel = 4; m.bumpTexture = n; } return m; }
  plugin(m: Material) { return this.plugins.get(m)!; }
}
