import type {MatchEvent} from './simulation.ts';
export class Mixer{
  context?:AudioContext;
  master?:GainNode;
  music?:GainNode;
  level=.42;
  available=true;
  nextChord=0;
  chord=0;
  voices=0;
  lastSound=0;
  wake(){
    if(!this.available)return;
    try{
      if(!this.context){
        this.context=new AudioContext();
        this.master=this.context.createGain();this.master.gain.value=this.level;
        this.master.connect(this.context.destination);
        this.music=this.context.createGain();this.music.gain.value=.28;this.music.connect(this.master);
      }
      void this.context.resume();
    }catch{this.available=false}
  }
  volume(v:number){this.level=v;if(this.master&&this.context)this.master.gain.setTargetAtTime(v,this.context.currentTime,.08)}
  tone(frequency:number,end:number,duration:number,peak:number,type:OscillatorType='sine',delay=0,pan=0,music=false){
    const ctx=this.context;
    if(!ctx||!this.master||ctx.state!=='running'||this.voices>=27||this.level===0)return;
    const start=ctx.currentTime+delay, osc=ctx.createOscillator(),gain=ctx.createGain(),panner=ctx.createStereoPanner();
    osc.type=type;osc.frequency.setValueAtTime(frequency,start);osc.frequency.exponentialRampToValueAtTime(Math.max(1,end),start+duration);
    gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(Math.max(.0002,peak),start+Math.min(.09,duration*.16));
    gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
    panner.pan.value=pan;osc.connect(gain);gain.connect(panner);panner.connect(music&&this.music?this.music:this.master);
    osc.start(start);osc.stop(start+duration+.015);this.voices++;
    osc.onended=()=>{osc.disconnect();gain.disconnect();panner.disconnect();this.voices--};
  }
  input(good:boolean){this.tone(good?380:145,good?580:100,good?.085:.14,good?.075:.13,'triangle')}
  notification(ev:MatchEvent,pan:number,volume:number){
    const now=this.context?.currentTime??0;
    if(ev.kind==='shot'){
      if(now-this.lastSound<.066||volume<.12)return;
      const low=ev.role==='siege'?90:ev.side===0?168:256;
      this.tone(low,low*.39,.1+Number(ev.role==='siege')*.23,.22*volume,ev.side===0?'triangle':'sawtooth',0,pan);
      this.lastSound=now;
    }else if(ev.kind==='alert')this.tone(277,185,.34,.13,'triangle');
    else if(ev.kind==='complete'||ev.kind==='capture'){
      this.tone(440,440,.4,.092,'sine');
      this.tone(659,659,.46,.096,'triangle',.105);
    }else if(ev.kind==='death'&&volume>.5&&now-this.lastSound>.095){
      this.tone(83,37,.38,.25*volume,'triangle',0,pan);this.lastSound=now;
    }
  }
  score(battle:boolean){
    const now=this.context?.currentTime??0;
    if(!now||now<this.nextChord)return;
    const progression=[[73.42,110,146.83,174.61],[65.41,98,130.81,164.81],[58.27,87.31,116.54,130.81],[69.3,103.83,138.59,164.81]];
    const chord=progression[this.chord++%progression.length];
    const length=battle?2.8:5;
    this.nextChord=now+length*.91;
    chord.forEach((note,i)=>this.tone(note,note*1.002,length,.17-i*.024,i%2?'sine':'triangle',i*.12,(i-1.5)*.22,true));
    if(battle)for(let i=0;i<4;i++)this.tone(59,41,.3,.11,'sine',i*.64,0,true);
  }
  resolve(win:boolean){
    const notes=win?[261.6,329.6,392,523.2]:[220,207.6,164.8,130.8];
    notes.forEach((n,i)=>this.tone(n,n,.9+i*.13,.18,'triangle',i*.16));
  }
}
