import type {Difficulty,Faction,Side} from './data.ts';
import type {Envelope} from './simulation.ts';
export type Settings={volume:number;edge:boolean;motion:boolean;pan:number;debug:boolean};
export type Replay={faction:Faction;difficulty:Difficulty;tutorial:boolean;winner:Side;tick:number;hash:string;commands:Envelope[]};
export type Profile={history:Replay[];tutorial:boolean;settings:Settings};
export const DEFAULTS:Settings={volume:.42,edge:false,motion:false,pan:1,debug:false};
const KEY='shardfront.frontier.v1';
export function readProfile():Profile{
  try{
    const item=localStorage.getItem(KEY);
    const p=item?JSON.parse(item):{};
    const saved=p.settings??{};
    const settings:Settings={
      volume:Number.isFinite(saved.volume)?Math.max(0,Math.min(1,saved.volume)):DEFAULTS.volume,
      pan:Number.isFinite(saved.pan)?Math.max(.45,Math.min(2,saved.pan)):DEFAULTS.pan,
      edge:saved.edge===true,motion:saved.motion===true,debug:saved.debug===true,
    };
    const history:Replay[]=Array.isArray(p.history)?p.history.filter((r:Replay)=>r&&
      ['helix','chorus'].includes(r.faction)&&['Easy','Normal','Hard'].includes(r.difficulty)&&
      Number.isInteger(r.tick)&&r.tick>0&&(r.winner===0||r.winner===1)&&typeof r.hash==='string'&&
      Array.isArray(r.commands)&&r.commands.every(c=>c?.version===1&&c.command&&Array.isArray(c.command.ids))).slice(0,4):[];
    return {history,tutorial:p.tutorial===true,settings};
  }catch{return {history:[],tutorial:false,settings:{...DEFAULTS}}}
}
export function saveProfile(p:Profile){
  try{localStorage.setItem(KEY,JSON.stringify(p))}catch{/* Private and quota-limited sessions can still play. */}
}
