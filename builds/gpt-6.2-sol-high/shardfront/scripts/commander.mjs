// A reproducible playthrough that uses the same command interface as the UI.
export function macro(sim){
  const t=sim.tick/20,near={x:-25,z:23};
  const orders=(ids,kind,rest={})=>sim.issue(0,{ids,kind,...rest});
  const units=sim.list(0), workers=sim.list(0,'worker');
  const build=(role,point,repeat=false)=>{
    if(units.some(e=>e.role===role&&(repeat?!sim.ready(e):true)))return;
    const worker=workers.filter(e=>e.orders[0]?.kind!=='repair'&&e.cargo===0).sort((a,b)=>{
      const p=sim.point(a.id),q=sim.point(b.id);
      return Math.hypot(p.x-point.x,p.z-point.z)-Math.hypot(q.x-point.x,q.z-point.z);
    })[0];
    if(!worker)return;
    for(const [x,z] of [[0,0],[0,-3],[0,3],[-3,0],[3,0],[-5,0],[5,0],[-4,4],[4,-4]]){
      if(orders([worker.id],'build',{role,point:{x:point.x+x,z:point.z+z}}).ok)return;
    }
  };
  if(t>2)build('yard',{x:-31,z:21});
  if(t>8)build('tap',{x:-36,z:13});
  if(t>30)build('tech',{x:-30,z:14});
  if(t>48&&sim.list(0,'core').length===1){
    build('core',{x:-22,z:26},true);
    if(t<82&&sim.list(0,'core').length===1)return;
  }
  if(t>28&&sim.list(0,'turret').length<1)build('turret',{x:-21,z:18});
  const cap=sim.cap(0);
  if(sim.used(0)+sim.pending(0)>=cap-3){
    const count=sim.list(0,'node').length;
    const p=[{x:-35,z:29},{x:-35,z:7},{x:-27,z:28},{x:-22,z:13},{x:-19,z:20},{x:-13,z:28}][count];
    if(p)build('node',p,true);
  }
  if(t>64&&sim.list(0,'yard').length<2)build('yard',{x:-32,z:29},true);
  if(t>133&&sim.list(0,'yard').length<3)build('yard',{x:-25,z:19},true);
  for(const core of units.filter(e=>e.role==='core'&&sim.ready(e))){
    if(workers.length<15&&core.queue.length===0&&t>7)orders([core.id],'train',{role:'worker'});
  }
  const tap=sim.list(0,'tap').find(e=>sim.ready(e));
  if(tap){
    const vent=sim.ventFor(sim.point(tap.id));
    const crew=workers.filter(w=>w.orders[0]?.kind==='gather'&&w.orders[0]?.target===vent?.id);
    if(vent&&crew.length<3){
      const w=workers.find(w=>w.orders[0]?.kind==='gather'&&w.orders[0]?.target!==vent.id&&w.cargo===0);
      if(w)orders([w.id],'gather',{point:vent,target:vent.id});
    }
  }
  const tech=sim.list(0,'tech').find(e=>sim.ready(e));
  if(tech&&t>64&&!sim.sides[0].stats.upgrade&&!tech.queue.length)orders([tech.id],'upgrade');
  for(const yard of units.filter(e=>e.role==='yard'&&sim.ready(e))){
    if(!yard.rally)orders([yard.id],'rally',{point:near});
    if(yard.queue.length>=2||sim.used(0)+sim.pending(0)>=cap+2)continue;
    const n=sim.sides[0].stats.created+yard.id;
    const holdFlux=tech&&t>=63&&!tech.queue.length&&!sim.sides[0].stats.upgrade;
    const role=holdFlux?'line':n%7===0?'elite':n%5===0?'siege':n%4===0?'heavy':n%3===0?'support':'line';
    if(!orders([yard.id],'train',{role}).ok)orders([yard.id],'train',{role:'line'});
  }
  const scout=sim.list(0,'scout')[0];
  if(scout&&t>24&&t<27&&!scout.orders.length)orders([scout.id],'move',{point:{x:-9,z:-14}});
  for(const worker of workers){
    if(worker.orders.length)continue;
    const node=sim.oreNode(sim.point(worker.id),0);
    if(node)orders([worker.id],'gather',{point:node,target:node.id});
  }
}
export function assault(sim,target){
  const ids=sim.list(0).filter(e=>sim.def(e).speed&&e.role!=='worker'&&e.role!=='scout').map(e=>e.id);
  if(ids.length)sim.issue(0,{ids,kind:'advance',point:target});
  return ids;
}



