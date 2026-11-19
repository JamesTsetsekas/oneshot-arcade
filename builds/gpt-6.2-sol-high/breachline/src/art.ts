import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import { blocks, type Block } from './content';

export const color = (hex: string) => Color3.FromHexString(hex);
export function matte(scene: Scene, name: string, hex: string, glow = 0) {
  const m=new StandardMaterial(name,scene);
  m.diffuseColor=color(hex); m.specularColor=new Color3(.04,.047,.05);
  if (glow) m.emissiveColor=m.diffuseColor.scale(glow);
  return m;
}
export function box(scene:Scene,name:string,w:number,h:number,d:number,x:number,y:number,z:number,m:StandardMaterial,parent?:TransformNode) {
  const mesh=MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},scene);
  mesh.parent=parent??null; mesh.position.set(x,y,z); mesh.material=m; return mesh;
}
export function tube(scene:Scene,name:string,diameter:number,height:number,x:number,y:number,z:number,m:StandardMaterial,parent?:TransformNode,tess=12) {
  const mesh=MeshBuilder.CreateCylinder(name,{diameter,height,tessellation:tess},scene);
  mesh.parent=parent??null; mesh.position.set(x,y,z); mesh.material=m; return mesh;
}
export function strut(scene:Scene, name:string,a:Vector3,b:Vector3,diameter:number,m:StandardMaterial,parent?:TransformNode) {
  const diff=b.subtract(a), mid=a.add(b).scale(.5);
  const mesh=tube(scene,name,diameter,diff.length(),mid.x,mid.y,mid.z,m,parent,8);
  const n=diff.normalize();
  mesh.rotation.z=-Math.asin(n.x);
  mesh.rotation.x=Math.atan2(n.z,n.y);
  return mesh;
}
let state = 3379;
function noise() { state=(Math.imul(state,1664525)+1013904223)>>>0; return state/4294967296; }
function texture(scene:Scene,name:string,w:number,h:number,draw:(ctx:CanvasRenderingContext2D)=>void) {
  const map=new DynamicTexture(name,{width:w,height:h},scene,true);
  map.anisotropicFilteringLevel=4;
  draw(map.getContext() as unknown as CanvasRenderingContext2D);
  map.update(); return map;
}
const FVM = 'attribute vec3 position; uniform mat4 worldViewProjection; varying vec3 vP; void main(){vP=position;gl_Position=worldViewProjection*vec4(position,1.); }';
const SHADER_COMMON = `
varying vec3 vP;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p), f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){return n(p)*.53+n(p*2.03)*.26+n(p*4.07)*.13+n(p*8.08)*.07;}
`;
export function atmosphere(scene:Scene) {
  const sky=MeshBuilder.CreateSphere('Sky', {diameter:1150,segments:24,sideOrientation:Mesh.BACKSIDE},scene);
  const skyMat=new ShaderMaterial('Atmosphere',scene,{vertexSource:FVM,fragmentSource:`
  precision highp float;
  ${SHADER_COMMON}
  void main() {
    vec3 v=normalize(vP);
    float e=max(0.,v.y);
    vec3 c=mix(vec3(.77,.86,.87),vec3(.16,.43,.63),pow(clamp(e*1.85,0.,1.),.66));
    vec3 sun=normalize(vec3(-.62,.48,.52));
    float s=max(0.,dot(v,sun));
    c+=vec3(1.,.78,.50)*pow(s,14.)*.26;
    c+=vec3(1.,.83,.63)*pow(s,860.)*.90;
    if(e>.008) {
      vec2 uv=v.xz/(e+.15);
      float a=fbm(vec2(uv.x*.95,uv.y*1.51)+vec2(7.3,18.6));
      float cloud=smoothstep(.445,.68,a)*smoothstep(.015,.24,e);
      c=mix(c,mix(vec3(.64,.73,.78),vec3(.98,.97,.90),smoothstep(.44,.73,a)),cloud*.94);
    }
    gl_FragColor=vec4(c,1.);
  }`},{attributes:['position'],uniforms:['worldViewProjection']});
  sky.material=skyMat; sky.infiniteDistance=true; sky.applyFog=false; sky.isPickable=false;
  const seawater=MeshBuilder.CreateGround('Ocean',{width:1120,height:1120,subdivisions:1},scene);
  seawater.position.y=-6.5; seawater.isPickable=false;
  const seaMat=new ShaderMaterial('Water',scene,{vertexSource:FVM,fragmentSource:`
  precision highp float;
  ${SHADER_COMMON}
  uniform float time;
  uniform vec3 cameraPosition;
  void main() {
    float d=distance(cameraPosition.xz,vP.xz);
    vec2 p=vP.xz;
    float broad=n(p*.115+vec2(0.,time*.12));
    float waves=sin(p.y*.48+p.x*.22+broad*3.+time*.36)*.5+.5;
    float tiny=n(p*vec2(.53,2.1)+vec2(time*.16,0.));
    float glint=pow(waves,8.)*tiny;
    vec3 c=mix(vec3(.12,.36,.43),vec3(.30,.55,.61),broad*.68);
    c+=glint*vec3(.14,.21,.22);
    float fog=1.-exp(-d*.007);
    gl_FragColor=vec4(mix(c,vec3(.66,.78,.80),fog),1.);
  }`},{attributes:['position'],uniforms:['worldViewProjection','time','cameraPosition']});
  seawater.material=seaMat;
  return seaMat;
}

export function buildWorld(scene:Scene) {
  state=99222;
  const deck=matte(scene,'Fibercrete','#abb5b0'), white=matte(scene,'Ceramic composite','#e0e0d2');
  const teal=matte(scene,'Oxidized teal','#3e6c72'), tealDark=matte(scene,'Ducts','#4d6567');
  const rust=matte(scene,'Enamel orange','#c56b46'), bright=matte(scene,'Safety amber','#e6a94b');
  const dark=matte(scene,'Graphite hardware','#35454d'), light=matte(scene,'Galvanized frames','#aab9b9');
  const ink=matte(scene,'Recesses','#152a34'), glass=matte(scene,'Glazing','#40828b',.23);
  const cyan=matte(scene,'Status lights','#72ebe7',.66);
  const stone=matte(scene,'Basalt','#546b70');
  const first=scene.meshes.length;
  const wx=(label:string,w:number,h:number,d:number,x:number,y:number,z:number,m:StandardMaterial) => box(scene,label,w,h,d,x,y,z,m);
  const floorMap=texture(scene,'Apron markings',2048,2048,ctx=>{
    const scale=2048/86, px=(x:number)=>1024+x*scale, py=(z:number)=>1024+z*2048/76;
    ctx.fillStyle='#a5afaa'; ctx.fillRect(0,0,2048,2048);
    for(let i=0;i<14;i++) for(let j=0;j<12;j++) {
      const v=Math.floor(158+noise()*20);
      ctx.fillStyle='rgb('+v+','+(v+8)+','+(v+4)+')';
      ctx.fillRect(i*158,j*177,156,175);
    }
    for(let i=0;i<18000;i++) {
      ctx.fillStyle=noise()>.5?'rgba(250,253,246,.11)':'rgba(23,35,37,.10)';
      ctx.fillRect(noise()*2048,noise()*2048,noise()*5+1,noise()*2+1);
    }
    const strip=(x:number,z:number,w:number,d:number,fill:string)=>{
      ctx.fillStyle=fill; ctx.fillRect(px(x-w/2),py(z-d/2),w*scale,d*2048/76);
    };
    strip(2,1,7,71,'rgba(61,86,89,.18)');
    strip(-31,0,5,70,'rgba(64,93,95,.18)');
    strip(30,0,6.8,70,'rgba(65,91,94,.21)');
    for (const x of [-33.8,-28.2,-1.6,5.6,26.55,33.45]) strip(x,0,.10,71,'rgba(239,240,211,.64)');
    for (const x of [-31,2,30]) for(let z=-34;z<36;z+=4) strip(x,z,.105,1.6,'rgba(244,237,193,.64)');
    for (const z of [-21,21]) {
      strip(0,z,82,.13,'rgba(219,146,48,.8)');
      for(let i=-40;i<39;i+=2) strip(i,z+1,1,.18,'rgba(233,235,214,.63)');
    }
    ctx.textAlign='center';
    ctx.font='900 64px Arial'; ctx.fillStyle='#dce1ce';
    for (const [x,z,t] of [[3,-23,'K–17'],[30,-12,'03'],[-31,16,'01'],[1,19,'02']] as const) ctx.fillText(t,px(x),py(z));
    ctx.lineWidth=5; ctx.strokeStyle='#d5aa54';
    ctx.beginPath(); ctx.ellipse(px(-8),py(5),8*scale,8*2048/76,0,0,7); ctx.stroke();
    for (const x of [-36,35]) for(const z of [-32,33]) {
      strip(x,z,5.5,2,'rgba(227,169,72,.42)');
      for(let i=-2;i<3;i++) strip(x+i,z,.24,2,'rgba(70,77,71,.85)');
    }
  });
  deck.diffuseTexture=floorMap;
  const ground=MeshBuilder.CreateGround('Apron',{width:86,height:76},scene);
  ground.material=deck; ground.receiveShadows=true;
  wx('Platform',87,5,77,0,-2.6,0,dark);
  wx('Foundation',83,4,73,0,-4.8,0,stone);
  for (let i=-39;i<41;i+=5) {
    wx('Gusset',.54,3,1,i,-1.7,-38.6,light); wx('Gusset',.54,3,1,i,-1.7,38.6,light);
  }

  function placard(title:string,sub:string,x:number,y:number,z:number,w:number,h:number,rotation=0, tone='#0e2831') {
    const map=texture(scene,title+' typography',512,192,ctx=>{
      ctx.fillStyle=tone;ctx.fillRect(0,0,512,192);
      ctx.fillStyle='#7ce1df';ctx.fillRect(0,0,9,192);ctx.fillRect(32,143,63,3);
      ctx.fillStyle='#e9f0e6';ctx.font='900 85px Arial';ctx.fillText(title,30,98);
      ctx.fillStyle='#b5cdca';ctx.font='bold 22px monospace';ctx.fillText(sub,114,153);
    });
    const m=matte(scene,'Signboard','#ffffff',.33); m.diffuseTexture=map; m.backFaceCulling=false;
    const a=MeshBuilder.CreatePlane(title,{width:w,height:h},scene);
    a.position.set(x,y,z); a.rotation.y=rotation; a.material=m;
  }

  function building(b:Block) {
    const {x,y,z,w,h,d,kind}=b, isBay=kind==='bay';
    wx(kind,w,h,d,x,y+h/2,z,isBay?teal:white);
    wx('Base flash',w+.036,.36,d+.036,x,y+.18,z,dark);
    wx('Roof coping',w+.12,.095,d+.12,x,y+h-.06,z,isBay?light:dark);
    wx('Trim belt',w+.032,.14,d+.032,x,y+h*.67,z,isBay?light:tealDark);
    wx('Paint stripe',w+.04,.30,d+.04,x,y+h*.31,z,isBay?tealDark:bright);
    for (const side of [-1,1]) {
      const xi=x+side*(w/2+.014), zi=z+side*(d/2+.014);
      for (let dz=-d/2+.32;dz<d/2;dz+=1.55) {
        wx('Panel seam',.03,h-.15,.026,xi,y+h/2,z+dz,isBay?tealDark:light);
      }
      for (let dx=-w/2+.32;dx<w/2;dx+=1.55) {
        wx('Panel seam',.026,h-.15,.03,x+dx,y+h/2,zi,isBay?tealDark:light);
      }
      wx('Entry frame',2.26,2.48,.065,x,y+1.24,zi,dark);
      wx('Service door',1.9,2.19,.08,x,y+1.13,zi+side*.051,isBay?tealDark:light);
      wx('Door channel',.032,2.15,.1,x+.12,y+1.14,zi+side*.06,ink);
      wx('Access light',.12,.32,.08,x+.83,y+1.3,zi+side*.09,cyan);
      for (let dz=-d/2+1.1;dz<d/2-1;dz+=2.15) {
        wx('Window frame',.068,.54,1.5,xi,y+h-.85,z+dz,dark);
        wx('Reflective glass',.079,.33,1.32,xi+side*.021,y+h-.85,z+dz,glass);
        wx('Mullion',.09,.36,.045,xi+side*.026,y+h-.85,z+dz,dark);
      }
    }
    if (w>3 && d>2) {
      wx('Roof chiller',1.45,.52,1.35,x+w*.27,y+h+.25,z-d*.25,tealDark);
      wx('Exhaust hood',1.62,.085,1.48,x+w*.27,y+h+.52,z-d*.25,light);
      for (let i=0;i<5;i++) wx('Exhaust vent',.055,.27,1.15,x+w*.27-.57+i*.28,y+h+.28,z-d*.25-.12,dark);
    }
  }
  for (const b of blocks) {
    const {x,y,z,w,h,d,kind}=b;
    if (kind==='bay'||kind==='composite') { building(b); continue; }
    const m=kind==='container'?rust:kind==='crate'?teal:kind==='barrier'?white:kind==='coil'?tealDark:kind==='rail'?dark:light;
    wx(kind,w,h,d,x,y+h/2,z,m);
    if (kind==='gantry') {
      for (const side of [-1,1]) {
        wx('Gantry beam',.14,.31,d,x+side*(w/2-.08),y+h/2,z,dark);
        wx('Gantry handrail',.051,.056,d,x+side*(w/2-.04),y+h+.82,z,bright);
        wx('Gantry guard',.036,.04,d,x+side*(w/2-.04),y+h+.43,z,light);
        for (let i=-d/2+.3;i<d/2;i+=1) wx('Rail stanchion',.063,.84,.072,x+side*(w/2-.04),y+h+.42,z+i,dark);
      }
      for (let i=-d/2+.14;i<d/2;i+=.22) wx('Bridge treads',w-.25,.014,.065,x,y+h+.003,z+i,tealDark);
      continue;
    }
    if (kind==='rail') {
      const alongX=w>d,length=alongX?w:d;
      for (let i=-length/2+2;i<length/2;i+=3.2) {
        wx('Parapet cap post',.18,.26,.18,x+(alongX?i:0),1.43,z+(alongX?0:i),light);
      }
      wx('Parapet handrail',alongX?w:.12,.12,alongX?.12:d,x,1.54,z,light);
      continue;
    }
    if (kind==='barrier') {
      wx('Barrier cap',w+.04,.10,d+.04,x,y+h-.06,z,bright);
      for (const side of [-1,1]) for (let dx=-w/2+.2;dx<w/2-.1;dx+=.55) {
        const paint=wx('Hazard chevron',.14,.42,.013,x+dx,y+h*.68,z+side*(d/2+.01),dark);
        paint.rotation.z=-.55;
      }
      continue;
    }
    wx('Edge belt',w+.044,.075,d+.044,x,y+.09,z,dark);
    wx('Top edge',w+.044,.085,d+.044,x,y+h-.07,z,kind==='container'?bright:dark);
    if (kind==='plinth'||kind==='mast') continue;
    for(const side of [-1,1]) {
      for(let i=-w/2+.11;i<w/2;i+=kind==='container'?.34:.62) {
        wx('Face rib',.074,h*.84,.06,x+i,y+h/2,z+side*(d/2+.01),kind==='container'?bright:tealDark);
      }
      for(let i=-d/2+.16;i<d/2;i+=kind==='container'?.34:.62) {
        wx('Face rib',.06,h*.84,.074,x+side*(w/2+.01),y+h/2,z+i,kind==='container'?bright:tealDark);
      }
      wx('Asset tag',.5,.16,.073,x-w*.22,y+h*.70,z+side*(d/2+.045),light);
    }
  }

  placard('K–17','RELAY PLATFORM',-8,1.75,3.81,1.85,.69);
  placard('01','OPERATIONS',-20,3.58,-17.05,3.8,1.42);
  placard('03','MAINTENANCE',21,3.58,-13.06,4.0,1.5);
  placard('03','SERVICE ACCESS',16.47,3.37,-7.4,3.6,1.35,Math.PI/2);
  placard('K–17','EAST ARRAY',19,3.4,14,3.6,1.35,-Math.PI/2);
  placard('TIDE','SOUTH TERMINAL',9.8,2.65,-22.26,3.7,1.39,Math.PI);
  placard('VANG','NORTH TERMINAL',-9,2.75,22.20,3.7,1.39);

  // A segmented, curved reflector. The mast and plinth are shared with collision.
  const dish=new TransformNode('Relay reflector',scene);
  dish.position.set(-8,6.22,5); dish.rotation.set(-.41,-.42,.13);
  const radius=5.42, rings=8, sections=56;
  const vertices:number[]=[], indices:number[]=[], normals:number[]=[];
  const surface=(r:number,a:number)=>new Vector3(Math.cos(a)*r,Math.sin(a)*r,.064*r*r);
  for(let j=0;j<=rings;j++) for(let i=0;i<=sections;i++) {
    const p=surface(radius*j/rings,i/sections*2*Math.PI); vertices.push(p.x,p.y,p.z);
  }
  for(let j=0;j<rings;j++) for(let i=0;i<sections;i++) {
    const k=j*(sections+1)+i; indices.push(k,k+1,k+sections+1,k+1,k+sections+2,k+sections+1);
  }
  VertexData.ComputeNormals(vertices,indices,normals);
  const panel=matte(scene,'Reflector enamel','#e2e3d4'); panel.backFaceCulling=false;
  const data=new VertexData(); data.positions=vertices; data.indices=indices; data.normals=normals;
  const dishMesh=new Mesh('Parabolic reflector',scene); data.applyToMesh(dishMesh);
  dishMesh.parent=dish; dishMesh.material=panel; dishMesh.receiveShadows=true;
  for(let i=0;i<16;i++) {
    const a=i*Math.PI/8;
    for(let j=0;j<5;j++) strut(scene,'Radial brace',surface(radius*j/5,a),surface(radius*(j+1)/5,a),i%4===0?.077:.038,light,dish);
    strut(scene,'Rim',surface(radius,a),surface(radius,a+Math.PI/8),.125,rust,dish);
  }
  for(let i=0;i<3;i++) strut(scene,'Feed arm',surface(radius*.94,i*2*Math.PI/3+.5),new Vector3(0,0,4.35),.145,dark,dish);
  const feed=tube(scene,'Feed housing',.66,1.02,0,0,4.23,teal,dish); feed.rotation.x=Math.PI/2;
  const ring=tube(scene,'Feed ring',.53,.075,0,0,4.76,cyan,dish); ring.rotation.x=Math.PI/2;
  wx('Gimbal',2.39,.48,1.89,-8,5.99,5,dark);

  for (const [x,z] of [[-40,-32],[39,-26],[-38,33],[37,29],[-16,20],[14,-19]]) {
    tube(scene,'Luminaire mast',.16,6.7,x,3.35,z,dark);
    wx('Light plate',.74,.15,.28,x,6.71,z,light);
    wx('Lamp',.66,.03,.24,x,6.62,z,cyan);
    wx('Junction',.38,.53,.34,x-.16,1.23,z,tealDark);
  }
  for (const [x,z] of [[-36,13],[-37,-15],[33,24],[12,-27]]) {
    const roof=wx('Shelter roof',4,.14,2.4,x,3.19,z,tealDark);
    roof.rotation.x=.055;
    for (const dx of [-1.92,1.92]) {
      wx('Shelter post',.16,3.2,.16,x+dx,1.6,z+.96,dark);
      wx('Lamp strip',.84,.05,.12,x+dx*.65,3.07,z,cyan);
    }
  }

  const groups=new Map<StandardMaterial,Mesh[]>();
  for(const raw of scene.meshes.slice(first)) {
    const m=raw as Mesh;
    m.isPickable=false;
    if (m.parent || m===ground || !(m.material instanceof StandardMaterial)) continue;
    const group=groups.get(m.material)??[]; group.push(m); groups.set(m.material,group);
  }
  const casters: Mesh[]=[dishMesh];
  for(const group of groups.values()) {
    const mesh=group.length===1?group[0]:Mesh.MergeMeshes(group,true,true);
    if(mesh) {
      mesh.isPickable=false; mesh.receiveShadows=true; mesh.freezeWorldMatrix();
      if(!mesh.name.includes('typography')) casters.push(mesh);
    }
  }

  // Hazy volcanic islands and offshore wind turbines beyond the playable apron.
  const islandMats=['#607b82','#718a90','#7e9da5'].map((s,i)=>matte(scene,'Island fog '+i,s,.30));
  for (let i=0;i<15;i++) {
    const a=i/15*Math.PI*2, r=99+noise()*101;
    const x=Math.cos(a)*r,z=Math.sin(a)*r;
    const mesh=new Mesh('Distant headland',scene), data=new VertexData();
    const length=28+noise()*36,width=13+noise()*26,height=12+noise()*22;
    const verts:number[]=[],indices:number[]=[],normals:number[]=[];
    const grid=12;
    const lean=noise()*2-1;
    for(let row=0;row<=grid;row++) for(let col=0;col<=grid;col++) {
      const tx=col/grid*2-1,tz=row/grid*2-1;
      const fall=Math.max(0,1-Math.hypot(tx,tz)*1.13);
      const ridge=.62+.26*Math.cos(tx*8+lean*2)+.12*Math.sin(tz*13-tx*4);
      const y=-7+Math.pow(fall,.80)*height*(ridge+noise()*.24);
      verts.push(x+tx*length,y,z+tz*width);
      if(row && col) {
        const k=row*(grid+1)+col;
        indices.push(k,k-1,k-grid-1,k-1,k-grid-2,k-grid-1);
      }
    }
    VertexData.ComputeNormals(verts,indices,normals); data.positions=verts;data.indices=indices;data.normals=normals;data.applyToMesh(mesh);
    mesh.material=islandMats[i%3]; mesh.material.backFaceCulling=false;
  }
  const turbines: TransformNode[]=[];
  for (const [x,z,h] of [[-55,83,23],[-28,100,28],[51,105,28],[64,125,30]]) {
    tube(scene,'Wind tower',.85,h,x,h/2-6.4,z,light);
    const node=new TransformNode('Wind rotor',scene); node.position.set(x,h-6.4,z-.7);
    tube(scene,'Hub',1.4,1.5,0,0,0,white,node).rotation.x=Math.PI/2;
    for (let i=0;i<3;i++) {
      const blade=new TransformNode('Blade',scene); blade.parent=node; blade.rotation.z=i*2*Math.PI/3;
      box(scene,'Blade',.67,8,.14,0,4.35,0,white,blade).rotation.z=.077;
      box(scene,'Blade tip',.37,1.7,.13,-.35,8.65,0,rust,blade);
    }
    turbines.push(node);
  }
  return { casters,turbines };
}

