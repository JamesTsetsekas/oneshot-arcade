import type {Actor,Fx} from "./sim"
import {dist,clear,clamp} from "./map"
export class AudioBus{
 ctx?:AudioContext; noise?:AudioBuffer;level=.45
 enable(){
  if(!this.ctx){
   this.ctx=new AudioContext()
   this.noise=this.ctx.createBuffer(1,this.ctx.sampleRate,this.ctx.sampleRate)
   const a=this.noise.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1
  }
  this.ctx.resume().catch(()=>{})
 }
 play(e:Fx,listener:Actor){
  const c=this.ctx
  if(!c||!this.level)return
  const point=e.kind==="beep"?{x:e.x!,z:e.z!}:e.p
  const d=dist(point,listener),pan=clamp(((point.x-listener.x)*Math.cos(listener.yaw)+(point.z-listener.z)*Math.sin(listener.yaw))/(d||1),-1,1)
  const volume=this.level*(clear(point,listener)?1:.48)/(1+d*.103)
  function tone(hz:number,to:number,t:number,g:number,delay=0,noise=false,local=false){
   const source=noise?c!.createBufferSource():c!.createOscillator(),filter=c!.createBiquadFilter()
   const gain=c!.createGain(),pos=c!.createStereoPanner(),start=c!.currentTime+delay
   pos.pan.value=local?0:pan
   if(source instanceof OscillatorNode){
    source.type="sine";source.frequency.setValueAtTime(hz,start);source.frequency.exponentialRampToValueAtTime(to,start+t)
   }else{source.buffer=buffer!;filter.frequency.value=hz;filter.Q.value=.35}
   gain.gain.setValueAtTime((local?level:volume)*g,start)
   gain.gain.exponentialRampToValueAtTime(.0001,start+t)
   source.connect(filter).connect(gain).connect(pos).connect(c!.destination)
   source.start(start);source.stop(start+t+.01)
  }
  const buffer=this.noise,level=this.level
  switch(e.kind){
   case "shot":tone(5300-e.p.weapon.id*540,0,.159,1.22,0,true);tone(228,46,.22,.79);tone(810,0,.44,.75,.028,true);break
   case "step":if(d<18)tone(490,0,.13,.64,0,true);break
   case "reload":tone(2700,0,.155,.38,0,true);tone(1400,0,.19,.56,.64,true);tone(3800,0,.1,.28,.8,true);break
   case "hit":if(!e.p.id){tone(1140,520,.096,.24);tone(3500,0,.08,.32,0,true)}break
   case "kill":if(!e.p.id){tone(668,920,.2,.31);tone(1460,1200,.27,.23,.085)}break
   case "veil":tone(1320,0,.95,.8,0,true);break
   case "beep":tone(1240,1280,.132,.4);break
   case "link":case "take":tone(432,775,.32,.29);break
   case "arm":case "go":tone(420,820,.46,.3,0,false,true);break
   case "won":case "lost":[1,1.25,1.5].forEach((n,i)=>tone(e.kind==="won"?440*n:370/n,e.kind==="won"?440*n:370/n,.7,.25,i*.125,false,true))
  }
 }
}
