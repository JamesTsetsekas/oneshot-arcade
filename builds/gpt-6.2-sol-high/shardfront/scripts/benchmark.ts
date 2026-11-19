import {performance} from 'node:perf_hooks';
import {Simulation} from '../src/simulation.ts';
const s=new Simulation();
for(const side of [0,1] as const){
  for(let i=0;i<110;i++){
    const x=(side===0?-1:1)*(19+i%11*1.7),z=-12+Math.floor(i/11)*2.7;
    s.spawn(side,i%9===0?'heavy':'line',{x,z});
  }
  s.issue(side,{ids:s.list(side,'line').map(e=>e.id),kind:'advance',point:{x:side===0?15:-15,z:0}});
}
const times:number[]=[];
for(let i=0;i<500;i++){
  const start=performance.now();
  s.step();s.drain();
  times.push(performance.now()-start);
}
times.sort((a,b)=>a-b);
console.log(JSON.stringify({initialCombatUnits:220,ticks:times.length,medianTickMs:+times[250].toFixed(3),p99TickMs:+times[494].toFixed(3),remainingEntities:s.entities.size,hash:s.hash()},null,2));
