export class Radio{
 enabled=true;beat=0;next=0;
 start(){if(!this.ctx){const c=this.ctx=new AudioContext();this.out=c.createGain();this.out.gain.value=.18;this.out.connect(c.destination);this.eng=c.createOscillator();this.eg=c.createGain();this.eg.gain.value=0;this.eng.type='triangle';this.eng.connect(this.eg).connect(this.out);this.eng.start()}this.ctx.resume().catch(()=>{})}
 note(f,d,type='sine',vol=.2,delay=0,glide=0){if(!this.ctx||!this.enabled)return;const c=this.ctx,t=c.currentTime+delay,o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(glide)o.frequency.exponentialRampToValueAtTime(glide,t+d);g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(vol,t+.008);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g).connect(this.out);o.start(t);o.stop(t+d+.01);o.onended=()=>{o.disconnect();g.disconnect()}}
 tick(s,playing){if(!this.ctx)return;const t=this.ctx.currentTime;this.out.gain.setTargetAtTime(this.enabled?.21:0,t,.04);this.eg.gain.setTargetAtTime(playing?.14:0,t,.08);this.eng.frequency.setTargetAtTime(40+Math.abs(s.v)%12*4+(s.boosting?19:0),t,.06);
 if(!playing||t<this.next)return;this.next=t+.145;let i=this.beat++%64,root=[110,87.31,130.81,98][i>>4];if(i%4===0)this.note(94,.105,'sine',.7,0,38);if([2,7,10,14].includes(i%16))this.note(root*(i%7===0?1.5:1),.18,'triangle',.6);
 if(i%2===0)this.note(2200+(i%4)*420,.027,'square',.04);if(i%8===4){this.note(145,.09,'triangle',.36);this.note(739,.055,'sawtooth',.075)}if([1,6,11].includes(i%16)){this.note(root*3,.12,'triangle',.32);this.note(root*4,.12,'triangle',.23)}}
 cue(name){if(/tap|expired/.test(name))this.note(131,.2,'sawtooth',.27,0,47);else [440,554,659].forEach((f,i)=>this.note(f,.19,'triangle',.55,i*.067))}
}
