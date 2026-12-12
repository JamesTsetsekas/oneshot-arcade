import React,{useLayoutEffect,useRef} from 'react'
import {Match} from './sim'
import {ground,pois,props,clamp} from './world'
import {terrainColor} from './island'
import {rgb} from './mesh'
let base:HTMLCanvasElement
function paint(){
 base=document.createElement('canvas');base.width=base.height=768
 const ctx=base.getContext('2d')!,image=ctx.createImageData(768,768)
 for(let j=0;j<768;j++)for(let i=0;i<768;i++){
  const x=i/2-192,z=192-j/2,h=ground(x,z)
  const col=rgb(h<0?h>-2?'#56cfcf':'#218fb8':terrainColor(x,z))
  for(let k=0;k<3;k++)image.data[4*(i+j*768)+k]=col[k]*226*(.96+.08*(ground(x+1,z-1)-h))
  image.data[4*(i+j*768)+3]=255
 }
 ctx.putImageData(image,0,0)
 ctx.translate(384,384);ctx.scale(2,-2)
 for(const b of props){
  ctx.fillStyle=b.kind==='house'?pois[b.i].color:b.kind==='tree'||b.kind==='pine'?'#247e51':'#61717a'
  if(b.kind==='tree'||b.kind==='pine'){ctx.beginPath();ctx.arc(b.x,b.z,2,0,7);ctx.fill()}
  else{ctx.fillRect(b.x-b.w/2,b.z-b.d/2,b.w,b.d);if(b.kind==='house'){ctx.lineWidth=.7;ctx.strokeStyle='#fff3cd';ctx.strokeRect(b.x-b.w/2,b.z-b.d/2,b.w,b.d)}}
 }
}
export function Chart({m,full=false}:{m:Match,full?:boolean}){
 const ref=useRef<HTMLCanvasElement>(null)
 useLayoutEffect(()=>{
  if(!base)paint()
  const ctx=ref.current!.getContext('2d')!,a=m.viewer
  const s=full?2:a.mode==='land'?6:2.9
  const X=(x:number)=>384+(x-(full?0:a.x))*s,Y=(z:number)=>384-(z-(full?0:a.z))*s
  ctx.fillStyle='#218fb8';ctx.fillRect(0,0,768,768);ctx.drawImage(base,X(-192),Y(192),s*384,s*384)
  if(full){
   ctx.strokeStyle='#ffffff26';ctx.lineWidth=1
   for(let i=0;i<768;i+=96){ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,768);ctx.moveTo(0,i);ctx.lineTo(768,i);ctx.stroke()}
   ctx.setLineDash([10,10]);ctx.strokeStyle='#ffdd53';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(384,Y(-123));ctx.lineTo(384,Y(123));ctx.stroke();ctx.setLineDash([])
  }
  if(!m.practice){
   ctx.fillStyle='#6436c68c';ctx.strokeStyle='white';ctx.lineWidth=full?3:9
   ctx.beginPath();ctx.rect(0,0,768,768);ctx.moveTo(X(m.field.x+m.field.r),Y(m.field.z));ctx.arc(X(m.field.x),Y(m.field.z),m.field.r*s,0,Math.PI*2,true);ctx.fill('evenodd');ctx.stroke()
   ctx.setLineDash([10,7]);ctx.beginPath();ctx.arc(X(m.next.x),Y(m.next.z),m.next.r*s,0,7);ctx.stroke();ctx.setLineDash([])
  }
  if(full)for(const p of pois){
   ctx.textAlign='center';ctx.font='italic 800 24px "Barlow Condensed"';ctx.lineWidth=6;ctx.strokeStyle='#102f4a';ctx.fillStyle='#fff'
   ctx.strokeText(p.name.toUpperCase(),X(p.x),Y(p.z)-25);ctx.fillText(p.name.toUpperCase(),X(p.x),Y(p.z)-25)
  }
  for(const t of [m.marker,m.supply])if(t){
   const x=X(a.x),y=Y(a.z),u=X(t.x),v=Y(t.z)
   const f=full?1:Math.min(1,337/Math.hypot(u-x,v-y))
   ctx.strokeStyle=t===m.marker?'#ffdc21':'#ff7842';ctx.lineWidth=full?5:12
   ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke()
   ctx.fillStyle=ctx.strokeStyle;ctx.strokeStyle='#0d2747';ctx.beginPath();ctx.arc(x+(u-x)*f,y+(v-y)*f,full?12:28,0,7);ctx.fill();ctx.stroke()
  }
  ctx.save();ctx.translate(X(a.x),Y(a.z));ctx.rotate(a.yaw)
  if(!full){ctx.fillStyle='#fff6';ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(-120,-150);ctx.lineTo(120,-150);ctx.fill()}
  const w=full?15:41
  ctx.beginPath();ctx.moveTo(0,-w*1.47);ctx.lineTo(w,w);ctx.lineTo(0,w*.6);ctx.lineTo(-w,w);ctx.closePath();ctx.strokeStyle='#0e263e';ctx.lineWidth=w*.28;ctx.stroke();ctx.fillStyle='#fff';ctx.fill();ctx.restore()
 })
 return <canvas ref={ref} className={full?'largeMap':'mini'} width="768" height="768" onClick={e=>{
  if(!full)return
  const r=e.currentTarget.getBoundingClientRect();m.marker={x:clamp(((e.clientX-r.left)/r.width-.5)*384,-175,175),z:clamp((.5-(e.clientY-r.top)/r.height)*384,-175,175)}
 }} onContextMenu={e=>{e.preventDefault();m.marker=null}}/>
}
