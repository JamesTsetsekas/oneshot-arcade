import {Color3} from '@babylonjs/core/Maths/math.color.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {CreatePlane} from '@babylonjs/core/Meshes/Builders/planeBuilder.js';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial.js';
import {DynamicTexture} from '@babylonjs/core/Materials/Textures/dynamicTexture.js';
import type {Scene} from '@babylonjs/core/scene.js';
import {blocks,buildings,rand,xs,zs,market,manifest,repair,safehouse} from './district';

export function material(scene:Scene,name:string,hex:string,glow=0) {
  const m=new StandardMaterial(name,scene);
  m.diffuseColor=Color3.FromHexString(hex);
  m.specularColor=new Color3(.12,.12,.12);
  m.emissiveColor=m.diffuseColor.scale(glow);
  return m;
}

class Batch {
  p:number[]=[]; n:number[]=[]; c:number[]=[]; i:number[]=[];
  quad(a:number[],b:number[],c:number[],d:number[],normal:number[],color:Color3,shade=1){
    const k=this.p.length/3;
    this.p.push(...a,...b,...c,...d);
    for(let j=0;j<4;j++){this.n.push(...normal);this.c.push(color.r*shade,color.g*shade,color.b*shade,1);}
    this.i.push(k,k+1,k+2,k,k+2,k+3);
  }
  box(x:number,y:number,z:number,w:number,h:number,d:number,hex:string){
    const color=Color3.FromHexString(hex);
    const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2,f=z-d/2,k=z+d/2;
    this.quad([l,b,f],[r,b,f],[r,t,f],[l,t,f],[0,0,-1],color,.94);
    this.quad([r,b,k],[l,b,k],[l,t,k],[r,t,k],[0,0,1],color,1);
    this.quad([l,b,k],[l,b,f],[l,t,f],[l,t,k],[-1,0,0],color,.97);
    this.quad([r,b,f],[r,b,k],[r,t,k],[r,t,f],[1,0,0],color,.96);
    this.quad([l,t,f],[r,t,f],[r,t,k],[l,t,k],[0,1,0],color,1);
  }
  finish(name:string,scene:Scene,mat:StandardMaterial){
    if(!this.p.length)return;
    const mesh=new Mesh(name,scene),v=new VertexData();
    v.positions=this.p;v.normals=this.n;v.colors=this.c;v.indices=this.i;
    v.applyToMesh(mesh);mesh.material=mat;mesh.isPickable=false;mesh.freezeWorldMatrix();
  }
}

function sign(scene:Scene,name:string,sub:string,x:number,y:number,z:number,w:number,background='#173c3d'){
  const t=new DynamicTexture(name,{width:768,height:192},scene,true);
  const ctx=t.getContext() as unknown as CanvasRenderingContext2D;
  ctx.fillStyle=background;ctx.fillRect(0,0,768,192);
  ctx.strokeStyle='#dcc9a5';ctx.lineWidth=3;ctx.strokeRect(11,11,746,170);
  ctx.fillStyle='#fff0cf';ctx.textAlign='center';ctx.font='800 67px Arial';ctx.fillText(name,384,87,710);
  ctx.fillStyle='#dbb276';ctx.font='bold 24px Arial';ctx.fillText(sub,384,140,700);
  t.update();
  const m=new StandardMaterial(name+' ink',scene);
  m.diffuseTexture=t;m.emissiveTexture=t;m.emissiveColor=new Color3(.43,.43,.43);m.specularColor=Color3.Black();
  const plane=CreatePlane(name,{width:w,height:w/4},scene);
  plane.position.set(x,y,z);plane.material=m;plane.isPickable=false;
}

function tree(b:Batch,x:number,z:number,r:number){
  b.box(x,.18,z,2.6,.36,2.6,'#816c55');
  b.box(x,.38,z,2.32,.08,2.32,'#627050');
  b.box(x,1.6,z,.23,3.2,.23,'#796344');
  const top=3.3+r*1.1;
  for(let i=0;i<5;i++){
    const a=i*2.4+r*3, u=.6+.2*(i%3),y=top+.44*(i%3);
    const cx=x+Math.sin(a)*u, cz=z+Math.cos(a)*u, radius=.85+r*.36;
    const color=Color3.FromHexString(['#648b51','#7e9a50','#466c51','#91a859','#588653'][i]);
    for(let ring=0;ring<3;ring++)for(let slice=0;slice<7;slice++){
      const point=(lat:number,lon:number)=>{
        const v=(lat/3-.5)*Math.PI, a=lon/7*Math.PI*2;
        return [cx+Math.sin(a)*Math.cos(v)*radius,y+Math.sin(v)*radius*.91,cz+Math.cos(a)*Math.cos(v)*radius];
      };
      const theta=(slice+.5)/7*Math.PI*2, phi=(ring-1)*Math.PI/3;
      b.quad(point(ring,slice),point(ring,slice+1),point(ring+1,slice+1),point(ring+1,slice),
        [Math.sin(theta)*Math.cos(phi),Math.sin(phi),Math.cos(theta)*Math.cos(phi)],color,.91+.09*((slice*3+ring)%4)/3);
    }
  }
}

function lamp(b:Batch,x:number,z:number,side:number){
  b.box(x,.3,z,.38,.6,.38,'#42585a');
  b.box(x,2.8,z,.12,5.6,.12,'#466365');
  b.box(x+side*.62,5.5,z,1.3,.09,.11,'#466365');
  b.box(x+side*1.22,5.49,z,.42,.17,.55,'#365051');
  b.box(x+side*1.22,5.39,z,.35,.06,.47,'#f6d498');
}

export function scenery(scene:Scene){
  const city=new StandardMaterial('Sunlit clay',scene);
  city.diffuseColor=Color3.White();city.ambientColor=Color3.White();
  city.backFaceCulling=false;city.specularColor=Color3.Black();
  const random=rand(27427);
  const base=new Batch();
  base.box(0,-.43,36,322,.7,321,'#6d8278');
  for(const x of xs){
    base.box(x,-.036,36,18,.075,319,'#495457');
    for(const z of zs.slice(0,-1)) for(let i=0;i<10;i++) {
      base.box(x,.009,z+12+i*5.2,.13,.012,2.65,'#cfac71');
      base.box(x-7.55,.008,z+12+i*5.2,.09,.01,5.23,'#8b9590');
      base.box(x+7.55,.008,z+12+i*5.2,.09,.01,5.23,'#8b9590');
    }
  }
  for(const z of zs){
    base.box(0,-.031,z,319,.068,18,'#495457');
    for(const x of xs.slice(0,-1)) for(let i=0;i<10;i++){
      base.box(x+12+i*5.2,.012,z,2.7,.012,.14,'#cfac71');
      base.box(x+12+i*5.2,.011,z-7.55,5.23,.01,.09,'#8b9590');
      base.box(x+12+i*5.2,.011,z+7.55,5.23,.01,.09,'#8b9590');
    }
    for(const x of xs) for(let i=-3;i<=3;i++){
      base.box(x+i*2.1,.015,z+8.2,1.27,.015,1.4,'#bdc7b9');
      base.box(x+i*2.1,.015,z-8.2,1.27,.015,1.4,'#bdc7b9');
      base.box(x+8.2,.015,z+i*2.1,1.4,.015,1.27,'#bdc7b9');
      base.box(x-8.2,.015,z+i*2.1,1.4,.015,1.27,'#bdc7b9');
    }
  }
  base.box(0,-.28,-120,320,.64,5.1,'#b0ad91');
  base.box(0,-1,-124,320,2.7,2.1,'#869e91');
  base.box(0,.16,-123,320,.21,1.3,'#c2b79b');
  base.box(0,.88,-123.3,320,.09,.085,'#486466');
  base.box(0,.46,-123.3,320,.055,.085,'#486466');
  for(let x=-159;x<=159;x+=3) base.box(x,.56,-123.3,.065,1.02,.075,'#486466');

  for(let x=-150;x<160;x+=18) lamp(base,x,-119,1);
  for(let x=-151;x<=158;x+=6){
    base.box(x,.044,-119.65,.028,.011,3.7,'#9f9f89');
    base.box(x+1.5,.047,-121.06,2.97,.011,.031,'#aaa692');
  }
  for(const x of [-129,-57,15,87]){
    base.box(x,.025,-116.1,4.1,.013,.095,'#c4c5aa');
    base.box(x-1.98,.026,-115.44,.11,.012,1.38,'#c4c5aa');
    base.box(x+1.98,.026,-115.44,.11,.012,1.38,'#c4c5aa');
  }
  for(let x=-140;x<160;x+=12){
    base.box(x,.56,-120.6,1.8,.12,.55,'#bd8358');
    for(const off of [-.66,.66]) base.box(x+off,.3,-120.6,.09,.56,.41,'#446260');
  }
  for(const x of xs) for(const z of zs){
    for(const s of [-1,1]){
      const tx=x+s*9.75,tz=z-s*10;
      base.box(tx,1.85,tz,.09,3.7,.09,'#384e4e');
      base.box(tx,3.6,tz,.38,.75,.33,'#2d4142');
      base.box(tx,3.79,tz-s*.18,.18,.15,.04,s>0?'#df7c47':'#89c689');
    }
  }
  base.finish('Road grid and floodwall',scene,city);

  const palettes=[
    ['#d5a481','#f4d0a6','#9d604e','#416b6f'],
    ['#93aba0','#c8c7a1','#57867d','#31575e'],
    ['#d1b790','#e8d5b2','#9b7860','#4b666b'],
    ['#a3a8ad','#d8cfbb','#667e85','#48656d'],
    ['#cb9678','#f1c58d','#a85246','#3e6868'],
    ['#903f36','#daad7e','#6c3f3a','#416b70']
  ];
  for(const cell of blocks){
    const b=new Batch();
    b.box(cell.x,.032,cell.z,53.8,.14,53.8,cell.market?'#c7b695':'#a5a99a');
    for(const s of [-1,1]){
      b.box(cell.x+s*26.5,.085,cell.z,.52,.16,53.7,'#d6c7ad');
      b.box(cell.x,.085,cell.z+s*26.5,53.7,.16,.52,'#d6c7ad');
      for(let o=-18;o<=18;o+=12){
        b.box(cell.x+o,.107,cell.z+s*25, .028,.008,2.9,'#8d9587');
        b.box(cell.x+s*25,.107,cell.z+o,2.9,.008,.028,'#8d9587');
      }
      lamp(b,cell.x+s*24,cell.z+22,s);
      tree(b,cell.x+s*22,cell.z-22,random());
      if(!cell.market)tree(b,cell.x+s*22,cell.z+22,random());
    }
    for(const f of buildings.filter(f=>Math.abs(f.x-cell.x)<33&&Math.abs(f.z-cell.z)<33)){
      const r=rand(f.seed),[wall,trim,detail,glass]=palettes[f.style];
      const {x,z,w,d,h}=f;
      b.box(x,h/2,z,w,h,d,wall);
      b.box(x,.56,z,w+.22,1.12,d+.22,detail);
      b.box(x,3.04,z,w+.34,.17,d+.34,trim);
      b.box(x,h-.14,z,w+.45,.43,d+.45,trim);
      b.box(x,h+.19,z,w+.14,.26,d+.14,detail);
      b.box(x,h+.42,z,w*.55,.43,d*.52,wall);
      b.box(x+w*.13,h+.81,z-d*.13,w*.15,.42,d*.13,detail);
      if(f.style!==5&&h>14){
        b.box(x-w*.23,h+.91,z+d*.2,2.7,1.67,2.7,trim);
        b.box(x-w*.23,h+1.79,z+d*.2,3.1,.18,3.1,detail);
      }
      for(const dir of [-1,1]){
        for(let i=-w/2+2;i<=w/2-1;i+=3.08){
          for(let y=4.5;y<h-1;y+=2.72){
            const tint=r()<.15?'#b2a987':glass;
            b.box(x+i,y,z+dir*(d/2+.027),1.48,1.63,.10,trim);
            b.box(x+i,y+.06,z+dir*(d/2+.092),1.25,1.36,.05,tint);
            b.box(x+i-.28,y+.1,z+dir*(d/2+.126),.065,1.29,.041,'#8a9d95');
            if((Math.floor((i+w/2)/3)%3===0)&&f.style===0){
              b.box(x+i,y-.93,z+dir*(d/2+.42),2,.13,.91,trim);
              b.box(x+i,y-.54,z+dir*(d/2+.85),2,.08,.08,detail);
            }
          }
          b.box(x+i,1.53,z+dir*(d/2+.09),1.65,2.25,.10,trim);
          b.box(x+i,1.63,z+dir*(d/2+.15),1.39,1.97,.085,glass);
          if(Math.round(i+w/2)%3===2)b.box(x+i,2.65,z+dir*(d/2+.7),2.35,.21,1.53,detail);
        }
        for(let i=-d/2+2;i<=d/2-1;i+=3.1){
          for(let y=2;y<h-1;y+=2.72){
            b.box(x+dir*(w/2+.082),y,z+i,.17,1.57,1.27,trim);
            b.box(x+dir*(w/2+.181),y+.06,z+i,.06,1.33,1.08,r()<.12?'#afa080':glass);
          }
        }
        for(const s of [-1,1]){
          b.box(x+dir*(w/2-.22),h*.5,z+s*(d/2+.1),.6,h,.37,trim);
          b.box(x+dir*(w/2+.1),h*.5,z+s*(d/2-.25),.37,h,.6,trim);
        }
      }
    }
    if(cell.market){
      b.box(cell.x,.115,-89,47,.055,12,'#c9ab83');
      for(let x=15;x<=59;x+=3.5) {
        b.box(x,.146,-89,.038,.011,11.8,'#b79b78');
        b.box(x,.149,-94.2,1.08,.013,.6,'#a98d70');
      }
      for(let i=0;i<3;i++){
        const x=20+i*14;
        b.box(x,2.43,-90.8,.095,4.86,.09,'#5d6652');
        b.box(x+.51,4.21,-90.8,.94,.99,.042,['#b05241','#547d77','#a46d42'][i]);
        b.box(x+.52,4.42,-90.83,.61,.08,.024,'#e6d2a1');
        b.box(x+.47,4.13,-90.83,.53,.048,.024,'#e6d2a1');
      }
      for(let i=0;i<7;i++){
        const x=cell.x-20+i*6.7,z=-84+(i%2)*4,p=['#bd5848','#ca9755','#477e79','#ac6659'][i%4];
        for(const dx of [-1.7,1.7]) for(const dz of [-1.11,1.11]) b.box(x+dx,1.43,z+dz,.09,2.86,.09,'#625a46');
        b.box(x,1.03,z,3.4,.15,1.65,'#ab744e');
        for(let j=0;j<7;j++) b.box(x-1.66+j*.55,2.83,z,.56,.105,2.7,j%2?'#edd3a5':p);
        b.box(x,2.66,z-1.35,3.89,.23,.11,p);
        for(let j=0;j<4;j++) b.box(x-1.29+j*.83,1.2,z,.38,.23,.4,['#dbad54','#a4ad5f','#b46c49','#e2bd73'][j]);
      }
      sign(scene,'TIDE MARKET','S O U T H   Q U A Y',36,6.45,-70.08,20);
    }
    b.finish('Block '+cell.i+'/'+cell.j,scene,city);
  }

  const port=new Batch();
  for(const x of [91,105,121,152]){
    const z=-130-(x%3)*3;
    port.box(x,-.5,z,11,1.1,20,'#999788');
    for(let i=0;i<3;i++) port.box(x,1.35+i*2.46,z-4,8.9,2.25,2.55,['#b8684c','#729188','#9e9c62'][(i+x)%3]);
  }
  for(const x of [104,145]){
    const z=-136;
    for(const dz of [-1.55,1.55]) for(const dx of [-1.8,1.8]) port.box(x+dx,11.3,z+dz,.45,22.5,.45,'#a75e43');
    for(let y=3;y<24;y+=3) port.box(x,y,z,4.38,.34,3.52,'#bd7751');
    port.box(x,23.2,z-3.85,2.1,.44,19.6,'#d48b53');
    port.box(x,21.6,z-3.85,2.1,.28,19.6,'#a96645');
    for(let d=-12;d<6;d+=2.7) port.box(x,22.5,z+d,.47,1.83,.25,'#d48b53');
    port.box(x,17.4,z-11,.064,8.8,.064,'#5b6660');
    port.box(x,13,z-11,1.7,.27,.75,'#88593f');
  }
  // The elevated tram ties the skyline together and acts as a street landmark.
  port.box(0,8.8,36,317,.9,4.5,'#a9957a');
  port.box(0,9.29,36,317,.21,4.87,'#c8b69a');
  for(const s of [-1,1]) port.box(0,9.62,36+s*1.4,317,.11,.1,'#567775');
  for(let x=-154;x<158;x+=18){
    if(xs.some(r=>Math.abs(r-x)<6)) continue;
    port.box(x,4.35,36,1.16,8.7,2.85,'#9b9c85');
    port.box(x,8.15,36,2.7,1.19,4.28,'#ad9f85');
  }
  const hub=-91;
  for(let i=0;i<3;i++){
    const x=hub-i*11;
    port.box(x,10.47,36,10.6,2.05,2.62,'#3d716e');
    port.box(x,11.49,36,10.5,.22,2.36,'#dcd0ad');
    for(let j=-4;j<=4;j+=2) for(const s of [-1,1])
      port.box(x+j,10.8,36+s*1.32,1.59,.76,.04,'#9cbab1');
  }
  // Harbor water, docks, and outer breakwater.
  port.box(0,-2.05,-402,2200,.2,559,'#588f90');
  for(let i=0;i<15;i++){
    const x=237+i*10.3,z=-259-Math.sin(i*.6)*20;
    port.box(x,-1.06,z,15.1,1.74,28,'#6e9290');
    port.box(x,1+(i%3)*.43,z+2,7,4+(i%4)*1.45,13,'#819d94');
  }
    port.box(182,-1.28,-209,26,1.7,7,'#577c7e');
    port.box(181,.21,-209,21,1.28,6.4,'#c2c4a9');
    port.box(177,1.22,-209,9,1.18,4.6,'#d2c7a9');
    port.box(181,1.41,-209,1.3,.47,4.7,'#58777a');
    port.box(175,2.62,-209,.13,2.9,.14,'#839a91');
  for(let i=0;i<470;i++){
    const x=random()*1150-575,z=-128-random()*405;
    port.box(x,-1.942,z,1+random()*15,.011,.095+random()*.3,['#639d9b','#6fa8a2','#76a8a3','#4b8587'][i%4]);
  }
  for(let i=0;i<28;i++) port.box(-440+i*19,-1.4,-305-i*.92,19.8,1.75,3.7,'#8b978b');
  port.box(-98,-1.15,-155,38,2.05,8,'#496e70');
  port.box(-101,.22,-155,25,1.1,7.6,'#e1d1b0');
  port.box(-105,1.5,-155,14,1.55,5,'#ded0af');
  for(let i=0;i<8;i++) port.box(-114+i*2,1.51,-152.45,1.55,.72,.08,'#55797a');
  port.box(-102,3,-155,.19,3,.18,'#c1b695');
  port.finish('Harbor and viaduct',scene,city);
  sign(scene,'VEY DISPATCH','C O U R I E R S   /   0 1',safehouse.x-5,3.95,-97,9);
  sign(scene,'DOCK SERVICE','R E P A I R   /   S U P P L Y',repair.x-5,3.95,-96,10);
  sign(scene,'PORT AUTHORITY','F O U N D R Y   R O W   /   G A T E   4',manifest.x-5,4.0,-26,12,'#633f36');
  const decor=new Batch();
  for(const p of [market,manifest,repair,safehouse]){
    decor.box(p.x,1.0,p.z+1.24,.9,2,1.15,'#476668');
    decor.box(p.x,1.55,p.z+.65,.63,.34,.09,'#a9cdb1');
    decor.box(p.x,.84,p.z+.64,.27,.087,.08,'#d3ad72');
  }
  decor.finish('Terminals',scene,city);
}



