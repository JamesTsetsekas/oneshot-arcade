import type {Game} from './simulation';
export class Sound {
  private ctx?: AudioContext;
  private volume?: GainNode;
  private engineGain?: GainNode;
  private rotor?: OscillatorNode;
  private last=0;
  private lastBeat=-1;
  muted=false;
  start(){
    try{
      if(!this.ctx){
        const c=new AudioContext();this.ctx=c;
        this.volume=c.createGain();this.volume.gain.value=.28;this.volume.connect(c.destination);
        this.engineGain=c.createGain();this.engineGain.gain.value=0;
        const low=c.createBiquadFilter();low.type='lowpass';low.frequency.value=185;
        low.connect(this.engineGain);this.engineGain.connect(this.volume);
        this.rotor=c.createOscillator();this.rotor.type='sawtooth';this.rotor.frequency.value=36;
        this.rotor.connect(low);this.rotor.start();
      }
      void this.ctx.resume().catch(()=>{});
    }catch{ /* Audio is optional. */ }
  }
  tone(freq:number,length=.1,level=.11,type:OscillatorType='triangle',end=freq){
    const c=this.ctx;if(!c||!this.volume||this.muted||c.state!=='running')return;
    const a=c.createOscillator(),v=c.createGain(),t=c.currentTime;
    a.type=type;a.frequency.setValueAtTime(freq,t);a.frequency.exponentialRampToValueAtTime(Math.max(10,end),t+length);
    v.gain.setValueAtTime(level,t);v.gain.exponentialRampToValueAtTime(.001,t+length);
    a.connect(v);v.connect(this.volume);a.start(t);a.stop(t+length+.01);
  }
  update(game:Game,playing:boolean){
    if(!this.ctx||!this.engineGain||!this.rotor)return;
    const v=game.driving,t=this.ctx.currentTime,speed=Math.abs(v?.speed??0);
    this.rotor.frequency.setTargetAtTime((v?.type==='bike'?43:30)+speed*2.85,t,.14);
    this.engineGain.gain.setTargetAtTime(playing&&v&&!this.muted?.09+speed*.002:0,t,.14);
    if(!playing)return;
    const beat=Math.floor(game.time*2);
    if(beat!==this.lastBeat){
      this.lastBeat=beat;
      if(beat%16===0||beat%16===9)this.tone(beat%16===0?130.81:98,.67,.07,'sine');
      if(beat%8===2||beat%8===5)this.tone([392,329.63,293.66,261.63][Math.floor(beat/8)%4],.55,.036,'sine');
      if(game.alert.tier&&beat%2===0)this.tone(433,.25,.037,'sine',306);
    }
    if(game.player.moving>0&&game.time-this.last>.49-Math.min(game.player.moving,7)*.022){
      this.last=game.time;this.tone(73+Math.sin(game.time)*7,.058,.048,'triangle',47);
    }
  }
}
