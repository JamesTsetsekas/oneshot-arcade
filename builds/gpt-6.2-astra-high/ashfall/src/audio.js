let ctx,master,last=0
export let muted=false
export function enable(){if(!ctx){ctx=new AudioContext();master=ctx.createGain();master.gain.value=.18;master.connect(ctx.destination)}if(ctx.state==='suspended')ctx.resume()}
export function mute(){muted=!muted;if(master)master.gain.value=muted?0:.18}
function note(f,end,d,type='sine',offset=0,vol=.35){const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+offset;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(end,t+d);o.type=type;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.014);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(master);o.start(t);o.stop(t+d+.01)}
export function sound(type){if(!ctx||muted)return;if(type==='cast'){note(240,52,.21,'triangle');note(870,156,.13,'sawtooth',0,.09)}if(type==='hit')note(150,36,.14,'triangle');if(type==='warn')note(126,191,.35,'sine');if(type==='blast'||type==='hurt')note(93,32,.31,'sawtooth',0,.2);if(type==='dash')note(265,610,.16,'triangle',0,.1);if(['level','heal','pickup','zone','win','drop','clear'].includes(type))[311,466,622].forEach((f,i)=>note(f,f*.998,.82,'sine',i*.13,.24))}
export function ambient(t,zone){if(ctx&&t>last){last=t+4.5;const f=[77.78,69.3,58.27][zone];note(f,f*1.001,4.3,'sine',0,.12);note(f*1.5,f*1.49,4,'triangle',.2,.047)}}

