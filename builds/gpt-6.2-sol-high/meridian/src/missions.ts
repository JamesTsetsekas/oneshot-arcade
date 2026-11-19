export type Stage = 'mount'|'ride'|'deliver'|'offer'|'collect'|'evade'|'return'|'free'|'courier';
export type Progress = {stage:Stage;cash:number;trust:number;runs:number};
export type MissionEvent = 'mounted'|'arrived'|'delivered'|'accepted'|'collected'|'escaped'|'returned'|'tookRun'|'ranDelivery';

export const initialProgress = (): Progress => ({stage:'mount',cash:0,trust:0,runs:0});
const graph: Partial<Record<Stage,{event:MissionEvent;next:Stage;pay?:number;trust?:number}>>={
  mount:{event:'mounted',next:'ride'},
  ride:{event:'arrived',next:'deliver'},
  deliver:{event:'delivered',next:'offer',pay:160,trust:1},
  offer:{event:'accepted',next:'collect'},
  collect:{event:'collected',next:'evade'},
  evade:{event:'escaped',next:'return'},
  return:{event:'returned',next:'free',pay:340,trust:2},
  free:{event:'tookRun',next:'courier'},
  courier:{event:'ranDelivery',next:'free',pay:90}
};
export function advance(p:Progress,event:MissionEvent):boolean {
  const node=graph[p.stage];
  if(node?.event!==event) return false;
  p.stage=node.next;
  p.cash+=node.pay??0;
  p.trust+=node.trust??0;
  if(event==='ranDelivery') p.runs++;
  return true;
}
export const stages=new Set(Object.keys(graph));
