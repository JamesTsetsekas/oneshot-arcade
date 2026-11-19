import {useEffect,useRef,useState} from 'react';
import type {Faction,Role} from './data.ts';
import {ALLY,createPortrait,ENEMY} from './render.ts';
import type {Session} from './session.ts';
import {CROSSINGS,DEPTH,fault,MAIN,NATURAL,ROCKS,WIDTH} from './world.ts';
export const clock=(ticks:number)=>{
  const n=Math.max(0,Math.floor(ticks/20));
  return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
};
export const icons:Record<Role,string>={core:'⬡',worker:'⛏',scout:'⌁',line:'✦',heavy:'◈',support:'✚',siege:'⊛',elite:'◆',yard:'▣',node:'⬢',tech:'◉',turret:'⌖',tap:'ϟ'};
const portraits=new Map<string,string>();
export function Portrait({faction,role}:{faction:Faction;role:Role}){
  const [url,setUrl]=useState('');
  useEffect(()=>{
    const key=faction+'-'+role;
    try{if(!portraits.has(key))portraits.set(key,createPortrait(faction,role));setUrl(portraits.get(key)!)}
    catch{setUrl('')}
  },[faction,role]);
  return <div className="portrait" aria-hidden="true"><div className="portrait-target"/>{url?<img src={url} alt=""/>:<span>{icons[role]}</span>}</div>;
}
export function Insignia({large=false}:{large?:boolean}){return <span className={'insignia'+(large?' large':'')} aria-hidden="true"><i/><i/><i/></span>}
export function Brand(){return <div className="brand"><Insignia/><div><strong>SHARDFRONT</strong><small>FIELD OPERATIONS</small></div></div>}
export function Glyph({name}:{name:string}){return <span className={'glyph '+name} aria-hidden="true"/>}
export function MapPanel({s}:{s?:Session}){
  const ref=useRef<HTMLCanvasElement>(null),shade=useRef<HTMLCanvasElement>(null);
  const tick=s?.sim.tick;
  useEffect(()=>{
    const c=ref.current;if(!c)return;
    const ctx=c.getContext('2d');if(!ctx)return;
    const w=c.width,h=c.height,mx=(x:number)=>(x/WIDTH+.5)*w,my=(z:number)=>(z/DEPTH+.5)*h;
    const gradient=ctx.createRadialGradient(w*.5,h*.52,8,w*.5,h*.52,w*.75);
    gradient.addColorStop(0,'#4d5b48');gradient.addColorStop(1,'#1b2b27');
    ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#9db49426';ctx.lineWidth=1;
    for(let i=1;i<12;i++){ctx.beginPath();ctx.moveTo(i*w/12,0);ctx.lineTo(i*w/12,h);ctx.stroke()}
    for(let i=1;i<8;i++){ctx.beginPath();ctx.moveTo(0,i*h/8);ctx.lineTo(w,i*h/8);ctx.stroke()}
    for(const r of ROCKS){
      ctx.fillStyle='#121b19b0';ctx.beginPath();ctx.ellipse(mx(r.x),my(r.z),r.rx*w/WIDTH,r.rz*h/DEPTH,0,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle='#91ac8245';ctx.stroke();
    }
    ctx.lineWidth=w*.078;ctx.strokeStyle='#142727';ctx.beginPath();
    for(let i=-DEPTH/2;i<=DEPTH/2;i++){const x=mx(fault(i)),y=my(i);if(i===-DEPTH/2)ctx.moveTo(x,y);else ctx.lineTo(x,y)}
    ctx.stroke();ctx.lineWidth=2;ctx.strokeStyle='#5eb09c7a';ctx.stroke();
    for(const z of CROSSINGS){ctx.fillStyle='#9d9a76';ctx.fillRect(mx(fault(z)-5),my(z-2.3),10*w/WIDTH,4.6*h/DEPTH)}
    if(!s){
      for(const [i,p] of MAIN.entries()){ctx.fillStyle=i?ENEMY:ALLY;ctx.fillRect(mx(p.x)-5,my(p.z)-5,10,10)}
      for(const p of NATURAL){ctx.strokeStyle='#f3dfacbb';ctx.strokeRect(mx(p.x)-4,my(p.z)-4,8,8)}
      return;
    }
    const sim=s.sim;
    if(sim.tick>=sim.pulseUntil){
      const overlay=shade.current??document.createElement('canvas');shade.current=overlay;overlay.width=w;overlay.height=h;
      const o=overlay.getContext('2d')!;
      o.fillStyle='#101d21b8';o.fillRect(0,0,w,h);o.globalCompositeOperation='destination-out';
      for(const e of sim.list(0)){
        const p=sim.point(e.id),r=(sim.def(e).sight+(e.role==='scout'&&e.buff>sim.tick?8:0))*.92;
        o.beginPath();o.ellipse(mx(p.x),my(p.z),r*w/WIDTH,r*h/DEPTH,0,0,Math.PI*2);o.fill();
      }
      for(const p of sim.pylons)if(p.owner===0){o.beginPath();o.ellipse(mx(p.x),my(p.z),17*w/WIDTH,17*h/DEPTH,0,0,Math.PI*2);o.fill()}
      ctx.drawImage(overlay,0,0);
    }
    for(const n of sim.seeds){
      if(!n.amount)continue;ctx.fillStyle=n.kind==='ore'?'#72ceb99e':'#c6a4e1bc';
      ctx.fillRect(mx(n.x)-2,my(n.z)-2,4,4);
    }
    for(const m of sim.memory[0].values())if(!sim.isVisible(0,m.id)){ctx.fillStyle='#a88a9b7d';ctx.fillRect(mx(m.x)-2,my(m.z)-2,4,4)}
    for(const p of sim.pylons){
      ctx.fillStyle=p.owner===null?'#a2ac86b5':p.owner===0?ALLY:ENEMY;
      ctx.save();ctx.translate(mx(p.x),my(p.z));ctx.rotate(Math.PI/4);ctx.fillRect(-3,-3,6,6);ctx.restore();
    }
    for(const e of sim.entities.values()){
      if(e.side!==0&&!sim.isVisible(0,e.id))continue;
      const p=sim.point(e.id),side=e.side,large=e.role==='core'?7:sim.def(e).speed?3.2:5.3;
      ctx.fillStyle=s.selection.has(e.id)?'#fcffe1':side===0?ALLY:ENEMY;
      ctx.fillRect(mx(p.x)-large/2,my(p.z)-large/2,large,large);
    }
    if(s.alert&&sim.tick-sim.alertTick[0]<145){
      const p=s.alert;ctx.strokeStyle='#fbc4a1';ctx.beginPath();ctx.arc(mx(p.x),my(p.z),3+(sim.tick%20)*.25,0,Math.PI*2);ctx.stroke();
    }
    const corners=[[0,0],[s.view.width,0],[s.view.width,s.view.height],[0,s.view.height]];
    ctx.beginPath();corners.forEach(([x,y],i)=>{const p=s.view.ground(x,y);if(p)i?ctx.lineTo(mx(p.x),my(p.z)):ctx.moveTo(mx(p.x),my(p.z))});
    ctx.closePath();ctx.lineWidth=1;ctx.strokeStyle='#e5eacba8';ctx.stroke();
  },[s,tick,s?.view.focus.x,s?.view.focus.z,s?.view.elevation,s?.selection.size]);
  const input=(e:React.MouseEvent<HTMLCanvasElement>)=>{
    if(!s)return;e.preventDefault();
    const {left,top,width,height}=e.currentTarget.getBoundingClientRect();
    const p={x:Math.max(-WIDTH/2+2,Math.min(WIDTH/2-2,((e.clientX-left)/width-.5)*WIDTH)),z:Math.max(-DEPTH/2+2,Math.min(DEPTH/2-2,((e.clientY-top)/height-.5)*DEPTH))};
    s.mapInput(p,e.type==='contextmenu',e.shiftKey);
  };
  return <canvas ref={ref} width={420} height={264} className={'minimap'+(s?' active':'')} aria-label={s?'Tactical minimap':'Glass Ravine map preview'} onClick={input} onContextMenu={input}/>;
}
export function Modal({title,children,close}:{title:string;children:React.ReactNode;close:()=>void}){
  return <div className="overlay"><section className="dialog" role="dialog" aria-modal="true" aria-label={title}><header><h2>{title}</h2><button aria-label="Close dialog" onClick={close}>×</button></header>{children}</section></div>;
}
