import {Opponent} from '../src/ai.ts';
import {Simulation} from '../src/simulation.ts';
import {macro,assault} from './commander.mjs';
for(const faction of ['helix','chorus'] as const){
  const s=new Simulation(faction,'Easy'), ai=new Opponent(s);
  let count=0,high=0;
  while(s.tick<20*60*11&&s.winner===null){
    if(s.tick%40===0)macro(s);
    if(s.tick===20*75)assault(s,{x:-10,z:23});
    if(s.tick===20*97)assault(s,{x:12,z:25});
    if(s.tick>=20*110&&s.tick%(20*13)===0)assault(s,{x:39,z:-23});
    if(s.tick%100===0)high=Math.max(high,s.list(0).filter(e=>s.def(e).speed&&e.role!=='worker').length);
    s.drain();ai.step();s.step();count++;
  }
  console.log(faction,{winner:s.winner,seconds:count/20,peakArmy:high,stats:s.sides[0].stats,enemy:s.sides[1].stats,assets:s.list(0).map(e=>e.role).join(' '),hash:s.hash()});
}

