import * as T from 'three';
import type {Faction, Role} from './data.ts';

const geo={
  box:new T.BoxGeometry(1,1,1),
  drum:new T.CylinderGeometry(.5,.5,1,8),
  taper:new T.CylinderGeometry(.36,.5,1,6),
  cone:new T.ConeGeometry(.5,1,5),
  gem:new T.OctahedronGeometry(.7),
  orb:new T.IcosahedronGeometry(.62,0),
  dome:new T.SphereGeometry(.55,10,8),
  torus:new T.TorusGeometry(.46,.045,5,20),
  plate:new T.CylinderGeometry(.5,.53,.12,6),
};
export type Shape=keyof typeof geo;
export type Part={shape:Shape;color:number;tx:number;ty:number;tz:number;sx:number;sy:number;sz:number;rx:number;ry:number;rz:number;glow:boolean};
export const part=(shape:Shape,color:number,tx:number,ty:number,tz:number,sx:number,sy:number,sz:number,ry=0,glow=false,rx=0,rz=0):Part=>({shape,color,tx,ty,tz,sx,sy,sz,rx,ry,rz,glow});
const iron=0x263333,light=0xa19070, ivory=0xd8c6a1,black=0x131e20, panel=0x526362, amber=0xffc47c;
const rind=0x382844,lilac=0x9871a3,purple=0xbe84e8, pink=0xf2afff,cream=0xbca7bb;
type ModelMap=Record<Role,Part[]>;
const metalPad=(scale:number)=>[
  part('plate',black,0,.06,0,scale,.6,scale,Math.PI/6),
  part('plate',panel,0,.13,0,scale*.91,.6,scale*.91,Math.PI/6),
  ...[0,1,2,3,4,5].map(i=>{const a=i*Math.PI/3;return part('box',amber,Math.sin(a)*scale*.405,.207,Math.cos(a)*scale*.405,.58,.035,.065,a,true)})
];
const rootPad=(scale:number)=>[
  part('plate',0x251f2b,0,.075,0,scale,1.2,scale,Math.PI/6),
  part('plate',rind,0,.154,0,scale*.9,.8,scale*.9,Math.PI/6),
  ...[0,1,2,3,4,5].map(i=>{const a=i*Math.PI/3;return part('orb',lilac,Math.sin(a)*scale*.34,.22,Math.cos(a)*scale*.34,.55,.4,1.65,a)})
];
const feet=(width:number,len:number)=>[-1,1].flatMap(s=>[
  part('box',black,s*width,.15,0,.32,.29,len),part('box',light,s*width,.33,-.06,.37,.19,len*.91),
  part('box',panel,s*width,.4,.24,.39,.13,.32)
]);
const limbs=(w:number,len:number)=>[-1,1].flatMap(s=>[
  part('orb',rind,s*w,.21,-.15,.35,.31,len,s*.47,false,0,-s*.27),
  part('gem',lilac,s*w,.27,.22,.29,.29,len*.73,-s*.27),
]);
const helix:ModelMap={
  core:[...metalPad(7.8),
    part('drum',black,0,.38,0,5.7,.51,5.7,.39),
    part('drum',panel,0,.71,0,4.95,.4,4.95,.39),
    part('taper',iron,0,1.3,0,4.7,1.06,4.7,.39),
    part('drum',ivory,0,1.69,0,3.7,.24,3.7,.39),
    part('drum',black,0,1.86,0,3.03,.22,3.03,.39),
    part('drum',amber,0,2.0,0,1.92,.21,1.92,.39,true),
    part('drum',iron,0,2.17,0,1.62,.28,1.62,.39),
    part('drum',amber,0,2.34,0,1.43,.075,1.43,.39,true),
    part('taper',panel,0,2.56,0,1.02,.38,1.02,.39),
    part('gem',amber,0,3.02,0,.35,.59,.35,.33,true),
    ...[0,1,2,3].flatMap(i=>{const a=i*Math.PI/2,s=Math.sin(a),c=Math.cos(a);return [
      part('box',iron,s*2.73,.75,c*2.73,1.13,1.18,1.08,a),
      part('box',ivory,s*2.67,1.39,c*2.67,1.16,.19,1.17,a),
      part('box',amber,s*3.22,.96,c*3.22,.62,.18,.05,a,true),
      part('box',light,s*1.3,2.12,c*1.3,.31,.52,.45,a),
      part('box',black,s*1.3,2.55,c*1.3,.13,.52,.13,a),
      part('box',amber,s*1.3,2.84,c*1.3,.13,.08,.13,a,true)
    ]})
  ],
  yard:[...metalPad(5.9),part('box',black,0,.38,0,3.65,.4,3.7),part('box',panel,0,.98,-.45,3.8,1.25,2.75),
    part('box',ivory,0,1.6,-.45,3.95,.24,2.95),part('box',iron,0,1.78,-.6,2.72,.19,2.1),
    part('box',amber,0,1.5,1,.99,.125,.07,0,true),
    part('box',black,0,.77,1.01,1.5,.93,.07),
    ...[-1,1].flatMap(s=>[part('box',light,s*1.46,.79,1.44,.65,1.11,1.04),part('box',amber,s*1.46,1.4,1.44,.34,.11,.28,0,true),part('box',iron,s*.89,1.91,-.92,.22,.33,1.52)]),
    part('box',panel,0,.19,2.0,1.45,.04,1.23)],
  node:[...metalPad(3.7),part('drum',iron,0,.48,0,2.25,.47,2.25),part('taper',light,0,.94,0,1.47,.82,1.47),
    part('gem',amber,0,1.87,0,1.05,1.27,1.05,.35,true),
    ...[-1,1].map(s=>part('box',black,s*.49,1.37,0,.14,1.59,.2,0,false,0,s*.16))],
  tap:[...metalPad(3.8),part('drum',iron,0,.51,0,2.49,.61,2.49),part('drum',ivory,0,.87,0,2.22,.18,2.22),
    part('drum',0x64f7cc,0,1.32,0,1.43,.83,1.43,0,true),part('drum',iron,0,1.83,0,1.86,.24,1.86),
    ...[-1,1].map(s=>part('box',panel,s*.79,1.32,0,.21,1,.21))],
  tech:[...metalPad(5.1),part('box',iron,0,.67,0,3.13,.98,3.12),part('box',ivory,0,1.12,.64,3.22,.23,1.59),
    part('taper',light,0,1.61,-.55,2.31,.92,2.1),part('drum',amber,0,2.15,-.55,1.29,.19,1.29,0,true),
    part('torus',ivory,0,2.4,-.55,1.59,1.59,1.59,.62,false,.45),part('box',amber,0,.75,1.59,1.41,.22,.05,0,true)],
  turret:[...metalPad(3.8),part('drum',iron,0,.46,0,2.55,.55,2.55),part('taper',panel,0,.92,0,1.91,.53,1.91),
    part('box',ivory,0,1.29,0,1.63,.39,1.13),part('box',amber,0,1.32,.6,.33,.12,.06,0,true),
    ...[-1,1].map(s=>part('box',iron,s*.48,1.35,.81,.27,.23,1.08))],
  worker:[...feet(.39,.98),part('box',iron,0,.41,.02,.81,.44,.89),part('box',ivory,0,.66,-.1,.73,.26,.73),
    part('box',amber,0,.67,.3,.47,.116,.07,0,true),part('box',panel,.38,.64,.38,.2,.13,.51),
    part('box',black,.38,.62,.68,.22,.17,.16)],
  scout:[...feet(.47,1.24),part('taper',panel,0,.43,.03,1.12,.38,1.3,.39),part('box',ivory,0,.67,-.15,.92,.22,.8),
    part('box',amber,0,.61,.2,.62,.1,.35,0,true),part('box',black,.35,.76,-.48,.08,.54,.08),part('gem',amber,.35,1.06,-.48,.15,.16,.15,0,true)],
  line:[...feet(.44,1.08),part('box',iron,0,.58,-.05,.86,.53,.91),part('box',ivory,0,.93,-.07,.96,.28,.89),
    part('box',amber,0,.91,.4,.57,.12,.05,0,true),part('box',panel,.45,.79,.38,.3,.22,.95),
    part('box',ivory,.45,.82,.71,.18,.15,.53),part('box',black,-.33,1.15,-.42,.07,.4,.07)],
  heavy:[...feet(.53,1.54),part('box',iron,0,.52,0,1.3,.44,1.37),part('taper',ivory,0,.87,-.074,1.44,.54,1.32,.4),
    part('box',panel,0,1.09,.35,.61,.32,1.48),part('box',amber,0,1.27,.42,.18,.054,.88,0,true),part('box',black,0,1.1,1.04,.43,.23,.43)],
  support:[...feet(.42,1.23),part('drum',panel,0,.58,0,1.11,.5,1.23,.39),part('dome',ivory,0,.91,0,.92,.38,.92),
    part('gem',0x8fffea,0,1.25,0,.34,.37,.34,0,true),part('box',0x80e8c4,0,.64,.52,.5,.12,.07,0,true)],
  siege:[...feet(.58,1.68),part('box',iron,0,.49,0,1.35,.45,1.51),part('box',ivory,0,.78,0,1.38,.23,1.28),
    part('drum',panel,0,.99,-.2,.83,.3,.83),part('box',black,0,1.32,.12,.47,.42,1.55,0,false,-.37),
    part('box',amber,0,1.55,.61,.19,.12,.21,0,true)],
  elite:[...feet(.68,1.88),part('taper',iron,0,.66,-.14,1.98,.72,1.93,.39),
    part('box',ivory,0,1.19,-.27,1.65,.45,1.04),part('box',panel,0,.95,.62,1.8,.64,.3),
    part('box',amber,0,.95,.79,1.4,.23,.075,0,true),part('box',black,0,1.49,.32,.46,.34,1.09)],
};
const petal=(s:number,len:number)=>[0,1,2,3,4].flatMap(i=>{
  const a=i*Math.PI*.4+.2,x=Math.sin(a)*s,z=Math.cos(a)*s;
  return [part('orb',rind,x,.68,z,.9,1.24,len,a,false,-.39),part('gem',lilac,x,1.01,z,.61,1.03,len*.91,a,false,-.5),
    part('gem',pink,x*1.49,1.12,z*1.49,.19,.22,.43,a,true)];
});
const chorus:ModelMap={
  core:[...rootPad(8.1),...petal(1.72,2.54),part('orb',rind,0,1.24,0,3.54,2.01,3.51,.3),
    part('dome',lilac,0,2.02,0,2.43,1.76,2.43),part('gem',pink,0,2.81,0,1.26,1.74,1.26,.6,true),
    ...[0,1,2].map(i=>{const a=i*Math.PI*2/3;return part('cone',cream,Math.sin(a)*1.16,2.64,Math.cos(a)*1.16,.45,1.72,.49,a,false,-.42)})],
  yard:[...rootPad(6.02),...petal(1.1,1.43),part('orb',rind,0,1.05,-.46,3.26,1.7,2.69),
    part('dome',lilac,0,1.55,-.65,2.98,1.41,1.76),part('gem',pink,0,.78,1.29,1.07,.88,.21,0,true)],
  node:[...rootPad(3.8),part('gem',rind,0,.72,0,1.71,1.02,1.65),
    part('gem',purple,0,1.59,0,.87,1.19,.84,.6,true),...[-1,1].map(s=>part('cone',cream,s*.53,1.28,0,.35,1.45,.47,0,false,0,-s*.32))],
  tap:[...rootPad(3.8),...petal(.6,.97),part('dome',purple,0,1,0,1.69,1.4,1.69),
    part('gem',0x8af5e4,0,1.46,0,.55,.86,.55,0,true)],
  tech:[...rootPad(5.2),...petal(.88,1.29),part('gem',lilac,0,1.15,0,2.21,1.81,2.12),
    part('gem',pink,0,2.49,0,.91,1.5,.91,0,true),part('torus',cream,0,2.34,0,2.29,2.29,2.29,0,false,1.04)],
  turret:[...rootPad(3.8),part('orb',rind,0,.64,0,1.86,1.06,1.95),part('gem',purple,0,1.3,.19,1.6,.88,1.17),part('gem',pink,0,1.46,.76,.52,.36,.53,0,true)],
  worker:[...limbs(.36,.87),part('orb',rind,0,.39,0,.86,.56,1.09),part('orb',lilac,0,.58,-.1,.79,.56,.86),
    part('gem',pink,0,.61,.48,.4,.26,.28,.28,true)],
  scout:[part('gem',rind,0,.95,0,.61,.41,1.02),part('gem',pink,0,1.14,.04,.61,.31,.74,.18,true),
    ...[-1,1].flatMap(s=>[part('gem',lilac,s*.55,1.1,-.06,.83,.16,.97,0,false,0,s*.37),part('gem',purple,s*.99,1.1,-.24,.35,.12,.7,0,false,0,-s*.27)])],
  line:[...limbs(.43,1.16),part('orb',rind,0,.43,-.06,.83,.7,1.12),part('gem',lilac,0,.69,-.16,.87,.57,.81),
    part('orb',pink,0,.61,.47,.4,.24,.31,0,true),...[-1,1].map(s=>part('cone',cream,s*.29,.46,.44,.23,.75,.23,0,false,1.05,-s*.36))],
  heavy:[...limbs(.61,1.35),part('orb',rind,0,.53,0,1.34,.85,1.49),part('dome',lilac,0,.89,-.15,1.43,.75,1.42),
    ...[-1,1].map(s=>part('gem',purple,s*.55,.59,.19,.77,.72,1.19,s*.15)),part('gem',pink,0,.62,.68,.4,.36,.35,0,true)],
  support:[...limbs(.37,1.14),part('orb',rind,0,.44,0,.82,.66,1.16),part('gem',purple,0,.88,-.16,.85,.97,.87),
    part('gem',pink,0,1.17,-.14,.4,.53,.4,0,true),part('gem',cream,0,.55,.56,.41,.38,.4)],
  siege:[...limbs(.61,1.55),part('orb',rind,0,.56,-.1,1.22,1.04,1.65),part('gem',lilac,0,.96,-.26,1.13,.91,1.33),
    part('gem',purple,0,1.34,-.36,.69,.93,.83),part('gem',pink,0,1.74,-.36,.44,.53,.47,0,true),
    ...[-1,1].map(s=>part('cone',cream,s*.38,.94,.5,.24,1.38,.25,0,false,-.59,-s*.26))],
  elite:[...limbs(.7,1.53),part('orb',rind,0,.58,0,1.6,1.04,1.72),part('dome',lilac,0,.99,-.17,1.53,.99,1.53),
    part('gem',pink,0,1.26,.43,.75,.69,.76,0,true),...[-1,1].map(s=>part('cone',cream,s*.62,.97,.42,.47,1.66,.35,0,false,1.1,s*.42))],
};
export const models:Record<Faction,ModelMap>={helix,chorus};
export class Batches{
  private batches=new Map<string,{mesh:T.InstancedMesh;count:number}>();
  private temp=new T.Object3D();
  private mat=new T.Matrix4();
  constructor(private scene:T.Scene,private capacity=1100){}
  add(p:Part,root?:T.Matrix4){
    const key=[p.shape,p.color,p.glow].join(':');
    let batch=this.batches.get(key);
    if(!batch){
      const material=new T.MeshStandardMaterial({color:p.color,roughness:p.glow?.55:.84,metalness:0,flatShading:true,
        emissive:p.glow?p.color:0x000000,emissiveIntensity:p.glow?.55:0});
      const mesh=new T.InstancedMesh(geo[p.shape],material,this.capacity);
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.count=0;mesh.frustumCulled=false;
      this.scene.add(mesh);batch={mesh,count:0};this.batches.set(key,batch);
    }
    if(batch.count>=this.capacity)return;
    const t=this.temp;
    t.position.set(p.tx,p.ty,p.tz);t.rotation.set(p.rx,p.ry,p.rz);t.scale.set(p.sx,p.sy,p.sz);t.updateMatrix();
    batch.mesh.setMatrixAt(batch.count++,root?this.mat.multiplyMatrices(root,t.matrix):t.matrix);
  }
  clear(){for(const b of this.batches.values())b.count=0}
  flush(){
    for(const b of this.batches.values()){
      b.mesh.count=b.count;
      if(!b.count)continue;
      b.mesh.instanceMatrix.clearUpdateRanges();
      b.mesh.instanceMatrix.addUpdateRange(0,b.count*16);
      b.mesh.instanceMatrix.needsUpdate=true;
    }
  }
}
export const seedRandom=(seed:number)=>()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296};

