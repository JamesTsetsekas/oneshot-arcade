import {blocks,buildings,manifest,market,repair,route,safehouse,xs,zs,type Point} from './district';
import type {Game} from './simulation';

const places=[{...market,label:'TIDE MARKET'},{...manifest,label:'FOUNDRY ROW'},{...repair,label:'DOCK SERVICE'},{...safehouse,label:'VEY DISPATCH'}];
export function mapScale(canvas:HTMLCanvasElement,game:Game,full:boolean){
  const scale=full?Math.min(canvas.width/334,canvas.height/358):canvas.width/92;
  const center=full?{x:0,z:32}:game.player;
  const x=(v:number)=>canvas.width/2+(v-center.x)*scale,y=(v:number)=>canvas.height/2-(v-center.z)*scale;
  return {scale,x,y,world:(px:number,py:number)=>({x:(px-canvas.width/2)/scale+center.x,z:(canvas.height/2-py)/scale+center.z})};
}

export function paintMap(canvas:HTMLCanvasElement,game:Game,waypoint:Point|null,full=false){
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  const {width:w,height:h}=canvas,{x,y,scale}=mapScale(canvas,game,full);
  const p=game.player,g=game.goal,evade=game.progress.stage==='evade';
  const rect=(x0:number,z0:number,dx:number,dz:number,c:string)=>{
    ctx.fillStyle=c;ctx.fillRect(x(x0-dx/2),y(z0+dz/2),dx*scale,dz*scale);
  };
  ctx.fillStyle='#19342f';ctx.fillRect(0,0,w,h);
  rect(0,-242,550,240,'#2c514e');
  for(let i=0;i<w;i+=22){ctx.fillStyle='#abbea113';ctx.fillRect(i,0,1,h);}
  for(let i=0;i<h;i+=22){ctx.fillStyle='#abbea113';ctx.fillRect(0,i,w,1);}
  rect(0,-121,320,3.5,'#9c9c78');
  for(const line of xs)rect(line,36,18,316,'#465b4c');
  for(const line of zs)rect(0,line,316,18,'#465b4c');
  for(const b of blocks)rect(b.x,b.z,52,52,b.market?'#405d4c':'#29443a');
  for(const b of buildings)rect(b.x,b.z,b.w,b.d,'#3b5345');
  if(game.alert.tier){
    ctx.fillStyle='#df9f4d30';ctx.strokeStyle='#df9f4d9e';ctx.lineWidth=1.5;
    ctx.beginPath(); ctx.arc(x(game.alert.last.x),y(game.alert.last.z),(34+4*game.alert.tier)*scale,0,Math.PI*2);ctx.fill();ctx.stroke();
  }
  const dest=waypoint??(evade?null:g);
  if(dest){
    ctx.strokeStyle=waypoint?'#a9d5dc':'#c9e58a';ctx.lineWidth=full?2.5:2.2;ctx.lineJoin='round';
    ctx.beginPath();ctx.moveTo(x(p.x),y(p.z));
    for(const t of route(p,dest))ctx.lineTo(x(t.x),y(t.z));
    ctx.stroke();
    ctx.save();ctx.translate(x(dest.x),y(dest.z));ctx.rotate(Math.PI/4);
    ctx.fillStyle=ctx.strokeStyle;ctx.fillRect(-3.7,-3.7,7.4,7.4);ctx.restore();
  }
  if(full){
    ctx.font='bold 10px Consolas, monospace';
    for(const q of places){
      ctx.fillStyle='#f3dbac';ctx.fillRect(x(q.x)-2.5,y(q.z)-2.5,5,5);
      const align=q.x>70?'right':'left';
      ctx.textAlign=align;
      ctx.fillText(q.label,x(q.x)+(align==='right'?-8:8),y(q.z)+(q===places[2]?14:-6));
    }
    ctx.textAlign='center';ctx.fillStyle='#83a69a';ctx.font='bold 13px Consolas, monospace';
    ctx.fillText('P O R T   M E R I D I A N',x(0),y(-144));
  }
  ctx.save();ctx.translate(x(p.x),y(p.z));ctx.rotate(p.yaw);
  ctx.fillStyle='#fbf6da';ctx.strokeStyle='#182c25';ctx.lineWidth=1;
  ctx.beginPath();ctx.moveTo(0,-7.5);ctx.lineTo(5,5.6);ctx.lineTo(0,3.25);ctx.lineTo(-5,5.6);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
}
