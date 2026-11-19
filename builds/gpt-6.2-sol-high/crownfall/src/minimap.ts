import { BASES, BRUSH, ISLAND, LANES, ROCKS, v } from './content.ts';
import type { Vec } from './content.ts';
import { isStructure, Match } from './sim.ts';
import { GOLD, TEAM } from './world.ts';

const width=226,height=137,xScale=1.72,zScale=1.64;
export function mapPoint(canvas:HTMLCanvasElement,x:number,y:number):Vec {
  const box=canvas.getBoundingClientRect();
  return v(((x-box.left)/box.width*width-width/2)/xScale,((y-box.top)/box.height*height-height/2)/zScale);
}
export function minimap(canvas:HTMLCanvasElement,m:Match,focus:Vec,zoom:number){
  const c=canvas.getContext('2d')!, ratio=canvas.width/width;
  const x=(n:number)=>width/2+n*xScale, z=(n:number)=>height/2+n*zScale;
  c.setTransform(ratio,0,0,ratio,0,0);
  c.fillStyle='#111d2a';c.fillRect(0,0,width,height);
  c.strokeStyle='#243648';c.lineWidth=.5;
  for(let i=10;i<width;i+=12){c.beginPath();c.moveTo(i,0);c.lineTo(i,height);c.stroke();}
  for(let i=9;i<height;i+=12){c.beginPath();c.moveTo(0,i);c.lineTo(width,i);c.stroke();}
  const path=(p:Vec[])=>{
    c.beginPath();
    p.forEach((q,i)=>i===0?c.moveTo(x(q.x),z(q.z)):c.lineTo(x(q.x),z(q.z)));
  };
  const dot=(p:Vec,r:number,color:string)=>{
    c.fillStyle=color;c.beginPath();c.arc(x(p.x),z(p.z),r,0,Math.PI*2);c.fill();
  };
  path(ISLAND);c.closePath();c.fillStyle='#34484a';c.fill();c.strokeStyle='#7c8273';c.lineWidth=1;c.stroke();
  c.lineCap='round';c.lineJoin='round';
  for(const lane of LANES){path(lane);c.strokeStyle='#666b62';c.lineWidth=8;c.stroke();c.strokeStyle='#8b8a75';c.lineWidth=1.25;c.stroke();}
  path([v(-9,-30),v(0,0),v(12,30)]);c.strokeStyle='#6d9292';c.lineWidth=4;c.stroke();
  for(const b of ROCKS) dot(b.p,b.r*1.4,'#283b45');
  for(const p of BRUSH) dot(p,5,'#2f5e54');
  BASES.forEach((p,i)=>dot(p,10,i===0?'#2b6768':'#744841'));
  c.strokeStyle='#e2dbba65';c.lineWidth=.9;c.strokeRect(x(focus.x-zoom*.49),z(focus.z-zoom*.34),zoom*.98*xScale,zoom*.68*zScale);
  for(const a of m.actors){
    if(a.hp<=0||!m.visible(a,0)) continue;
    const color=a.team===-1?(a.kind==='camp'?'#ac9988':'#dfa7d7'):TEAM[a.team];
    if(isStructure(a)){
      c.fillStyle=color;
      const s=a.kind==='engine'?4:a.stage===4?2.6:2.2;
      c.fillRect(x(a.p.x)-s,z(a.p.z)-s,s*2,s*2);
    } else if(a.hero){
      dot(a.p,4.8,'#182536');dot(a.p,3.35,color);
      if(a===m.player) dot(a.p,1.55,'#fff7da');
    } else dot(a.p,a.kind==='colossus'?4:a.kind==='catalyst'?3:a.kind==='ward'?2.8:1.35,color);
  }
  for(const e of m.effects) if(e.type==='ping'){
    c.strokeStyle=GOLD;c.lineWidth=1.5;c.beginPath();c.arc(x(e.p.x),z(e.p.z),3+(m.time-e.born)*12,0,Math.PI*2);c.stroke();
  }
}

