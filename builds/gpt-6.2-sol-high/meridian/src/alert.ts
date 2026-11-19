import {distance,lineClear,type Point} from './district.ts';

export type Crime='theft'|'trespass'|'collision'|'discharge';
const severity:Record<Crime,number>={theft:34,trespass:48,collision:23,discharge:16};
export const thresholds=[0,12,34,63,96,131];
export type Phase='Clear'|'Witness reporting'|'Investigating'|'Pursuit'|'Search'|'Cooling';
type Evidence={type:Crime; at:Point; delay:number};
export class Alert {
  heat=0;
  phase:Phase='Clear';
  last:Point={x:0,z:0};
  lost=0;
  pending:Evidence[]=[];
  get tier() { return thresholds.findLastIndex(value=>this.heat>=value); }
  report(type:Crime, at:Point, source:'camera'|'witness'|'none') {
    if (source==='none') return;
    if(source==='camera') this.identify(type,at);
    else if(!this.pending.some(e=>e.type===type)) this.pending.push({type,at:{...at},delay:2.4});
  }
  private identify(type:Crime,at:Point) {
    this.heat=Math.min(155,this.heat+severity[type]);
    this.last={...at};
    this.lost=0;
    this.phase=this.tier>=2?'Pursuit':'Investigating';
  }
  step(dt:number,target:Point,units:Point[],hidden=false) {
    this.pending=this.pending.filter(e=>{
      e.delay-=dt;
      if(e.delay>0) return true;
      this.identify(e.type,e.at);
      return false;
    });
    if(this.tier===0) {
      this.phase=this.pending.length?'Witness reporting':'Clear';
      return;
    }
    const seen=units.some(unit=>distance(unit,target)<(hidden?13:27)&&lineClear(unit,target));
    if(seen){this.last={...target};this.lost=0;this.phase='Pursuit';return;}
    this.lost+=dt;
    if(this.lost<2.5) return;
    if(this.phase!=='Cooling') this.phase='Search';
    const away=distance(target,this.last);
    if(this.lost>4 && (away>34+this.tier*4 || this.lost>12+this.tier*2)){
      const rate=this.phase==='Cooling'?18:11;
      this.phase='Cooling';
      this.heat=Math.max(0,this.heat-dt*rate);
      if(this.heat<thresholds[1]) this.reset();
    }
  }
  reset(){this.heat=0;this.lost=0;this.pending=[];this.phase='Clear';}
}
