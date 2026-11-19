let audio:AudioContext|undefined;
export let muted=false;
export function mute(value:boolean) { muted=value; }
export function unlock(){
  try {
    audio??=new AudioContext();
    if(audio.state==='suspended') void audio.resume().catch(()=>{});
  } catch { /* Playback remains optional. */ }
}
export function sound(kind:'click'|'cast'|'ward'|'objective'|'end'|'hit'){
  if(muted||!audio||audio.state!=='running') return;
  const patterns={click:[294,440],cast:[430,260],ward:[470,650,880],objective:[196,294,392,587],end:[196,294,392,493,587],hit:[129,79]};
  const now=audio.currentTime;
  patterns[kind].forEach((hz,i)=>{
    const oscillator=audio!.createOscillator(), envelope=audio!.createGain();
    oscillator.type=kind==='hit'?'triangle':'sine';
    const start=now+i*(kind==='end'?.12:.049);
    oscillator.frequency.setValueAtTime(hz,start);
    oscillator.frequency.exponentialRampToValueAtTime(hz*.93,start+.25);
    envelope.gain.setValueAtTime(.0001,start);
    envelope.gain.exponentialRampToValueAtTime(kind==='click'?.045:.092,start+.016);
    envelope.gain.exponentialRampToValueAtTime(.0001,start+.29);
    oscillator.connect(envelope);envelope.connect(audio!.destination);
    oscillator.start(start);oscillator.stop(start+.3);
  });
}

