import * as T from 'three';
import { BASES, BRUSH, dist, ISLAND, laneDistance, LANES, onIsland, ROCKS, toward, v } from './content.ts';
import type { Vec } from './content.ts';

export const SEA='#101f36';
export const TEAL='#79f0db';
export const RED='#ff8a71';
export const GOLD='#efc477';
export const TEAM=[TEAL,RED];
export function rng(seed:number) {
  return () => {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
}
export const material=(color:T.ColorRepresentation,metalness=.06,roughness=.83)=>
  new T.MeshStandardMaterial({color,metalness,roughness,flatShading:true});
const proto={
  box:new T.BoxGeometry(1,1,1),
  gem:new T.OctahedronGeometry(.72,0),
  rock:new T.DodecahedronGeometry(.63,0),
  sphere:new T.IcosahedronGeometry(.66,1),
  hex:new T.CylinderGeometry(.5,.5,1,6),
  cone:new T.ConeGeometry(.5,1,5),
  ring:new T.TorusGeometry(.5,.045,5,32),
  diamond:new T.CylinderGeometry(.5,.5,1,4)
};
export type Form=keyof typeof proto;
const palette=new Map<string,T.Material>();
export function sharedMat(color:string){
  if(!palette.has(color)) palette.set(color,color[0]==='!'?new T.MeshBasicMaterial({color:color.slice(1)}):material(color));
  return palette.get(color)!;
}
export function piece(g:T.Object3D,form:Form,color:string,x:number,y:number,z:number,sx:number,sy:number,sz:number,yaw=0,roll=0) {
  const mesh=new T.Mesh(proto[form],sharedMat(color));
  mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);mesh.rotation.set(0,yaw,roll);g.add(mesh);
  return mesh;
}
function terrainMap() {
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=512;
  const ctx=canvas.getContext('2d')!,rand=rng(67);
  ctx.fillStyle='#ddd9ca';ctx.fillRect(0,0,512,512);
  for(let i=0;i<22000;i++){
    const tone=155+Math.floor(rand()*90);
    ctx.fillStyle='rgba('+tone+','+tone+','+tone+','+(rand()*.48)+')';
    ctx.fillRect(rand()*512,rand()*512,rand()*5+.3,rand()*3+.3);
  }
  for(let i=0;i<60;i++){
    ctx.strokeStyle=i%3?'#c6c2b7':'#efebe1';ctx.lineWidth=rand()*1.6+.3;
    const x=rand()*512,y=rand()*512;
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+14*rand(),y+8*rand());ctx.lineTo(x+26*rand(),y+16*rand());ctx.stroke();
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=8;
  return map;
}
function polygon(poly:Vec[],height:number,mat:T.Material) {
  const shape=new T.Shape();
  poly.forEach((p,i)=>i===0?shape.moveTo(p.x,-p.z):shape.lineTo(p.x,-p.z));
  shape.closePath();
  const geometry=new T.ShapeGeometry(shape),pos=geometry.getAttribute('position'),uv=geometry.getAttribute('uv');
  for(let i=0;i<pos.count;i++) uv.setXY(i,pos.getX(i)/6,pos.getY(i)/6);
  geometry.rotateX(-Math.PI/2);
  const surface=new T.Mesh(geometry,mat);surface.position.y=height;return surface;
}
function makeRibbon(scene:T.Scene,path:Vec[],width:number,height:number,mat:T.Material) {
  const left:Vec[]=[],right:Vec[]=[];
  path.forEach((p,i)=>{
    const a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)],len=dist(a,b);
    const off=width*(i%3===1?.88:1);
    left.push(v(p.x-(b.z-a.z)*off/len,p.z+(b.x-a.x)*off/len));
    right.push(v(p.x+(b.z-a.z)*off/len,p.z-(b.x-a.x)*off/len));
  });
  scene.add(polygon([...left,...right.reverse()],height,mat));
}
function cliffs(scene:T.Scene,shape:Vec[],height:number,depth:number,seed:number) {
  const rand=rng(seed), layers=[0,.14,.33,.58,1], colors=['#687979','#46586b','#334759','#223148'];
  const rings=layers.map((f,j)=>shape.map(p=>{
    const scale=j===0?1:1-f*.36;
    const center=shape.reduce((o,b)=>v(o.x+b.x/shape.length,o.z+b.z/shape.length),v(0,0));
    return new T.Vector3(center.x+(p.x-center.x)*scale+(j?rand()*2-1:0),height-f*depth,center.z+(p.z-center.z)*scale+(j?rand()*2-1:0));
  }));
  const xyz:number[]=[], tint:number[]=[];
  for(let j=1;j<rings.length;j++) for(let i=0;i<shape.length;i++){
    const k=(i+1)%shape.length,a=rings[j-1][i],b=rings[j-1][k],c=rings[j][k],d=rings[j][i];
    for(const triangle of [[a,b,c],[a,c,d]]){
      const color=new T.Color(colors[j-1]).multiplyScalar(.78+rand()*.44);
      for(const p of triangle){xyz.push(p.x,p.y,p.z);tint.push(color.r,color.g,color.b);}
    }
  }
  const sides=new T.BufferGeometry();
  sides.setAttribute('position',new T.Float32BufferAttribute(xyz,3));sides.setAttribute('color',new T.Float32BufferAttribute(tint,3));sides.computeVertexNormals();
  scene.add(new T.Mesh(sides,new T.MeshStandardMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide})));
}
type Instance={k:Form;c:string;x:number;y:number;z:number;sx:number;sy:number;sz:number;rot:number};
export function buildWorld(scene:T.Scene) {
  const rand=rng(27186),map=terrainMap();
  const moss=new T.MeshStandardMaterial({color:'#52695e',map,roughness:.96});
  const paving=new T.MeshStandardMaterial({color:'#e8d6ae',map,roughness:.93});
  const skirt=new T.MeshStandardMaterial({color:'#857c67',map,roughness:.93});
  const stone=new T.MeshStandardMaterial({color:'#a4a8a0',map,roughness:.93});
  scene.add(polygon(ISLAND,0,moss));cliffs(scene,ISLAND,0,22,72);
  LANES.forEach(path=>{
    makeRibbon(scene,path,5.5,.023,skirt);
    makeRibbon(scene,path,4.72,.045,paving);
  });
  const river=[v(-8,-29),v(-6,-18),v(-1,-7),v(1,4),v(6,15),v(12,29)];
  const riverBed=new T.MeshStandardMaterial({color:'#3d7778',map,metalness:.25,roughness:.55});
  makeRibbon(scene,river,4.7,.065,stone);
  makeRibbon(scene,river,3.95,.083,riverBed);
  for(const side of [-1,1]){
    const bends=[v(side*42,0),v(side*30,1),v(side*16,0),v(0,0)];
    makeRibbon(scene,bends,2.15,.045,stone);
  }
  const instances=new Map<string,Instance[]>();
  const put=(k:Form,c:string,x:number,y:number,z:number,sx:number,sy:number,sz:number,rot=0)=>{
    const key=k+c, list=instances.get(key)??[];
    list.push({k,c,x,y,z,sx,sy,sz,rot});instances.set(key,list);
  };
  const stoneColors=['#b4a98e','#c6bda3','#b5a78a','#d9c9a5','#a89b7a','#daceb3'];
  for(const path of LANES) for(let s=1;s<path.length;s++){
    const a=path[s-1],b=path[s],d=dist(a,b),theta=Math.atan2(b.x-a.x,b.z-a.z);
    for(let u=.8;u<d-.55;u+=1.65){
      const mid=toward(a,b,u);
      for(const side of [-1,1]){
        const p=v(mid.x+Math.cos(theta)*side*(3.9+rand()*.18),mid.z-Math.sin(theta)*side*(3.9+rand()*.18));
        put('box',stoneColors[(u*3|0)%stoneColors.length],p.x,.08,p.z,.95+rand()*.44,.14,1.2+rand()*.29,theta+rand()*.08);
      }
      if(rand()<.64){
        const p=v(mid.x+Math.cos(theta)*(rand()*4-2),mid.z-Math.sin(theta)*(rand()*5-2.5));
        put('box',stoneColors[(rand()*stoneColors.length)|0],p.x,.054,p.z,.8+rand()*2.3,.032,1.15,theta+.03);
      }
      if(Math.floor(u)%6===2){
        const p=v(mid.x+Math.cos(theta)*4.62,mid.z-Math.sin(theta)*4.62);
        put('box','#62686b',p.x,.28,p.z,.64,.54,.64,theta);
        put('box','#cab789',p.x,.59,p.z,.65,.19,.65,theta);
        put('ring','#a78357',p.x,.79,p.z,.67,.67,.67,theta);
      }
    }
  }
  for(const center of BASES){
    const team=center.x<0?0:1;
    put('hex','#6f777a',center.x,.21,0,17,.39,16,Math.PI/6);
    put('hex','#c9bca0',center.x,.32,0,15.6,.28,14.8,Math.PI/6);
    put('hex','#8c8d7c',center.x,.46,0,11.7,.08,11.7,Math.PI/6);
    const ring=piece(scene,'ring','#c8a76f',center.x,.51,0,11.2,11.2,11.2);ring.rotation.x=-Math.PI/2;
    const inner=piece(scene,'ring','!'+TEAM[team],center.x,.53,0,9.6,9.6,9.6);inner.rotation.x=-Math.PI/2;
    for(let i=0;i<8;i++){
      const q=i*Math.PI/4,x=center.x+6.3*Math.cos(q),z=6.3*Math.sin(q);
      put('hex','#b5a27b',x,.68,z,1.5,.43,1.5);
      put('box','#6b7377',x,1.13,z,.58,1.02,.58,q);
      put('gem','!'+TEAM[team],x,1.98,z,.53,1.14,.53,q);
    }
  }
  for(const p of [v(0,0),v(-5,-16),v(7,17)]){
    const big=p.x===0,k=big?11.5:6.4;
    put('hex','#354d56',p.x,.13,p.z,k,.27,k);
    put('hex','#a7aa95',p.x,.27,p.z,k*.92,.15,k*.92);
    put('hex','#47515d',p.x,.36,p.z,k*.73,.09,k*.73);
    const circle=piece(scene,'ring',big?'#dc85c4':'#d2ad71',p.x,.43,p.z,k*.53,k*.53,k*.53);
    circle.rotation.x=-Math.PI/2;
    for(let i=0;i<8;i++){
      const r=i*Math.PI/4;
      put('gem','#cc7ca8',p.x+Math.sin(r)*k*.43,.52,p.z+Math.cos(r)*k*.43,.45,big?1.1:.52,.45,r);
    }
  }
  for(const b of ROCKS) {
    for(let i=0;i<8;i++){
      const r=rand()*Math.PI*2,d=rand()*b.r*.79,x=b.p.x+Math.cos(r)*d,z=b.p.z+Math.sin(r)*d;
      put('rock',i%2?'#88908a':'#667b81',x,.67,z,1.5+rand()*2.2,2.5+rand()*2.6,1.7+rand()*2,r);
      if(i%3===0) put('gem','#bf79a9',x,1.8+rand(),z,1,1.8+rand()*1.6,1,r);
    }
  }
  const leaf=['#346653','#41785d','#5b8b64','#758c60','#245753','#478881'];
  for(let i=0;i<310;i++){
    const p=v(rand()*124-62,rand()*73-36.5);
    const path=laneDistance(p);
    if(!onIsland(p)||path<5.9||BASES.some(b=>dist(p,b)<9)||Math.abs(p.x-p.z*.24)<8||
      Math.abs(p.z)<3.4||BRUSH.some(b=>dist(p,b)<3.7)) continue;
    const h=1.8+rand()*3.9,w=.8+rand()*1.28,angle=rand()*6.28;
    put('rock','#354f51',p.x,.38,p.z,w*1.4,.65,w*1.5,angle);
    put('hex','#6c6553',p.x,h*.28,p.z,.4,h*.65,.4,angle);
    put('cone',leaf[i%leaf.length],p.x,h*.77,p.z,w*2.5,h*.93,w*2.5,angle);
    put('cone',leaf[(i+2)%leaf.length],p.x,h*1.02,p.z,w*1.68,h*.75,w*1.68,angle+.23);
    if(i%5===0) put('gem','#e29b98',p.x+.8,.45,p.z-.6,.47,1.69,.53,angle);
  }
  for(const p of BRUSH){
    put('hex','#335547',p.x,.04,p.z,7.15,.1,7.15,Math.PI/6);
    for(let i=0;i<32;i++){
      const a=rand()*6.28,r=Math.sqrt(rand())*3.45,h=.65+rand()*1.52;
      put('cone',leaf[i%leaf.length],p.x+Math.sin(a)*r,h*.53,p.z+Math.cos(a)*r,.66,h,.55,a);
      if(i%6===0) put('gem','#f4b395',p.x+Math.sin(a)*r,h*.82,p.z+Math.cos(a)*r,.38,.46,.38,a);
    }
  }
  for(let i=0;i<720;i++){
    const p=v(rand()*121-61,rand()*72-35.5);
    if(!onIsland(p)||laneDistance(p)<5.25||BASES.some(b=>dist(p,b)<9.5)||Math.abs(p.x-p.z*.2)<5.6) continue;
    const a=rand()*6.28;
    if(i%5===0) {
      put('rock','#798275',p.x,.12,p.z,.42+rand()*.65,.22+rand()*.34,.47+rand()*.41,a);
    } else {
      const n=i%4===0?3:2;
      for(let j=0;j<n;j++){
        const x=p.x+rand()*.65,z=p.z+rand()*.62,h=.21+rand()*.5;
        put('cone',leaf[(i+j)%leaf.length],x,h*.48,z,.17+rand()*.19,h,.16,a+j*.4);
        if(i%16===0&&j===0) put('gem',i%3?'#d8988d':'#b4a3c5',x,h*.9,z,.28,.31,.28,a);
      }
    }
  }
  for(let i=0;i<ISLAND.length;i++){
    const a=ISLAND[i],b=ISLAND[(i+1)%ISLAND.length];
    for(let k=1;k<4;k++){
      const p=toward(a,b,dist(a,b)*k/4), size=.9+rand()*1.8;
      if(laneDistance(p)<3) continue;
      put('rock',i%3?'#74817d':'#9b9a87',p.x,0,p.z,size*1.7,size*1.25,size*1.35,rand()*4);
      if(i%3===0) put('gem','#c986a6',p.x,.5,p.z,size*.43,size*1.1,size*.55,i+k);
    }
  }
  for(const [edge,k] of [[13,.32],[15,.42],[17,.56]]){
    const a=ISLAND[edge],b=ISLAND[(edge+1)%ISLAND.length],p=toward(a,b,dist(a,b)*k);
    put('rock','#677f83',p.x,-.05,p.z,2.5,.8,2.15,k);
    for(let i=0;i<6;i++){
      const w=(i-2.5)*.27, height=9+rand()*7;
      const points=[p.x+w,.11,p.z+.1,p.x+w+.19,.11,p.z+.1,p.x+w+.47,-height,p.z+.8,p.x+w+.06,-height,p.z+.8];
      const mesh=new T.BufferGeometry();
      mesh.setAttribute('position',new T.Float32BufferAttribute(points,3));mesh.setIndex([0,1,2,0,2,3]);
      scene.add(new T.Mesh(mesh,new T.MeshBasicMaterial({color:i%2?'#78c0c8':'#acd9df',transparent:true,opacity:i%2?.28:.42,side:T.DoubleSide,depthWrite:false})));
    }
  }
  for(let i=0;i<17;i++){
    const x=rand()*200-100,z=(rand()<.5?-1:1)*(37+rand()*65);
    const size=2+rand()*7,y=-8-rand()*15;
    const island=Array.from({length:6},(_,j)=>v(x+Math.cos(j*Math.PI/3)*size*(.75+rand()*.4),z+Math.sin(j*Math.PI/3)*size*.65));
    scene.add(polygon(island,y,moss));cliffs(scene,island,y,5+rand()*10,413+i);
    for(let j=0;j<4;j++) put('gem',j%2?'#7e7199':'#596a85',x+rand()*3,y,z+rand()*3,1,2+rand()*3,1,i);
  }
  const dummy=new T.Object3D();
  for(const list of instances.values()){
    const batch=new T.InstancedMesh(proto[list[0].k],sharedMat(list[0].c),list.length);
    list.forEach((o,i)=>{
      dummy.position.set(o.x,o.y,o.z);dummy.rotation.set(0,o.rot,0);dummy.scale.set(o.sx,o.sy,o.sz);
      dummy.updateMatrix();batch.setMatrixAt(i,dummy.matrix);
    });
    batch.computeBoundingSphere();scene.add(batch);
  }
}

