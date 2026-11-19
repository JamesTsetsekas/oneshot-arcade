import * as T from 'three';
import { dist, onIsland, toward, v } from './content.ts';
import type { Skill, Vec } from './content.ts';
import { actorModel } from './models.ts';
import { isStructure, Match } from './sim.ts';
import type { Actor } from './sim.ts';
import { buildWorld, GOLD, RED, rng, SEA, TEAM, TEAL } from './world.ts';

export class Battlefield {
  scene=new T.Scene();
  camera=new T.PerspectiveCamera(43,1,.12,270);
  renderer:T.WebGLRenderer;
  ctx:CanvasRenderingContext2D;
  cursor=new T.Vector2();
  probe=new T.Vector3();
  ray=new T.Raycaster();
  plane=new T.Plane(new T.Vector3(0,1,0),0);
  focus=v(-18,12);
  zoom=43;
  width=1;
  height=1;
  views=new Map<number,ReturnType<typeof actorModel>>();
  visible:Actor[]=[];
  particles:T.Points;
  shadow:T.InstancedMesh;
  private lastMatch?:Match;

  constructor(public surface:HTMLCanvasElement,public overlay:HTMLCanvasElement) {
    const gl=surface.getContext('webgl2',{alpha:true,antialias:true});
    if(!gl) throw new Error('WebGL 2 is required. Enable graphics acceleration in Chrome or Edge, then reload.');
    this.renderer=new T.WebGLRenderer({canvas:surface,context:gl,alpha:true,antialias:true,powerPreference:'high-performance'});
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.45));
    this.renderer.outputColorSpace=T.SRGBColorSpace;
    this.renderer.setClearColor(SEA,0);
    this.scene.fog=new T.FogExp2('#293c52',.005);
    this.ctx=overlay.getContext('2d')!;
    this.scene.add(new T.HemisphereLight('#fff0d0','#55788a',2.18));
    const sun=new T.DirectionalLight('#fff1d7',2.34);sun.position.set(-25,55,-34);this.scene.add(sun);
    const fill=new T.DirectionalLight('#9ecbf4',.61);fill.position.set(22,9,35);this.scene.add(fill);
    buildWorld(this.scene);
    const rand=rng(5),specks:number[]=[];
    for(let i=0;i<480;i++) specks.push(rand()*238-119,-5-rand()*40,rand()*188-94);
    const field=new T.BufferGeometry();field.setAttribute('position',new T.Float32BufferAttribute(specks,3));
    this.particles=new T.Points(field,new T.PointsMaterial({color:'#aac8e2',size:.125,transparent:true,opacity:.65}));
    this.scene.add(this.particles);
    const canvas=document.createElement('canvas');canvas.width=64;canvas.height=64;
    const ctx=canvas.getContext('2d')!,gradient=ctx.createRadialGradient(32,32,4,32,32,31);
    gradient.addColorStop(0,'rgba(0,0,0,.84)');gradient.addColorStop(.53,'rgba(0,0,0,.53)');gradient.addColorStop(1,'transparent');
    ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
    const circle=new T.PlaneGeometry(2,2);circle.rotateX(-Math.PI/2);
    this.shadow=new T.InstancedMesh(circle,new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,opacity:.48,depthWrite:false}),220);
    this.shadow.frustumCulled=false;this.shadow.count=0;this.scene.add(this.shadow);
    this.resize();
    window.addEventListener('resize',()=>this.resize());
  }
  resize(){
    this.width=window.innerWidth;this.height=window.innerHeight;
    this.renderer.setSize(this.width,this.height,false);
    const dpi=Math.min(window.devicePixelRatio,1.5);
    this.overlay.width=this.width*dpi;this.overlay.height=this.height*dpi;
    this.ctx.setTransform(dpi,0,0,dpi,0,0);
    this.camera.aspect=this.width/this.height;this.camera.updateProjectionMatrix();
  }
  project(p:Vec,y=0) {
    const q=this.probe.set(p.x,y,p.z).project(this.camera);
    return {x:(q.x+1)*this.width*.5,y:(1-q.y)*this.height*.5};
  }
  ground(x:number,y:number):Vec {
    this.cursor.set(x/this.width*2-1,1-y/this.height*2);
    this.ray.setFromCamera(this.cursor,this.camera);
    const point=this.ray.ray.intersectPlane(this.plane,this.probe);
    return point?v(point.x,point.z):v(999,999);
  }
  pick(x:number,y:number) {
    let actor:Actor|undefined, best=Infinity;
    for(const a of this.visible){
      if(a.team===0||a.hp<=0) continue;
      const h=a.hero?1.1:isStructure(a)?2.1:a.kind==='colossus'?2.2:.62;
      const p=this.project(a.p,h), ground=this.project(a.p);
      const range=Math.max(a.hero?22:13,Math.abs(ground.y-p.y)*.85);
      const d=Math.hypot(x-p.x,y-p.y);
      if(d<range&&d<best){actor=a;best=d;}
    }
    return actor;
  }
  moveCamera(goal:Vec,dt:number,snap=false) {
    const factor=snap?1:1-Math.pow(.0004,dt);
    this.focus.x+=(Math.max(-54,Math.min(54,goal.x))-this.focus.x)*factor;
    this.focus.z+=(Math.max(-29,Math.min(30,goal.z))-this.focus.z)*factor;
  }
  frame(match:Match,dt:number,wall:number,menu:boolean,pointer?:Vec,aim?:Skill){
    if(this.lastMatch!==match){
      for(const {root} of this.views.values()) this.scene.remove(root);
      this.views.clear();this.lastMatch=match;
    }
    this.camera.position.set(this.focus.x+this.zoom*.39,this.zoom,this.focus.z+this.zoom*.61);
    this.camera.lookAt(this.focus.x,0,this.focus.z);
    this.camera.updateMatrixWorld();
    this.particles.position.y=Math.sin(wall*.2)*.8;
    this.visible=match.actors.filter(a=>a.hp>0&&(menu||match.visible(a,0)));
    const matrix=new T.Matrix4(),live=new Set<number>();
    let shadows=0;
    for(const a of this.visible){
      const pos=this.project(a.p);
      if(pos.x< -180||pos.x>this.width+180||pos.y< -170||pos.y>this.height+170) continue;
      live.add(a.id);
      let model=this.views.get(a.id);
      if(!model){
        model=actorModel(a);this.views.set(a.id,model);this.scene.add(model.root);
        model.root.position.set(a.p.x,0,a.p.z);
      }
      const diff=Math.hypot(model.root.position.x-a.p.x,model.root.position.z-a.p.z);
      const inMotion=diff>.045;
      const s=diff>2.2?1:1-Math.pow(.0005,dt);
      model.root.position.x+=(a.p.x-model.root.position.x)*s;
      model.root.position.z+=(a.p.z-model.root.position.z)*s;
      model.root.position.y=.07;
      model.root.rotation.y+=Math.atan2(Math.sin(a.angle-model.root.rotation.y),Math.cos(a.angle-model.root.rotation.y))*s;
      if(model.crest){
        model.crest.rotation.y+=dt*(a.kind==='engine'?1.2:1.9);
        if(a.kind==='engine') model.crest.position.y=2.75+Math.sin(wall*2.1)*.21;
      }
      if(model.legs.length){
        const gait=Math.sin(wall*14+a.id)*.68*(inMotion?1:.06);
        model.legs.forEach((m,i)=>m.rotation.x=gait*(i?1:-1));
        model.body.position.y=Math.abs(gait)*.13;
        model.body.rotation.x=a.attack?.18:inMotion?.10:0;
      }
      if(shadows<220){
        const size=a.radius*(a.hero?1.6:1.52);
        matrix.makeScale(size,1,size);
        matrix.setPosition(a.p.x+(a.hero?.25:.37),.095,a.p.z+.36);
        this.shadow.setMatrixAt(shadows++,matrix);
      }
    }
    for(const [id,model] of this.views) if(!live.has(id)){this.scene.remove(model.root);this.views.delete(id);}
    this.shadow.count=shadows;this.shadow.instanceMatrix.needsUpdate=true;
    this.renderer.render(this.scene,this.camera);
    this.ctx.clearRect(0,0,this.width,this.height);
    if(menu) return;
    if(pointer&&aim&&match.player.hp>0) this.indicator(match.player.p,pointer,aim,TEAL,.85);
    for(const b of match.barriers){
      this.circle(b.p,b.r,'#dfc18b',1.8,.8,.23);
      for(let j=0;j<6;j++){
        const angle=j*Math.PI/3,p=v(b.p.x+Math.cos(angle)*b.r*.72,b.p.z+Math.sin(angle)*b.r*.72);
        const foot=this.project(p),tip=this.project(p,1.68);
        this.line(foot,tip,'#dbc795',10,.96);
      }
    }
    if(match.player.hp>0){
      for(const a of this.visible) {
        if(a.kind!=='tower'||a.team!==1||dist(a.p,match.player.p)>15) continue;
        const threatened=a.attack?.target===match.player.id||a.aggro===match.player.id&&a.aggroUntil>match.time;
        this.ctx.setLineDash([4,5]);
        this.circle(a.p,a.stage===4?9.6:9.05,RED,threatened?1.8:1.15,threatened?.95:.51,threatened?.07:0);
        this.ctx.setLineDash([]);
        if(threatened) this.line(this.project(a.p,3.5),this.project(match.player.p,.16),RED,1.3,.76);
      }
      this.circle(match.player.p,1.17,'#f9deb3',1.4,.79,0,.15);
    }
    for(const cast of match.casts){
      const a=match.actor(cast.owner);
      if(!a||!match.visible(a,0)||cast.pulse!==undefined) continue;
      this.indicator(cast.from,cast.aim,cast.skill,a.team===0?TEAL:RED,.86,cast.aim);
    }
    for(const shot of match.shots){
      const actor=match.actor(shot.owner),target=match.actor(shot.target);
      if(!actor||!target||(!match.visible(actor,0)&&!match.visible(target,0))) continue;
      const p=this.project(shot.p,actor.kind==='tower'?2:1);
      const tail=this.project(toward(shot.p,target.p,-.84),actor.kind==='tower'?2:1);
      this.line(tail,p,TEAM[shot.team],actor.kind==='tower'?7:3,.13);
      this.line(tail,p,TEAM[shot.team],actor.kind==='tower'?3.2:1.8,.9);
      this.dot(p.x,p.y,actor.kind==='tower'?3.2:1.8,'#fff2cc');
    }
    for(const e of match.effects){
      const t=(match.time-e.born)/e.ttl;
      if(t<0||t>=1) continue;
      if(!this.visible.some(a=>a.team===0&&dist(a.p,e.p)<20)) continue;
      const alpha=1-t,p=this.project(e.p,.3),color=e.type==='heal'||e.type==='rise'?GOLD:e.type==='shield'?TEAL:TEAM[e.team];
      if(e.type==='hit'){
        this.ctx.font='bold 14px system-ui';this.ctx.textAlign='center';
        this.ctx.globalAlpha=alpha;this.ctx.fillStyle=e.team===0?'#fff2c8':'#ffb19b';
        this.ctx.fillText(String(e.value),p.x,p.y-32-t*23);
        this.ctx.globalAlpha=1;
      } else if(e.end){
        const end=this.project(e.end,.3);
        this.line(p,end,color,e.size*16*alpha,alpha*.21);
        this.line(p,end,color,e.size*5*alpha,alpha*.92);
        this.line(p,end,'#fff1c7',e.size*1.5,alpha*.8);
      } else {
        const size=e.size*(e.type==='zone'?1:.68+t*.64);
        this.circle(e.p,size,color,2,alpha,.12*alpha,.14);
        if(e.type!=='zone'&&e.type!=='trail'){
          for(let i=0;i<9;i++){
            const angle=i*2.399+e.id;
            const d=(.3+t)*size;
            const q=this.project(v(e.p.x+Math.cos(angle)*d,e.p.z+Math.sin(angle)*d),.28+Math.sin(t*Math.PI)*(i%4)*.33);
            this.dot(q.x,q.y,1.5*alpha+.7,color,alpha);
          }
        }
      }
    }
    for(const a of this.visible) if(live.has(a.id)) this.actorPlate(match,a);
    const order=match.player.order;
    if(order&&!order.id&&onIsland(order.p)) this.circle(order.p,.53,TEAL,1.4,.88,.13,.11);
  }
  actorPlate(match:Match,a:Actor) {
    const hero=a.hero,t=match.time,structure=isStructure(a);
    if(a.kind==='ward') return;
    const barY=hero?2.92:a.kind==='engine'?6:a.kind==='colossus'?5.25:structure?4.75:a.team===-1?3.07:1.71;
    const p=this.project(a.p,barY);
    const n=hero?66:structure?54:a.team===-1?49:22;
    const height=hero?5:structure?4:3, x=p.x-n/2,y=p.y;
    const home=a.team===0, col=a.team===-1?'#e1a4df':TEAM[a.team];
    this.ctx.fillStyle=structure?'#263042':'#15212c';this.ctx.fillRect(x-1,y-1,n+2,height+2);
    this.ctx.fillStyle='#5a5155';this.ctx.fillRect(x,y,n,height);
    this.ctx.fillStyle=col;this.ctx.fillRect(x,y,n*a.hp/a.max,height);
    if(hero){
      for(let i=1;i<5;i++){this.ctx.fillStyle='#0f24347a';this.ctx.fillRect(x+i*n/5,y,1,height);}
      if(a.shield>0){this.ctx.fillStyle='#d6fffd';this.ctx.fillRect(x,y-2,Math.min(n,a.shield/a.max*n),2);}
      this.ctx.fillStyle='#182734';this.ctx.fillRect(x-16,y-3,13,12);
      this.ctx.font='bold 9px system-ui';this.ctx.textAlign='center';this.ctx.fillStyle=col;this.ctx.fillText(String(hero.level),x-9.5,y+6);
      this.ctx.font=(match.player===a?'bold ':'600 ')+'11px system-ui';
      this.ctx.strokeStyle='#15202b';this.ctx.lineWidth=2.7;
      this.ctx.strokeText(hero.def.name,p.x,y-7);
      this.ctx.fillStyle=home?'#e5fff7':'#ffe5dc';this.ctx.fillText(hero.def.name,p.x,y-7);
      if(a.stunUntil>t||a.silenceUntil>t){
        this.ctx.font='bold 9px system-ui';this.ctx.fillStyle=GOLD;this.ctx.fillText(a.stunUntil>t?'IMMOBILIZED':'SILENCED',p.x,y-21);
      }
      if(a===match.player){
        const q=this.project(a.p,3.64);
        this.ctx.beginPath();this.ctx.moveTo(q.x,q.y+5);this.ctx.lineTo(q.x-5,q.y-3);this.ctx.lineTo(q.x+5,q.y-3);
        this.ctx.fillStyle='#fff4bd';this.ctx.fill();
      }
    } else if(structure||a.kind==='colossus'){
      this.ctx.font='bold 9px system-ui';this.ctx.textAlign='center';
      this.ctx.strokeStyle='#162133';this.ctx.lineWidth=2.6;
      const name=a.kind==='engine'?'CROWN ENGINE':a.kind==='seal'?'LANE SEAL':a.kind==='colossus'?'AETHER COLOSSUS':a.stage===4?'CORE TOWER':'';
      this.ctx.strokeText(name,p.x,y-6);this.ctx.fillStyle='#fff1cf';this.ctx.fillText(name,p.x,y-6);
      if(!match.vulnerable(a)) this.dot(p.x+n/2+5,y+1.5,2.3,GOLD);
    }
  }
  indicator(from:Vec,point:Vec,skill:Skill,color:string,alpha:number,confirmed?:Vec){
    const d=dist(from,point),length=skill.shape==='line'||skill.shape==='cone'?skill.range:Math.min(d,skill.range);
    const aim=confirmed??(skill.shape==='self'?from:toward(from,point,length));
    if(!confirmed&&skill.range) this.circle(from,skill.range,color,1,.32,0);
    if(skill.shape==='area'||skill.shape==='self'||skill.shape==='target'){
      this.circle(aim,skill.size,color,2,alpha,.15,.11);
    } else {
      const angle=Math.atan2(aim.z-from.z,aim.x-from.x),nx=-Math.sin(angle),nz=Math.cos(angle);
      const narrow=skill.shape==='cone'?.2:skill.size;
      const wide=skill.shape==='cone'?skill.range*.53:skill.size;
      this.poly([v(from.x+nx*narrow,from.z+nz*narrow),v(aim.x+nx*wide,aim.z+nz*wide),
        v(aim.x-nx*wide,aim.z-nz*wide),v(from.x-nx*narrow,from.z-nz*narrow)],color,1.6,alpha,.13,.12);
    }
  }
  poly(list:Vec[],color:string,line:number,alpha:number,fill:number,y=.07){
    const c=this.ctx;
    c.beginPath();
    list.forEach((p,i)=>{const q=this.project(p,y);if(i===0)c.moveTo(q.x,q.y);else c.lineTo(q.x,q.y);});
    c.closePath();
    c.fillStyle=color;c.strokeStyle=color;c.lineWidth=line;
    if(fill){c.globalAlpha=fill;c.fill();}
    c.globalAlpha=alpha;c.stroke();c.globalAlpha=1;
  }
  circle(p:Vec,r:number,color:string,line:number,alpha:number,fill:number,y=.1) {
    this.poly(Array.from({length:34},(_,i)=>v(p.x+Math.cos(i*Math.PI/17)*r,p.z+Math.sin(i*Math.PI/17)*r)),color,line,alpha,fill,y);
  }
  line(a:{x:number;y:number},b:{x:number;y:number},color:string,w:number,alpha:number){
    const c=this.ctx;c.globalAlpha=alpha;c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();c.globalAlpha=1;
  }
  dot(x:number,y:number,r:number,color:string,alpha=1){
    const c=this.ctx;c.globalAlpha=alpha;c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();c.globalAlpha=1;
  }
}

