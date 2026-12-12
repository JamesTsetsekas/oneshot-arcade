export const step=1/64
export const names=["You","Echo","Solis","Koa","Vesper","Flint","Nox","Rift","Mica","Oriel"]
export const guns=[
 {name:"P-5 Vela",type:"Sidearm",price:0,mag:15,power:29,delay:.21,reload:1.45,speed:5.2,kick:.78},
 {name:"Kite-9",type:"SMG",price:1250,mag:32,power:22,delay:.076,reload:1.7,speed:5,kick:.72},
 {name:"Aster 4",type:"Rifle",price:2650,mag:30,power:35,delay:.102,reload:2,speed:4.7,kick:1},
 {name:"Krait 7",type:"Heavy rifle",price:2900,mag:24,power:44,delay:.145,reload:2.3,speed:4.7,kick:1.42},
 {name:"Sable DMR",type:"Scoped rifle",price:3100,mag:12,power:62,delay:.32,reload:2.25,speed:4.3,kick:1.6}
]
export const gear=[...guns.map(g=>[g.name,g.price] as const),["Vest",650],["Vest + helmet",1000],["Disarm kit",400],["Veil canister",300]]
export function gun(id:number){return {id,ammo:guns[id].mag,reserve:guns[id].mag*3}}
export function loadout(){return {slots:[gun(0),gun(0)],armor:0,helmet:false,kit:false,veil:false}}
export type Input = {forward:number,right:number,walk:boolean,crouch:boolean,jump:boolean,fire:boolean,use:boolean}
export function idle():Input{return {forward:0,right:0,walk:false,crouch:false,jump:false,fire:false,use:false}}
export const recoil=[0,.12,.35,.55,.95,1.1,.75,.42,-.1,-.6,-.9,-1.05,-.52,.2,.65,.93]
export const ruleset="annex-1"

