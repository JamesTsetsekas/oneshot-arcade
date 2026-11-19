import * as T from 'three';
import {Batches, models, part, seedRandom} from './art.ts';
import {clamp, dist2, getDef} from './data.ts';
import type {Faction, Point, Role} from './data.ts';
import type {MatchEvent, Simulation} from './simulation.ts';
import {BRUSH, CROSSINGS, DEPTH, fault, height, MAIN, NATURAL, ROCKS, WATCH, WIDTH} from './world.ts';

export const ALLY='#bce795', ENEMY='#f189b7';
const ORE='#74e2d1', FLUX='#c0a9fa';
type Vfx={ev:MatchEvent; t:number; ttl:number};
type WPos=Point&{y?:number};
const material=(color:number)=>new T.MeshStandardMaterial({color,roughness:1,flatShading:true});
const TAU=2*Math.PI;
const canvas=(w:number,h:number)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};

function paintSurface(){
  const texture=canvas(1800,1440),ctx=texture.getContext('2d')!,rand=seedRandom(217);
  const ox=(x:number)=>(x+WIDTH/2)*15, oy=(z:number)=>(z+DEPTH/2)*15;
  const pixels=ctx.createImageData(texture.width,texture.height);
  for(let z=0;z<texture.height;z++)for(let x=0;x<texture.width;x++){
    const i=(z*texture.width+x)*4;
    const a=Math.sin(x*.009+Math.sin(z*.008)*1.5)+Math.cos(z*.021+x*.007)+Math.sin(x*.046-z*.028)*.39+Math.cos(z*.08+x*.057)*.12;
    const grain=rand()*8-4,sh=a*4+grain;
    pixels.data[i]=87+sh*1.5;pixels.data[i+1]=96+sh;pixels.data[i+2]=86+sh*.77;pixels.data[i+3]=255;
  }
  ctx.putImageData(pixels,0,0);
  const path=(points:number[][],stroke:string,width:number)=>{
    ctx.beginPath();points.forEach(([x,z],i)=>i?ctx.lineTo(ox(x),oy(z)):ctx.moveTo(ox(x),oy(z)));
    ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke();
  };
  for(const side of [1,-1]){
    for(const c of CROSSINGS){
      const a=c*side;
      const track=[[-58*side,(a+12*side)],[-39*side,(a+2*side)],[-25*side,(a+4*side)],[-14*side,a],[-5*side,a]];
      path(track,'#ada08327',94);path(track,'#bdb59821',46);path(track,'#1c242321',2);
    }
  }
  for(let i=0;i<8400;i++){
    const x=rand()*1800,z=rand()*1440,r=rand();
    ctx.fillStyle=r<.4?'#1c272329':r<.62?'#ddd0a72a':'#3f4b4237';
    ctx.fillRect(x,z,1+rand()*7,1+rand()*3);
  }
  for(let i=0;i<148;i++){
    const x=rand()*WIDTH-WIDTH/2,z=rand()*DEPTH-DEPTH/2,n=rand()*2+.7;
    const points=[[x,z],[x+n*.58,z+.24],[x+n*.76,z-.37],[x+n,z-.61]];
    path(points,'#1c282b46',1.8);
  }
  for(const [i,p] of MAIN.entries()){
    const x=ox(p.x),z=oy(p.z),r=15*6.7;
    const grad=ctx.createRadialGradient(x,z,5,x,z,r*1.62);
    grad.addColorStop(0,'#101e1e90');grad.addColorStop(.72,'#2b36316e');grad.addColorStop(1,'#2c373100');
    ctx.fillStyle=grad;ctx.fillRect(x-r*1.62,z-r*1.62,r*3.24,r*3.24);
    ctx.lineWidth=2.2;ctx.strokeStyle='#dbbc855e';
    ctx.beginPath();
    for(let j=0;j<8;j++){const a=j*TAU/8+.39;const X=x+r*Math.cos(a),Y=z+r*Math.sin(a);if(j)ctx.lineTo(X,Y);else ctx.moveTo(X,Y)}
    ctx.closePath();ctx.stroke();
    for(let j=0;j<8;j++){
      const a=j*TAU/8+.39;ctx.save();ctx.translate(x+r*Math.cos(a),z+r*Math.sin(a));ctx.rotate(a);
      ctx.fillStyle='#dbc38f85';ctx.fillRect(-13,-1,25,2);ctx.fillRect(-2,-5,4,10);ctx.restore();
    }
    ctx.textAlign='center';ctx.font='bold 17px monospace';ctx.fillStyle='#d4b9887a';
    ctx.fillText(i?'RELAY / B':'RELAY / A',x,z+80);
  }
  for(const p of NATURAL){
    const x=ox(p.x),z=oy(p.z);
    ctx.setLineDash([7,8]);ctx.strokeStyle='#c4d2a380';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,z,53,0,TAU);ctx.stroke();ctx.setLineDash([]);
    ctx.font='bold 15px monospace';ctx.textAlign='center';ctx.fillStyle='#cad9ae8a';ctx.fillText('EXPANSION',x,z+5);
  }
  const map=new T.CanvasTexture(texture);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
  return map;
}

function addTerrain(scene:T.Scene){
  const topMap=paintSurface(),surface=new T.MeshStandardMaterial({map:topMap,roughness:1,side:T.DoubleSide});
  const outerShelf=new T.Mesh(new T.PlaneGeometry(WIDTH+66,DEPTH+66),material(0x344442));
  outerShelf.rotation.x=-Math.PI/2;outerShelf.position.y=-4.65;scene.add(outerShelf);
  const bottom=new T.Mesh(new T.PlaneGeometry(WIDTH+7,DEPTH+7),material(0x152624));
  bottom.rotation.x=-Math.PI/2;bottom.position.y=-4.4;scene.add(bottom);
  const rim=(z:number,side:number)=>fault(z)+side*(4.2+Math.sin(z*1.45)*.19+Math.cos(z*.53)*.23);
  const vertices:number[]=[],uv:number[]=[],wall:number[]=[],river:number[]=[];
  const push=(arr:number[],...points:number[][])=>points.forEach(p=>arr.push(...p));
  const flat=(p:number[])=>{vertices.push(...p);uv.push(p[0]/WIDTH+.5,.5-p[2]/DEPTH)};
  for(let z=-DEPTH/2;z<DEPTH/2;z++){
    for(const side of [-1,1]){
      const a=rim(z,side),b=rim(z+1,side),outer=side*WIDTH/2;
      for(const p of [[a,0,z],[outer,0,z],[outer,0,z+1],[a,0,z],[outer,0,z+1],[b,0,z+1]])flat(p);
      push(wall,[a,0,z],[b,0,z+1],[b+side*(-.58),-4.1,z+1],[a,0,z],[b+side*(-.58),-4.1,z+1],[a+side*(-.58),-4.1,z]);
    }
    const f=fault(z)*.73+Math.sin(z*.19)*1.03,g=fault(z+1)*.73+Math.sin((z+1)*.19)*1.03;
    const w=1.28+Math.sin(z*.31)*.64,u=1.28+Math.sin((z+1)*.31)*.64;
    push(river,[f-w,-4.29,z],[f+w,-4.29,z],[g+u,-4.29,z+1],[f-w,-4.29,z],[g+u,-4.29,z+1],[g-u,-4.29,z+1]);
  }
  const geo=(raw:number[],tex?:number[])=>{
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(raw,3));
    if(tex)g.setAttribute('uv',new T.Float32BufferAttribute(tex,2));
    g.computeVertexNormals();return g;
  };
  scene.add(new T.Mesh(geo(vertices,uv),surface));
  scene.add(new T.Mesh(geo(wall),new T.MeshStandardMaterial({color:0x344b49,roughness:1,side:T.DoubleSide,flatShading:true})));
  const water=new T.MeshBasicMaterial({color:0x31897f,side:T.DoubleSide,transparent:true,opacity:.78});
  scene.add(new T.Mesh(geo(river),water));
  const rand=seedRandom(932), batches=new Batches(scene,3900);
  const stone=[0x303d3e,0x424f4f,0x536260,0x68716a];
  for(let i=0;i<235;i++){
    const vertical=i%2===0, sign=i%3===0?-1:1;
    const x=vertical?sign*(60+rand()*10):rand()*120-60;
    const z=vertical?rand()*116-58:sign*(48+rand()*9);
    const r=.65+rand()*3.8;
    batches.add(part('orb',stone[i%4],x,-3.55+rand()*1.9,z,r*1.31,r*1.05,r,rand()*TAU));
  }
  for(let i=0;i<170;i++){
    const z=rand()*96-48, x=fault(z)*.73+Math.sin(z*.19)*1.03+(rand()-.5)*1.65;
    batches.add(part('box',i%4===0?0x5dc0aa:0x3da397,x,-4.255,z,.021+(i%5)*.013,.018,.14+rand()*1.49,Math.sin(z*.112)*.15,true));
  }
  for(let i=0;i<760;i++){
    const z=rand()*96-48,side=rand()<.5?-1:1,x=rim(z,side)+(rand()-.62)*2.6;
    const y=-rand()*3.7,scale=.4+rand()*1.05;
    batches.add(part('orb',stone[i%4],x,y,z,scale,scale*(.55+rand()*1.2),scale*1.35,rand()*TAU));
    if(i%7===0)batches.add(part('gem',0x56c1ac,x+side*-.45,y+.11,z,.17,.53+rand()*.57,.25,rand()*TAU,true,rand()*.4));
  }
  for(const [i,c] of CROSSINGS.entries()){
    const width=c===0?11.7:8.8,h=fault(c);
    batches.add(part('box',0x202f31,h,-.58,c,12,1,width,0));
    batches.add(part('box',i===1?0x5f6c60:0x7c7e6c,h,-.12,c,11.85,.28,width-.32));
    for(let j=-5;j<=5;j++){
      batches.add(part('box',0x35443f,h+j*1.035,.025,c,.05,.034,width-.55));
      if(j%2===0)for(const s of [-1,1])batches.add(part('box',0x94c497,h+j*1.035,.079,c+s*(width/2-.33),.45,.092,.14,0,true));
    }
    for(const s of [-1,1]){
      const z=c+s*(width/2-.17);
      batches.add(part('box',0x374845,h,.11,z,12,.22,.27));
      for(const x of [-5.4,-3.7,3.7,5.4]){
        batches.add(part('box',0x293938,h+x,.28,z,.34,.52,.34));
        batches.add(part('box',0xd6bb83,h+x,.56,z,.22,.06,.22,0,true));
      }
    }
  }
  for(const r of ROCKS){
    for(let i=0;i<34;i++){
      const a=rand()*TAU, d=Math.sqrt(rand()),x=r.x+Math.cos(a)*r.rx*d,z=r.z+Math.sin(a)*r.rz*d,s=1.32+rand()*2.16;
      const h=.46+(1-d)*2.9+rand()*.45;
      batches.add(part(i%3?'orb':'taper',stone[i%4],x,h*.33-.18,z,s,h*1.45,s*.84,rand()*TAU,false,rand()*.32));
    }
  }
  for(const patch of BRUSH){
    for(let i=0;i<30;i++){
      const a=rand()*TAU,r=Math.sqrt(rand()),x=patch.x+Math.cos(a)*patch.rx*r,z=patch.z+Math.sin(a)*patch.rz*r;
      const size=.92+rand()*1.5;
      batches.add(part('cone',i%2?0x4b6351:0x627d62,x,size*.32,z,.62,size,.41,rand()*TAU,false,.31));
    }
  }
  for(let i=0;i<1420;i++){
    const x=rand()*WIDTH-WIDTH/2,z=rand()*DEPTH-DEPTH/2;
    if(Math.abs(x-fault(z))<4.6||MAIN.some(p=>dist2(p,{x,z})<94))continue;
    const r=.11+rand()*.43;
    batches.add(part('orb',stone[i%4],x,r*.12,z,r*1.35,r*.55,r,rand()*TAU));
    if(i%6===0)batches.add(part('cone',0x7c876b,x+.25,.19,z,.14,.43,.25,rand()*TAU,false,.31));
  }
  for(const w of WATCH){
    batches.add(part('drum',0x354841,w.x,.13,w.z,4.12,.28,4.12));
    batches.add(part('drum',0x6e8877,w.x,.28,w.z,2.22,.18,2.22));
    batches.add(part('taper',0x273c3a,w.x,1.09,w.z,1.08,1.43,1.08));
    batches.add(part('gem',0xa9deb1,w.x,2.39,w.z,.54,.95,.54,.3,true));
  }
  batches.flush();
}

function meshRing(color:string){
  const mat=new T.MeshBasicMaterial({color,side:T.DoubleSide,transparent:true,opacity:.82,depthWrite:false});
  const mesh=new T.Mesh(new T.RingGeometry(.93,1,44),mat);
  mesh.rotation.x=-Math.PI/2;mesh.position.y=.057;return mesh;
}
function shadowTexture(){
  const c=canvas(64,64),ctx=c.getContext('2d')!,g=ctx.createRadialGradient(32,32,0,32,32,32);
  g.addColorStop(0,'rgba(0,0,0,.55)');g.addColorStop(.63,'rgba(0,0,0,.35)');g.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=g;ctx.fillRect(0,0,64,64);return new T.CanvasTexture(c);
}
export class Battlefield {
  gl:T.WebGLRenderer;
  camera=new T.PerspectiveCamera(45,1,.1,300);
  scene=new T.Scene();
  models=new Batches(this.scene,2000);
  deposits=new Batches(this.scene,700);
  canvas2d:HTMLCanvasElement;
  pen:CanvasRenderingContext2D;
  root=new T.Object3D();
  width=1;height=1;
  target={x:-30.5,z:20.8};
  focus={...this.target};
  zoom=34;
  elevation=34;
  dt=0;elapsed=0;
  vfx:Vfx[]=[];
  showDebug=false;
  reduced=false;
  preview?:{point:Point;radius:number;valid:boolean};
  picker=new T.Raycaster();
  plane=new T.Plane(new T.Vector3(0,1,0),0);
  vec=new T.Vector3();
  positions=new Map<number,{x:number;z:number;angle:number}>();
  rings=new Map<number,T.Mesh<T.RingGeometry,T.MeshBasicMaterial>>();
  marker=meshRing('#d9f4ad');
  fog=canvas(360,288);
  fogMap=new T.CanvasTexture(this.fog);
  fogLayer:T.Mesh;
  shadow:T.InstancedMesh;
  lastFog=-1;lastModels=-1;
  ghost=false;
  constructor(public host:HTMLElement,public sim:Simulation){
    const main=canvas(1,1);
    const context=main.getContext('webgl2',{antialias:true,powerPreference:'high-performance',alpha:false});
    if(!context)throw Error('WebGL 2 is unavailable. Enable graphics acceleration in Chrome or Edge and reload.');
    this.gl=new T.WebGLRenderer({canvas:main,context,antialias:true,powerPreference:'high-performance'});
    this.gl.setClearColor(0x0d1618);
    this.gl.outputColorSpace=T.SRGBColorSpace;this.gl.toneMapping=T.ACESFilmicToneMapping;this.gl.toneMappingExposure=1.34;
    main.className='battle-canvas';main.tabIndex=0;main.setAttribute('aria-label','Glass Ravine battlefield');
    this.canvas2d=canvas(1,1);this.canvas2d.className='world-overlay';this.pen=this.canvas2d.getContext('2d')!;
    host.append(main,this.canvas2d);
    this.scene.add(new T.HemisphereLight(0xe2f4ee,0x98775c,1.62));
    const sun=new T.DirectionalLight(0xfff0ca,2.85);sun.position.set(-34,58,29);this.scene.add(sun);
    const bounce=new T.DirectionalLight(0x81dbd9,.32);bounce.position.set(24,16,-41);this.scene.add(bounce);
    addTerrain(this.scene);
    this.marker.visible=false;this.scene.add(this.marker);
    const fogMaterial=new T.MeshBasicMaterial({map:this.fogMap,transparent:true,depthWrite:false,opacity:.78,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
    this.fogLayer=new T.Mesh(new T.PlaneGeometry(WIDTH,DEPTH),fogMaterial);this.fogLayer.rotation.x=-Math.PI/2;this.fogLayer.position.y=.061;
    this.scene.add(this.fogLayer);
    const shadowGeo=new T.PlaneGeometry(1,1);shadowGeo.rotateX(-Math.PI/2);
    this.shadow=new T.InstancedMesh(shadowGeo,new T.MeshBasicMaterial({map:shadowTexture(),transparent:true,depthWrite:false}),500);
    this.shadow.frustumCulled=false;this.shadow.count=0;this.scene.add(this.shadow);
    this.redrawResources();
    this.resize();
  }
  get element(){return this.gl.domElement}
  resize(){
    const {width,height}=this.host.getBoundingClientRect();
    this.width=Math.max(1,width);this.height=Math.max(1,height);
    const dpr=Math.min(1.55,window.devicePixelRatio||1);
    this.gl.setPixelRatio(dpr);this.gl.setSize(this.width,this.height,false);
    this.canvas2d.width=Math.round(this.width*dpr);this.canvas2d.height=Math.round(this.height*dpr);
    this.pen.setTransform(dpr,0,0,dpr,0,0);
    this.camera.aspect=this.width/this.height;this.camera.updateProjectionMatrix();
  }
  origin(p:Point,h=0){return height(p)+h}
  screen(p:WPos){
    this.vec.set(p.x,p.y??0,p.z).project(this.camera);
    return {x:(this.vec.x*.5+.5)*this.width,y:(.5-this.vec.y*.5)*this.height,visible:this.vec.z<1&&Math.abs(this.vec.x)<1.25&&Math.abs(this.vec.y)<1.25};
  }
  ground(x:number,y:number):Point|undefined{
    this.picker.setFromCamera(new T.Vector2(x/this.width*2-1,1-y/this.height*2),this.camera);
    if(!this.picker.ray.intersectPlane(this.plane,this.vec))return;
    return {x:clamp(this.vec.x,-WIDTH/2+1.1,WIDTH/2-1.1),z:clamp(this.vec.z,-DEPTH/2+1.1,DEPTH/2-1.1)};
  }
  pick(x:number,y:number){
    let found:number|undefined,best=Infinity;
    for(const e of this.sim.entities.values()){
      if(e.side!==0&&!this.sim.isVisible(0,e.id))continue;
      const d=this.sim.def(e),p=this.positions.get(e.id)??this.sim.point(e.id);
      const pos=this.screen({...p,y:this.origin(p,d.speed?.52:e.role==='core'?1.14:.76)});
      const r=this.screen({...p,x:p.x+d.radius,y:this.origin(p,d.speed?.52:.76)});
      const dx=x-pos.x,dy=(y-pos.y)*(d.speed?1:.83),size=Math.max(d.speed?11:19,Math.abs(r.x-pos.x)*(d.speed?1.17:1.13));
      const value=Math.hypot(dx,dy)/size;
      if(value<1&&value<best){found=e.id;best=value}
    }
    return found;
  }
  resourceHit(p:Point){
    return this.sim.seeds.filter(n=>n.amount>0&&dist2(n,p)<2.1**2).sort((a,b)=>dist2(a,p)-dist2(b,p))[0];
  }
  redrawResources(){
    const b=this.deposits,rand=seedRandom(812);b.clear();
    for(const n of this.sim.seeds){
      if(!n.amount)continue;
      if(n.kind==='flux'){
        b.add(part('drum',0x475957,n.x,.10,n.z,2.89,.20,2.89));
        b.add(part('torus',0xa7a9e7,n.x,.23,n.z,2.21,2.21,2.21,0,true,Math.PI/2));
        if(!this.sim.list(0,'tap').some(e=>dist2(this.sim.point(e.id),n)<1)){
          b.add(part('gem',0x9eadf2,n.x,.69,n.z,.69,1.18,.69,.48,true));
          b.add(part('gem',0x7ecdbf,n.x+.63,.44,n.z+.31,.29,.62,.27,.39,true));
        }
      }else{
        b.add(part('orb',0x303e3c,n.x,.015,n.z,2.72,.68,2.13,rand()*TAU));
        for(let j=0;j<7;j++){
          const a=j*TAU/7,offset=.25+rand()*.83,h=.38+rand()*1.16,sz=.27+rand()*.57;
          const x=n.x+Math.sin(a)*offset,z=n.z+Math.cos(a)*offset;
          b.add(part('gem',[0x387f74,0x56bdab,0x91e6ce,0x579d94][j%4],x,h*.49,z,sz,h,sz*.84,a,false,.2,(rand()-.5)*.75));
          if(j%3===0)b.add(part('gem',0xa4f4db,x,h*.91,z,sz*.32,h*.21,sz*.32,a,true));
        }
      }
    }
    b.flush();
  }
  updateFog(){
    const ctx=this.fog.getContext('2d')!,w=this.fog.width,h=this.fog.height;
    ctx.globalCompositeOperation='source-over';ctx.clearRect(0,0,w,h);
    ctx.fillStyle='#101d25';ctx.fillRect(0,0,w,h);
    ctx.globalCompositeOperation='destination-out';
    const hole=(p:Point,r:number)=>{
      const x=(p.x/WIDTH+.5)*w,y=(p.z/DEPTH+.5)*h;
      const px=r*w/WIDTH;
      const grad=ctx.createRadialGradient(x,y,px*.61,x,y,px*1.01);
      grad.addColorStop(0,'rgba(0,0,0,1)');grad.addColorStop(.72,'rgba(0,0,0,.93)');grad.addColorStop(1,'rgba(0,0,0,0)');
      ctx.fillStyle=grad;ctx.fillRect(x-px*1.01,y-px*1.01,px*2.02,px*2.02);
    };
    if(this.sim.tick<this.sim.pulseUntil)ctx.clearRect(0,0,w,h);
    else{
      for(const e of this.sim.entities.values())if(e.side===0)hole(this.sim.point(e.id),this.sim.ready(e)?this.sim.def(e).sight+(e.role==='scout'&&e.buff>this.sim.tick?8:0):2.5);
      for(const p of this.sim.pylons)if(p.owner===0)hole(p,17);
    }
    ctx.globalCompositeOperation='source-over';this.fogMap.needsUpdate=true;
  }
  center(p:Point){this.target={x:clamp(p.x,-48,48),z:clamp(p.z,-40,41)}}
  changeZoom(delta:number){this.zoom=clamp(this.zoom+delta,24,62)}
  updateCamera(dt:number){
    const f=1-Math.exp(-8.6*dt);
    this.focus.x+=(this.target.x-this.focus.x)*f;this.focus.z+=(this.target.z-this.focus.z)*f;
    this.elevation+=(this.zoom-this.elevation)*f;
    this.camera.position.set(this.focus.x+.19*this.elevation,this.elevation,this.focus.z+.68*this.elevation);
    this.camera.lookAt(this.focus.x,0,this.focus.z);
    this.camera.updateMatrixWorld();
  }
  event(ev:MatchEvent){
    if(!ev.at)return;
    if(ev.kind==='shot'&&!this.sim.seesPoint(0,ev.from!)&&!this.sim.seesPoint(0,ev.at))return;
    if(ev.side!==0&&ev.kind!=='shot'&&!this.sim.seesPoint(0,ev.at))return;
    const ttl=ev.kind==='shot'?Math.max(.13,ev.amount??.23):ev.kind==='death'?.65:ev.kind==='hit'?.23:ev.kind==='order'?.75:1.25;
    this.vfx.push({ev,t:0,ttl});if(this.vfx.length>90)this.vfx.shift();
  }
  updateModels(selected:Set<number>,dt:number,hover?:number){
    const b=this.models;b.clear();
    let shadows=0;
    const seen=new Set<number>(),anim=1-Math.exp(-24*dt);
    const addModel=(faction:Faction,role:Role,p:Point,angle:number,scale:number,alpha:number,bob=0)=>{
      this.root.position.set(p.x,this.origin(p,bob),p.z);this.root.rotation.set(0,angle,0);this.root.scale.set(scale,scale*alpha,scale);this.root.updateMatrix();
      for(const a of models[faction][role])b.add(a,this.root.matrix);
    };
    for(const e of this.sim.entities.values()){
      if(e.side!==0&&!this.sim.isVisible(0,e.id))continue;
      const to=this.sim.point(e.id),d=this.sim.def(e),faction=this.sim.factions[e.side];
      const p=this.positions.get(e.id)??{...to,angle:e.facing};
      const movement=dist2(to,p);
      p.x+=(to.x-p.x)*anim;p.z+=(to.z-p.z)*anim;
      let da=((e.facing-p.angle+Math.PI*3)%TAU)-Math.PI;
      if(!Number.isFinite(da))da=0;
      p.angle+=da*anim;
      this.positions.set(e.id,p);seen.add(e.id);
      const progress=e.total>0?1-e.ready/e.total:1;
      const foundation=e.ready>0?.12+.88*progress:1;
      const size=d.speed?1.12:1;
      const bob=this.reduced?0:d.speed?Math.sin(this.elapsed*(movement>.004?17:4)+e.id*.63)*(movement>.004?.042:.023):0;
      addModel(faction,e.role,p,p.angle,size,foundation,bob);
      if(e.cargo>0)b.add(part('gem',e.cargoKind==='ore'?0x77e2c8:0xc19bf1,p.x,.89,p.z,.33,.34,.33,this.elapsed,true));
      if(e.brace)b.add(part('plate',0x778f7c,p.x,.11,p.z,1.71,.94,1.69,.33));
      if(e.role==='node'&&e.ready===0)b.add(part('gem',faction==='helix'?0xffde9c:0xf5c7ff,p.x,2.15+Math.sin(this.elapsed*1.8+e.id)*.09,p.z,.27,.35,.27,this.elapsed*.5,true));
      if(shadows<500){
        this.root.position.set(p.x-.16,this.origin(p,.038),p.z+.22);this.root.rotation.set(0,0,0);
        this.root.scale.set(d.radius*(d.speed?3.46:2.89),1,d.radius*(d.speed?2.85:2.75));this.root.updateMatrix();
        this.shadow.setMatrixAt(shadows++,this.root.matrix);
      }
      if(selected.has(e.id)||hover===e.id){
        let ring=this.rings.get(e.id);
        if(!ring){ring=meshRing(e.side===0?ALLY:ENEMY);this.rings.set(e.id,ring);this.scene.add(ring)}
        ring.visible=true;ring.position.set(p.x,this.origin(p,.073),p.z);
        ring.scale.setScalar(d.radius+(d.speed?.35:.47));ring.material.opacity=selected.has(e.id)?.95:.58;
      }
    }
    for(const m of this.sim.memory[0].values()){
      if(seen.has(m.id))continue;
      const d=getDef(this.sim.factions[m.side],m.role);
      b.add(part('drum',0x596675,m.x,.21,m.z,d.radius*1.66,.38,d.radius*1.66,.31));
      b.add(part('gem',0x74808a,m.x,.61,m.z,.43,.49,.43,.33));
    }
    for(const p of this.sim.pylons)if(p.owner!==null)b.add(part('gem',p.owner===0?0xbce795:0xf189b7,p.x,2.62,p.z,.26,.47,.26,this.elapsed*.7,true));
    for(const [id,ring] of this.rings){
      if(seen.has(id)&&(selected.has(id)||hover===id))continue;
      this.scene.remove(ring);ring.geometry.dispose();ring.material.dispose();this.rings.delete(id);
    }
    for(const id of this.positions.keys())if(!seen.has(id))this.positions.delete(id);
    for(const v of this.vfx){
      if(v.ev.kind!=='death'||!v.ev.role||!v.ev.at)continue;
      const t=v.t/v.ttl;
      for(let i=0;i<5;i++){
        const a=i*TAU/5+v.ev.tick*.074,l=t*(.4+i*.16);
        b.add(part('orb',i<2?0x87615c:0x505c51,v.ev.at.x+Math.sin(a)*l,Math.sin(t*Math.PI)*.66+.14,v.ev.at.z+Math.cos(a)*l,.38*(1-t),.39*(1-t),.4*(1-t),a+t));
      }
    }
    this.shadow.count=shadows;this.shadow.instanceMatrix.needsUpdate=true;
    b.flush();
  }
  drawOverlay(sel:Set<number>,hover:number|undefined){
    const ctx=this.pen,sim=this.sim;ctx.clearRect(0,0,this.width,this.height);
    const line=(a:{x:number;y:number},b:{x:number;y:number},color:string,width=1)=>{
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
    };
    const radius=(p:Point,r:number,color:string,dashed=false)=>{
      ctx.beginPath();
      for(let i=0;i<=42;i++){const a=i*TAU/42,t=this.screen({x:p.x+Math.cos(a)*r,z:p.z+Math.sin(a)*r,y:.10});if(i)ctx.lineTo(t.x,t.y);else ctx.moveTo(t.x,t.y)}
      ctx.strokeStyle=color;ctx.lineWidth=1.35;if(dashed)ctx.setLineDash([4,5]);ctx.stroke();ctx.setLineDash([]);
    };
    const tag=(p:WPos,content:string,color:string)=>{
      const s=this.screen(p);if(!s.visible)return;
      ctx.font='600 9px ui-monospace, monospace';ctx.textAlign='center';ctx.textBaseline='middle';
      const w=ctx.measureText(content).width+15;
      ctx.fillStyle='#192321eb';ctx.fillRect(s.x-w/2,s.y-9,w,17);
      ctx.fillStyle=color;ctx.fillRect(s.x-w/2,s.y-9,2,17);ctx.fillText(content,s.x+1,s.y);
    };
    for(const w of sim.pylons){
      if(!sim.seesPoint(0,w)&&w.owner!==0)continue;
      tag({...w,y:3.05},w.progress?'CAPTURING '+Math.round(w.progress/60*100)+'%':'WATCH PYLON',w.owner===0?ALLY:w.owner===1?ENEMY:'#c9d8c3');
      radius(w,3.5,w.owner===0?'#bce795a0':'#d9dfb65b',true);
    }
    for(const e of sim.entities.values()){
      if(e.side!==0&&!sim.isVisible(0,e.id))continue;
      const d=sim.def(e),p=this.positions.get(e.id)??sim.point(e.id),selected=sel.has(e.id);
      const health=clamp(sim.hp[e.id]/d.hp,0,1);
      if(!d.speed&&!sim.ready(e)){
        tag({...p,y:1.25},Math.floor((1-e.ready/e.total)*100)+'% · CONSTRUCTING',ALLY);
      }else if(selected||hover===e.id||health<.995&&(sim.tick-e.hurt<130||!d.speed)){
        const s=this.screen({...p,y:this.origin(p,e.role==='core'?3.35:d.speed?e.role==='siege'||e.role==='elite'?2.02:1.42:2.52)});
        if(!s.visible)continue;
        const w=d.speed?24:Math.round(d.radius*14);
        ctx.fillStyle='#10191a';ctx.fillRect(s.x-w/2-1,s.y-3,w+2,6);
        ctx.fillStyle='#384344';ctx.fillRect(s.x-w/2,s.y-2,w,4);
        ctx.fillStyle=health<.28?'#ef8f77':e.side===0?ALLY:ENEMY;
        ctx.fillRect(s.x-w/2,s.y-2,w*health,4);
        if(d.speed&&w>20){ctx.fillStyle='#141e1b84';ctx.fillRect(s.x,s.y-2,1,4)}
      }
      if(selected&&sel.size<8){
        const order=e.orders[0],goal=e.rally??(order&&order.kind!=='gather'?order.point:undefined);
        if(goal&&dist2(p,goal)>4){
          ctx.setLineDash([4,6]);line(this.screen({...p,y:.11}),this.screen({...goal,y:.11}),e.rally?'#dae794b0':'#c1e89a80');ctx.setLineDash([]);
          radius(goal,e.rally?.68:.43,'#c1e89aad');
        }
        if(e.role==='turret')radius(p,d.range??8,'#c3e89a5a',true);
      }
    }
    if(this.preview){
      const {point,radius:r,valid}=this.preview,color=valid?ALLY:'#ff827e';
      radius(point,r+.29,color,true);radius(point,r*.85,valid?'#bce79570':'#ff827e70');
      const s=this.screen({...point,y:.14});
      line({x:s.x-6,y:s.y},{x:s.x+6,y:s.y},color);line({x:s.x,y:s.y-6},{x:s.x,y:s.y+6},color);
    }
    for(const v of this.vfx){
      const {ev}=v,at=ev.at!,t=v.t/v.ttl,color=ev.side===0?'#c4ef9c':'#f89acf';
      const s=this.screen({...at,y:this.origin(at,.65)});
      if(!s.visible)continue;
      ctx.globalAlpha=1-t;
      if(ev.kind==='shot'&&ev.from){
        const from=ev.from,arc=ev.role==='siege'?Math.sin(t*Math.PI)*3:0;
        const head=this.screen({x:from.x+(at.x-from.x)*t,z:from.z+(at.z-from.z)*t,y:.85+arc});
        const n=Math.max(0,t-.3),tail=this.screen({x:from.x+(at.x-from.x)*n,z:from.z+(at.z-from.z)*n,y:.8+(ev.role==='siege'?Math.sin(n*Math.PI)*3:0)});
        ctx.globalAlpha=.82;line(tail,head,color,ev.role==='siege'?3.6:2.4);
        ctx.fillStyle='#fff5cd';ctx.fillRect(head.x-1.8,head.y-1.8,3.6,3.6);
        if(t<.29){const a=this.screen({...from,y:.81});ctx.fillStyle=color;ctx.fillRect(a.x-3,a.y-2,6,4)}
      }else if(ev.kind==='hit'||ev.kind==='death'){
        for(let i=0;i<(ev.kind==='death'?9:4);i++){
          const a=i*2.27+ev.tick*.17,r=(ev.kind==='death'?24:11)*(t+.16);
          line(s,{x:s.x+Math.cos(a)*r,y:s.y+Math.sin(a)*r},ev.kind==='death'?'#f6bf79':'#ffdfa2',1.5);
        }
      }else if(ev.kind==='order'&&!ev.text)radius(at,.38+t*.94,color);
      else if(ev.kind==='capture')radius(at,.65+t*4.1,color,true);
      ctx.globalAlpha=1;
    }
    if(this.showDebug){
      ctx.font='11px monospace';ctx.fillStyle='#ccffae';
      for(const e of sim.entities.values()){
        if(e.side!==0&&!sim.isVisible(0,e.id))continue;
        const p=this.screen({...sim.point(e.id),y:.3});if(!p.visible)continue;
        ctx.fillText(String(e.id),p.x+10,p.y-5);
        let last=p;
        for(const q of e.route){const screen=this.screen({...q,y:.15});line(last,screen,'#9ee6a987');last=screen}
      }
      for(const b of sim.blockers)if(sim.isVisible(0,b.id))radius(b,b.r,'#ffb99abc',true);
    }
  }
  render(dt:number,sel:Set<number>,hover?:number){
    this.elapsed+=dt;this.dt=dt;
    this.vfx=this.vfx.filter(v=>(v.t+=dt)<v.ttl);
    this.updateCamera(dt);
    if(this.lastFog===-1||this.sim.tick-this.lastFog>=10){this.updateFog();this.lastFog=this.sim.tick}
    this.updateModels(sel,dt,hover);
    this.gl.render(this.scene,this.camera);this.drawOverlay(sel,hover);
  }
  dispose(){
    this.scene.traverse(o=>{
      if(o instanceof T.Mesh){
        if(!(o instanceof T.InstancedMesh)||o===this.shadow)o.geometry.dispose();
        if(!Array.isArray(o.material))o.material.dispose();
      }
    });
    this.fogMap.dispose();this.gl.dispose();this.host.replaceChildren();
  }
}
export function createPortrait(faction:Faction,role:Role){
  const out=canvas(200,154);
  const stage=new T.Scene(),batch=new Batches(stage,90);
  for(const p of models[faction][role])batch.add(p);
  batch.flush();stage.add(new T.HemisphereLight(0xf6fae5,0x67576e,2.2));
  const sun=new T.DirectionalLight(0xffe5b3,3.1);sun.position.set(-3.5,8,4);stage.add(sun);
  const d=getDef(faction,role),r=d.speed?1.43:d.radius*1.12;
  const view=new T.OrthographicCamera(-r*1.3,r*1.3,r,-r,.1,60);
  view.position.set(4,4,6);view.lookAt(0,d.speed?.63:1,0);
  const gl=new T.WebGLRenderer({alpha:true,antialias:true,canvas:out,preserveDrawingBuffer:true});gl.setSize(200,154);
  gl.setClearAlpha(0);gl.toneMapping=T.ACESFilmicToneMapping;gl.toneMappingExposure=1.06;
  gl.render(stage,view);const url=out.toDataURL();
  stage.traverse(o=>{if(o instanceof T.InstancedMesh)o.material instanceof T.Material&&o.material.dispose()});
  gl.dispose();gl.forceContextLoss();return url;
}


