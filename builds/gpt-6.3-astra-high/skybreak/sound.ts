import type {Signal,Actor} from './sim'
import {clamp,dist} from './world'
export class Sound{
 ctx?:AudioContext;volume=.45;noise?:AudioBuffer;lastStep=0;beat=-1
 start(){
  if(!this.ctx){
   this.ctx=new AudioContext()
   const b=this.ctx.createBuffer(1,this.ctx.sampleRate*.5,this.ctx.sampleRate)
   const v=b.getChannelData(0);for(let i=0;i<v.length;i++)v[i]=Math.random()*2-1
   this.noise=b
  }
  void this.ctx.resume()
 }
 tone(freq:number,end:number,len:number,vol:number,pan=0,delay=0,type:OscillatorType|'noise'='sine'){
  const c=this.ctx;if(!c||!this.volume||vol<.001)return
  const t=c.currentTime+delay,g=c.createGain(),p=c.createStereoPanner()
  p.pan.value=clamp(pan,-1,1);p.connect(c.destination);g.connect(p)
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol*this.volume,t+.007);g.gain.exponentialRampToValueAtTime(.0001,t+len)
  if(type==='noise'){
   const s=c.createBufferSource(),f=c.createBiquadFilter();s.buffer=this.noise!;f.type='lowpass'
   f.frequency.setValueAtTime(freq,t);f.frequency.exponentialRampToValueAtTime(end,t+len)
   s.connect(f);f.connect(g);s.start(t);s.stop(t+len)
  }else{
   const s=c.createOscillator();s.type=type;s.frequency.setValueAtTime(freq,t);s.frequency.exponentialRampToValueAtTime(end,t+len)
   s.connect(g);s.start(t);s.stop(t+len)
  }
 }
 play(e:Signal,a:Actor){
  const d=dist(e.p,a),p=Math.sin(Math.atan2(e.p.x-a.x,e.p.z-a.z)-a.yaw),v=e.enemy?.34*clamp(1-d/82,0,1):1
  switch(e.kind){
   case 'shot':this.tone(3800,90,.28,.52*v,p,0,'noise');this.tone(162,39,.24,.56*v,p,0,'triangle');this.tone(2580,550,.1,.1*v,p,.042,'noise');break
   case 'hurt':case 'land':case 'punch':this.tone(128,33,.25,.42);this.tone(500,100,.3,.38,0,0,'noise');break
   case 'slide':case 'sail':this.tone(3300,300,.49,.28,0,0,'noise');break
   case 'spring':this.tone(230,660,.17,.095);break
   case 'break':this.tone(1450,65,.35,.17,0,0,'triangle');break
   case 'shield':case 'head':case 'hit':this.tone(e.kind==='head'?1790:1020,650,.14,.25);break
   case 'victory':case 'kill':case 'cache':case 'pickup':case 'ready':{
    const n=e.kind==='victory'?6:e.kind==='kill'?4:2
    for(let i=0;i<n;i++){const f=[392,587,784,988,1175,1568][i];this.tone(f,f,.36,.14,0,.072*i,'triangle')}
    break
   }
   case 'out':this.tone(262,65,1.8,.35);break
   case 'use':this.tone(800,250,.14,.18,0,0,'noise');this.tone(1318,932,.09,.07,0,.1);break
  }
 }
 tick(a:Actor,t:number){
  if(a.mode==='land'&&a.speed>0&&!a.vy&&t-this.lastStep>1.7/a.speed){
   this.tone(a.wet?2700:690,135,.16,.17,0,0,'noise');this.lastStep=t
  }
  if(a.mode!=='land'&&Math.floor(t*3)!==this.beat){
   this.beat=Math.floor(t*3);const f=[196,293,392,440,493,440,293,246][this.beat%8]
   this.tone(f,f,.61,.075,0,0,'triangle');this.tone(987,399,.5,.04,0,0,'noise')
  }
 }
}