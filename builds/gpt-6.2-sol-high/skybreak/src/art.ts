import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { CreateBoxVertexData } from "@babylonjs/core/Meshes/Builders/boxBuilder";
import { CreateSphereVertexData } from "@babylonjs/core/Meshes/Builders/sphereBuilder";
import { CreateCylinderVertexData } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import { Matrix, Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import type { Scene } from "@babylonjs/core/scene";
import type { Material } from "@babylonjs/core/Materials/material";
import { clamp, distance, lerp, random, TAU } from "./content.ts";
import { coast, height, landmarks, sites, type Prop } from "./world.ts";

const models = {
  box: CreateBoxVertexData({size:1}),
  round: CreateSphereVertexData({segments:4,diameter:1}),
  gem: CreateSphereVertexData({segments:2,diameter:1}),
  tube: CreateCylinderVertexData({tessellation:10,height:1,diameter:1}),
  cone: CreateCylinderVertexData({tessellation:7,height:1,diameterTop:0,diameterBottom:1}),
};
const color = new Map<string, Color3>();
export const rgb = (hex: string) => {
  if (!color.has(hex)) color.set(hex,Color3.FromHexString(hex));
  return color.get(hex)!;
};

export class Batch {
  positions: number[] = [];
  normals: number[] = [];
  indices: number[] = [];
  colors: number[] = [];

  shape(kind: keyof typeof models,x:number,y:number,z:number,w:number,h:number,d:number,hex:string, yaw=0,pitch=0,roll=0) {
    const m = models[kind], c = rgb(hex), offset=this.positions.length/3;
    const q = Quaternion.RotationYawPitchRoll(yaw,pitch,roll);
    const mat = Matrix.Compose(new Vector3(w,h,d),q,new Vector3(x,y,z));
    const normalMat = Matrix.Compose(Vector3.One(),q,Vector3.Zero());
    const p = Vector3.Zero(), n = Vector3.Zero();
    for (let i = 0; i < m.positions!.length; i+=3) {
      p.set(m.positions![i],m.positions![i+1],m.positions![i+2]);
      n.set(m.normals![i]/w,m.normals![i+1]/h,m.normals![i+2]/d);
      Vector3.TransformCoordinatesToRef(p,mat,p);
      Vector3.TransformNormalToRef(n,normalMat,n);
      n.normalize();
      this.positions.push(p.x,p.y,p.z);
      this.normals.push(n.x,n.y,n.z);
      this.colors.push(c.r,c.g,c.b,1);
    }
    for (const i of m.indices!) this.indices.push(i+offset);
    return this;
  }

  triangle(a: number[],b: number[],c: number[],hex: string) {
    const start = this.positions.length/3;
    const p=rgb(hex);
    this.positions.push(...a,...b,...c);
    this.indices.push(start,start+1,start+2);
    for(let j=0;j<3;j++) this.colors.push(p.r,p.g,p.b,1);
    return this;
  }

  mesh(name:string,scene:Scene,mat:Material) {
    const data = new VertexData(), mesh = new Mesh(name,scene);
    data.positions=this.positions; data.indices=this.indices; data.colors=this.colors;
    if (this.normals.length === this.positions.length) data.normals=this.normals;
    else { data.normals=[]; VertexData.ComputeNormals(this.positions,this.indices,data.normals); }
    data.applyToMesh(mesh);
    mesh.material=mat;
    mesh.isPickable=false;
    return mesh;
  }
}

const roof = ["#c97351","#c4a266","#a890c1","#65aab3","#b1644d","#51858b"];
const tent = ["#e17452","#d9b055","#ab8cca","#65c8bf","#ec9e65","#7bb4bd"];
const lime = ["#f0d8ad","#dec39b","#d8cdd8","#d8decc","#e3b496","#c9d6c8"];
const trim = "#a46b4e";

export function propArt(b: Batch,p:Prop) {
  const {x,z,w,d,h,palette:i,yaw}=p, y=height(x,z);
  const s=(kind:keyof typeof models,dx:number,dy:number,dz:number,sw:number,sh:number,sd:number,c:string,rot=0,pitch=0,roll=0) => 
    b.shape(kind,x+dx,y+dy,z+dz,sw,sh,sd,c,rot,pitch,roll);
  if(p.type==="house") {
    s("box",0,.28,0,w+.35,.56,d+.4,"#b7ad92");
    s("box",0,h*.43,0,w,h*.86,d,lime[i]);
    s("box",0,h*.78,0,w+.22,.25,d+.22,roof[i]);
    const slope=.32, r= w*.29;
    s("box",-w*.25,h*.91,0,w*.56,.28,d+.9,roof[i],0,0,slope);
    s("box",w*.25,h*.91,0,w*.56,.28,d+.9,roof[i],0,0,-slope);
    s("box",0,h*.985,0,.21,.18,d+1.06,"#ead1ab");
    for (const side of [-1,1]) {
      const dz=side*(d/2+.03);
      s("box",0,1.03,dz,1.3,2.06,.12,"#374b4b");
      s("box",0,.14,dz+side*.37,2.1,.28,.75,"#c1af94");
      s("box",0,2.34,dz,1.65,.23,.23,trim);
      for (const dx of [-w*.29,w*.29]) {
        s("box",dx,h*.52,dz,1.45,1.1,.11,"#806758");
        s("box",dx,h*.52,dz+side*.075,1.19,.82,.07,"#436a70");
        s("box",dx,h*.52,dz+side*.13,.06,.82,.06,"#dfc096");
        s("box",dx,h*.52+.46,dz+side*.145,1.38,.13,.22,"#efcf9d");
      }
      for (const dx of [-w*.486,w*.486]) s("box",dx,h*.41,dz,.16,h*.82,.16,roof[i]);
    }
    for(const side of [-1,1]) {
      s("box",side*(w*.5+.025),h*.51,0,.12,.91,1.55,"#647d79");
      s("box",side*(w*.5+.09),h*.49,0,.15,.10,1.78,"#dbc6a5");
    }
    if(i===0 || i===4) {
      s("tube",w*.22,h*1.02,d*.25,.69,1.4,.69,"#886456");
      s("tube",w*.22,h*1.02+.72,d*.25,.91,.15,.91,"#ce9776");
    }
  }
  if(p.type==="stall") {
    for(const dx of [-w*.45,w*.45]) for(const dz of [-d*.42,d*.42]) {
      s("box",dx,h*.45,dz,.13,h*.9,.13,"#825d47");
      s("box",dx,.19,dz,.42,.37,.42,"#cdb79a");
    }
    for(let j=-2;j<=2;j++) {
      const dx=j*w/5;
      s("box",dx,h*.92,-d*.24,w/5+.015,.075,d*.56,j%2 ? "#f9d8a6" : tent[i],0,-.17);
      s("box",dx,h*.92,d*.24,w/5+.015,.075,d*.56,j%2 ? "#f9d8a6" : tent[i],0,.17);
      s("box",dx,h*.83,-d*.52,w/5+.015,.34,.065,j%2 ? "#f9d8a6" : tent[i]);
    }
  }
  if(p.type==="tree") {
    const greens=["#678951","#7d9a54","#588d6c","#97a34e"];
    s("tube",0,h*.37,0,w*.72,h*.74,w*.7,"#81654a",yaw,0,.12);
    s("round",0,h*.79,0,h*.78,h*.62,h*.75,greens[i],yaw);
    s("round",h*.2,h*.66,h*.12,h*.52,h*.4,h*.48,greens[(i+1)%4],yaw+.6);
    s("round",-h*.17,h*.67,-h*.12,h*.52,h*.44,h*.57,greens[i],yaw);
  }
  if(p.type==="rock") {
    s("round",0,h*.32,0,w*1.12,h*1.3,d*1.12,["#9b998a","#bdb39a","#888b85","#ac9f88"][i],yaw,.17,.1);
    s("gem",w*.25,h*.17,-d*.17,w*.62,h*.74,d*.62,"#b3ac93",yaw);
    if(p.id%8===0) {
      s("gem",w*.33,h*.66,-d*.35,.46,1.45,.52,"#72ced1",yaw,.2,.25);
      s("gem",w*.44,h*.46,-d*.37,.38,.96,.35,"#a3eee1",yaw,-.37,-.25);
    }
  }
  if(p.type==="grass") {
    const colors=["#9eac68","#b7aa69","#84a276","#a3a957"];
    for(let j=-1;j<=1;j++) s("cone",j*.23,h*.24,j*.18,.23,h*(j===0?1:.79),.215,colors[i],yaw,.14*j,.22*j);
  }
  if(p.type==="wall") {
    const count=Math.round(w/1.25);
    s("box",0,h*.4,0,w,h*.8,d,lime[i]);
    for(let j=0;j<count;j++) {
      const dx=(j-(count-1)/2)*w/count;
      s("box",dx,h*.83,0,w/count-.05,h*.29,d+.17,j%2 ? lime[i] : "#b6ae99");
    }
    for(const dx of [-w*.48,w*.48]) s("box",dx,h*.51,0,.38,h*1.03,d+.22,trim);
  }
  if(p.type==="tower" || p.type==="dish") {
    s("box",0,1.6,0,w,3.2,d,lime[i]);
    s("tube",0,h*.49,0,w*.47,h*.94,w*.47,"#ac8065");
    for(const dx of [-w*.31,w*.31]) for(const dz of [-d*.31,d*.31]) {
      s("box",dx,h*.46,dz,.26,h*.92,.26,"#795e5c",0,.055,.065);
    }
    for(let j=3;j<h-1;j+=3) s("box",0,j,0,w*.78,.26,d*.78,roof[i]);
    s("round",0,h*.94,0,w*.95,1.6,d*.95,"#deb18b");
    if(p.type==="dish") {
      s("tube",0,h+1,0,w*1.58,.62,d*1.58,"#a5d4c5",0,.45,.33);
      s("tube",0,h+2,0,.29,2.2,.29,"#8cbfba",0,.36,.23);
      s("gem",-.25,h+3.02,.35,1.03,1.13,1.03,"#8cf0d7");
    } else {
      for(let j=0;j<4;j++) {
        const angle=j*Math.PI/2+.2;
        s("box",Math.sin(angle)*2.36,h+Math.cos(angle)*2.36,-.8,.54,3.3,.16,"#deab75",0,.1,-angle);
        s("box",Math.sin(angle)*3.0,h+Math.cos(angle)*3.0,-.86,.21,1.75,.19,"#9fe4cd",0,.1,-angle);
      }
      s("round",0,h,-.89,.94,.94,.64,"#5bddd2");
    }
  }
  if(p.type==="vent") {
    s("tube",0,.28,0,w,.56,d,"#8f6d77");
    s("tube",0,.58,0,w*.85,.16,d*.85,"#b5f6e4");
    s("tube",0,.69,0,w*.6,.12,d*.6,"#5f9d9f");
    for(let j=0;j<6;j++) s("box",Math.sin(j*TAU/6)*w*.39,.79,Math.cos(j*TAU/6)*d*.39,.22,.15,.7,"#975e51",j*TAU/6);
  }
}

export function terrainCell(x0:number,z0:number,span:number,res:number,scene:Scene,mat:Material) {
  const b = new Batch();
  for (let j=0;j<=res;j++) for (let i=0;i<=res;i++) {
    const x=x0+i*span/res, z=z0+j*span/res, y=height(x,z), edge=coast(x,z);
    b.positions.push(x,y,z);
    const noise = Math.sin(x*.145+z*.141)*.027+Math.cos(x*.31-z*.19)*.021+Math.sin(x*.86-z*.78)*.014;
    const side=Math.min(...sites.map(s=>distance(s,{x,z})));
    const track=Math.min(Math.abs(z-(-.43*x-89)),Math.abs(x-(.51*z-26)));
    const path = clamp((31-side)/12,0,.83)*.59 + clamp((4-track)/4,0,.42)*.67;
    const stone = clamp((edge-.80)*3,0,1);
    const dry=clamp(Math.sin(x/42-z/37)*.51+.5,0,1);
    const r=lerp(.43+dry*.16,.72,clamp(path+stone,0,1));
    const g=lerp(.57+dry*.035,.65,clamp(path+stone,0,1));
    const l=lerp(.32+dry*.08,.5,clamp(path+stone,0,1));
    b.colors.push(r+noise,g+noise,l+noise,1);
  }
  for(let j=0;j<res;j++) for(let i=0;i<res;i++) {
    const a=j*(res+1)+i;
    b.indices.push(a,a+1,a+res+1,a+1,a+res+2,a+res+1);
  }
  return b.mesh("terrain",scene,mat);
}

export function distantWorld(scene:Scene,mat:Material) {
  const b = new Batch(), rng=random(24125);
  for(let i=0;i<33;i++) {
    const a=i*TAU/33 + rng()*.13,r=285+rng()*415;
    const x=Math.sin(a)*r,z=Math.cos(a)*r;
    const y=-29+rng()*27+(i%5===0 ? 36 : 0), w=16+rng()*74;
    b.shape("round",x,y,z,w,w*.28,w*.67,"#859c98",a);
    b.shape("cone",x,y-w*.14,z,w*.84,w*.62,w*.58,"#869985",a,Math.PI,0);
    b.shape("round",x,y+w*.13,z,w*.78,w*.13,w*.55,"#91ac82",a);
    if(i%3===0) {
      b.shape("gem",x+w*.18,y+w*.24,z,w*.16,w*.54,w*.23,"#89c7c6",a,.19,-.21);
      b.shape("gem",x-w*.13,y+w*.21,z,w*.113,w*.38,w*.15,"#99d2cd",a,.28,.18);
    }
  }
  for(let i=0;i<9;i++) {
    const x=-37+(rng()-.5)*65,z=325+rng()*60,y=32+rng()*29,size=5+rng()*29;
    b.shape("gem",x,y,z,size*.28,size,size*.28,["#96d6d4","#b5e4d8","#929fc9"][i%3],rng(),.17,.13);
  }
  return b.mesh("fracture archipelago",scene,mat);
}

export function skiffArt(b:Batch) {
  b.shape("round",0,-1.15,0,6.9,2.35,15.5,"#52767b");
  b.shape("round",0,-.78,0,6.2,1.6,16.7,"#bd8669");
  b.shape("box",0,.05,-.65,5.02,.31,10.7,"#dbc4a0");
  b.shape("round",0,.72,3.6,3.58,1.35,4.1,"#6ab8bc");
  b.shape("box",0,.92,2.1,4.3,.18,1.2,"#e5cba3");
  for(const x of [-1,1]){
    b.shape("box",x*2.55,.49,-.6,.15,.28,10.8,"#e8c89e");
    b.shape("box",x*3.78,-.41,.5,3.5,.34,3.9,"#dc946d",0,0,x*.21);
    b.shape("tube",x*4.46,-.25,.26,2.12,.52,2.12,"#86e8dc");
    b.shape("tube",x*4.46,-.44,.26,1.61,.54,1.61,"#6098a0");
    b.shape("box",x*1.07,.49,-3.34,1.2,.67,1.4,"#a57058");
  }
  b.shape("box",0,1.86,-3.35,.17,2.9,.18,"#906756");
  b.shape("box",0,2.84,-3.12,.12,.86,2.8,"#d67761",0,-.28);
  return b;
}

export function sailArt(b:Batch) {
  for(let side of [-1,1]) {
    for(let i=0;i<5;i++){
      const a=i/5,beta=(i+1)/5;
      const front=(t:number) => [side*(.3+t*3.6),2.91+Math.sin(t*Math.PI)*.42,-.7+t*1.3];
      const back=(t:number) => [side*(.3+t*3.6),2.88+Math.sin(t*Math.PI)*.53,-2.98+t*3.45];
      const c=i%2 ? "#fae5b6" : side<0 ? "#e48f62" : "#6fccc6";
      b.triangle(front(a),front(beta),back(a),c);
      b.triangle(back(a),front(beta),back(beta),c);
      b.triangle(back(a),front(beta),front(a),c);
      b.triangle(back(beta),front(beta),back(a),c);
    }
  }
  return b;
}
