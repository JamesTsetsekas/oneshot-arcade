import { clamp } from "./content.ts";
import type { Signal } from "./simulation.ts";
import type { Vec3 } from "./world.ts";

export class AudioEngine {
  context:AudioContext|null=null;
  gain:GainNode|null=null;
  noise:AudioBuffer|null=null;
  volume=.46;
  enable() {
    if(!this.context) {
      this.context=new AudioContext();
      this.gain=this.context.createGain();
      this.gain.gain.value=this.volume;
      this.gain.connect(this.context.destination);
      this.noise=this.context.createBuffer(1,Math.floor(this.context.sampleRate*.25),this.context.sampleRate);
      const data=this.noise.getChannelData(0);
      for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1;
    }
    if(this.context.state==="suspended") void this.context.resume().catch(()=>{});
  }
  setVolume(value:number) {
    this.volume=value;
    if(this.gain&&this.context) this.gain.gain.setTargetAtTime(value,this.context.currentTime,.04);
  }
  tone(hz:number,to:number,duration:number,loudness:number,type:OscillatorType="sine") {
    if(!this.context||!this.gain) return;
    const t=this.context.currentTime,o=this.context.createOscillator(),g=this.context.createGain();
    o.type=type;o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(to,t+duration);
    g.gain.setValueAtTime(loudness,t);g.gain.exponentialRampToValueAtTime(.0001,t+duration);
    o.connect(g).connect(this.gain);o.start(t);o.stop(t+duration+.02);
  }
  burst(hz:number,duration:number,loudness:number,pan=0) {
    if(!this.context||!this.gain||!this.noise) return;
    const t=this.context.currentTime,source=this.context.createBufferSource(),g=this.context.createGain();
    source.buffer=this.noise;
    const filter=this.context.createBiquadFilter(),stereo=this.context.createStereoPanner();
    filter.type="lowpass";filter.frequency.value=hz;stereo.pan.value=pan;
    g.gain.setValueAtTime(loudness,t);g.gain.exponentialRampToValueAtTime(.0001,t+duration);
    source.connect(filter).connect(g).connect(stereo).connect(this.gain);source.start(t);source.stop(t+duration+.02);
  }
  signal(s:Signal,at:Vec3,yaw:number) {
    if(s.type==="shot") {
      const dx=s.from.x-at.x,dz=s.from.z-at.z,gap=Math.hypot(dx,dz);
      if(gap>116) return;
      const power=s.actor===0?.49:clamp(1-gap/118,.04,.9)*.19;
      this.burst(s.weapon==="longwake"?780:1400,s.weapon==="breakwater"?.18:.094,power,clamp((dx*Math.cos(yaw)-dz*Math.sin(yaw))/Math.max(3,gap),-.85,.85));
      if(s.actor===0) this.tone(s.weapon==="gale"?150:89,44,.13,.31,"triangle");
    } else if(s.type==="loot"&&Math.hypot(at.x-s.at.x,at.z-s.at.z)<6){
      this.tone(580,850,.26,.13,"sine");
      this.tone(910,1110,.3,.065,"triangle");
    } else if(s.type==="hit"&&s.actor===0) {
      this.tone(s.broke?930:s.zone==="shield"?660:490,s.broke?230:290,.12,.16,"triangle");
    } else if(s.type==="hit"&&s.target===0) this.burst(500,.105,.18);
    else if(s.type==="kill"&&s.actor===0) this.tone(430,830,.29,.16,"triangle");
  }
}
