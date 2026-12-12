import {Geo,TransformNode,Mesh,type P} from './mesh'
import {TAU} from './world'
import type {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial'
import type {Actor} from './sim'
const navy='#172643',blue='#275477',cyan='#49fafa',dark='#12182d',gold='#ffa527',white='#fff3d8',leather='#974332',tan='#d07941',coral='#ff4922'
export function weapon(g:Geo,id:number){
 const len=[.96,.87,1.05,.83,.63,1.23,.44][id]||.53,c=[white,'#51c8cd','#ff8633',white,'#ffbc39',white,white][id]||cyan
 g.box(0,0,.04,.127,.18,len*.61,navy)
 g.box(0,.048,.09,.143,.102,len*.53,c)
 g.box(0,-.145,0,.084,.21,.098,leather)
 g.bar([0,.035,.13],[0,.035,len*.81],.046,dark)
 g.bar([0,.035,len*.68],[0,.035,len*.78],.062,gold)
 if(id!==6){
  g.box(0,0,-len*.35,.11,.17,.28,leather)
  g.box(0,-.11,len*.23,.105,.25,.16,dark)
  for(let i=0;i<4;i++)g.box(0,.025,len*.34+i*.047,.143,.134,.027,gold)
  g.bar([0,.16,-.09],[0,.16,.19],id===5?.068:.046,navy)
  g.bar([0,.16,-.11],[0,.16,-.09],.043,cyan)
 }
}
export function lootModel(id:number){
 const g=new Geo()
 if(id<0){
  g.box(0,.32,0,1.36,.56,.86,navy)
  g.box(0,.67,0,1.4,.32,.91,gold)
  for(const s of [-1,1]){
   g.box(0,.48,s*.454,1.32,.057,.04,cyan)
   g.box(s*.51,.44,0,.143,.84,.94,white)
   g.box(s*.51,.43,0,.16,.36,1,blue)
   g.group(0,.43,s*.49,()=>{g.box(0,0,0,.36,.36,.09,navy);g.box(0,0,0,.22,.22,.105,cyan)},Math.PI/4)
  }
 }else if(id<7)g.group(0,0,0,()=>weapon(g,id),.24,0,Math.PI/2)
 else if(id===11){g.tube(0,0,0,.23,.23,.29,navy);g.tube(0,0,0,.24,.24,.16,gold);g.ring(0,.16,0,.22,.12,cyan)}
 else{
  const heal=id===7||id===10
  g.tube(0,0,0,.159,.159,.39,heal?coral:'#1cccff',9)
  for(const s of [-1,1]){
   g.tube(0,s*.209,0,.185,.185,.075,heal?white:navy)
   g.box(0,0,s*.157,.2,.066,.035,white)
   if(heal)g.box(0,0,s*.157,.066,.21,.036,white)
  }
  g.tube(0,.27,0,.12,.12,.075,gold)
 }
 return g
}
export function wing(){
 const g=new Geo()
 for(const s of [-1,1]){
  const a:P=[0,.37,.54],b:P=[s*3.56,-.11,-.29],c:P=[s*1.22,.01,-1.02],d:P=[0,.09,-.45]
  g.face([a,b,c],coral);g.face([a,c,d],gold)
  g.face([[s*2.3,.08,-.02],[s*2.79,.01,-.13],[s*1.69,.006,-.9],[s*1.28,.02,-1.01]],white)
  g.bar(a,b,.065,white,.025);g.bar(a,c,.047,navy)
  g.bar([s*.53,-.6,.14],[s*1.98,.09,.08],.026,dark)
  g.bar([s*.53,-.6,.14],[s*.16,.31,.39],.036,navy)
  g.bar(b,[s*3.94,.43,-.75],.087,gold,.015)
 }
 g.blob(0,.31,.27,.55,.39,1.45,navy)
 return g
}
export function skiff(){
 const g=new Geo()
 g.blob(0,0,0,5.6,3.3,13,navy,10);g.blob(0,.58,.52,5.6,2.74,12,white,10)
 g.blob(0,1.4,2.1,4.5,2.8,6,'#237997')
 for(const s of [-1,1]){
  g.group(0,0,0,()=>{
   g.face([[0,0,3],[s*9,.72,-1],[s*7,.47,-3],[0,0,-2]],coral)
   g.face([[0,.08,3],[s*9,.8,-1],[s*8,.72,-2],[0,0,2]],gold)
   g.bar([0,0,3],[s*9,.72,-1],.16,white)
   g.bar([s*9,.72,-1],[s*9.5,2,-2],.18,gold,.04)
  })
  g.bar([s*2,0,-4],[s*2,3,-5],.54,coral,.21)
  for(const i of [2,5]){
   const x=s*i
   g.bar([x,0,-3.4],[x,0,2.3],1,navy,.59)
   g.bar([x,0,-3.3],[x,0,-2.44],1.07,gold)
   g.bar([x,0,-3.49],[x,0,-3.36],.74,cyan)
   g.bar([x,0,-5],[x,0,-3.5],.02,'#aaffff',.62)
  }
 }
 return g
}
export function character(mat:ShaderMaterial,id:number){
 const root=new TransformNode('pilot',mat.getScene()),body=new TransformNode('jacket',mat.getScene());body.parent=root
 const suit=id?[coral,'#b23954','#754996','#e46b22'][id%4]:blue, scarf=id?'#ffe33f':coral
 const g=new Geo()
 g.tube(0,.24,0,.218,.305,.56,suit,9,.68)
 g.blob(0,.46,0,.67,.31,.445,suit)
 g.tube(0,.03,0,.263,.245,.126,leather,9,.74)
 g.box(0,.036,.191,.15,.095,.045,gold)
 for(const s of [-1,1]){
  g.box(s*.232,.04,0,.125,.164,.24,tan)
  g.bar([s*.21,.546,.111],[s*.145,.095,.167],.039,leather)
  g.bar([s*.21,.546,-.086],[s*.145,.08,-.153],.044,tan)
  g.blob(s*.32,.447,0,.251,.269,.32,white)
  g.blob(s*.344,.479,0,.241,.24,.3,id?suit:gold)
 }
 // enamel flight pack, copper retaining straps, luminous compass
 g.box(0,.3,-.213,.366,.43,.184,leather)
 g.box(0,.32,-.281,.33,.377,.15,id?navy:'#e27927')
 for(const s of [-1,1]){
  g.box(s*.15,.329,-.349,.04,.397,.04,'#67362d')
  g.bar([s*.22,.195,-.234],[s*.22,.461,-.234],.058,navy)
  g.bar([s*.22,.39,-.234],[s*.22,.445,-.234],.062,cyan)
 }
 g.bar([0,.348,-.379],[0,.348,-.348],.14,white,.14,12)
 g.bar([0,.348,-.39],[0,.348,-.38],.11,navy,.11,12)
 g.group(0,.35,-.4,()=>g.box(0,0,0,.103,.103,.012,cyan),.785)
 g.box(0,.164,-.372,.166,.024,.01,gold)
 g.tube(0,.569,0,.288,.202,.15,scarf,10,.84)
 g.blob(0,.764,0,.429,.46,.427,navy,10)
 g.blob(0,.751,.105,.452,.277,.399,'#10445a',9)
 g.blob(0,.799,.206,.379,.092,.196,cyan,9)
 g.tube(0,.89,0,.258,.189,.156,id?suit:white,12,1.06)
 g.tube(0,.979,0,.193,.1,.064,id?suit:white,12,1.06)
 g.tube(0,.839,0,.266,.266,.056,navy,12,1.06)
 g.box(0,.854,.227,.368,.043,.184,gold)
 g.bar([0,.892,-.233],[0,1.02,-.024],.048,gold)
 for(const s of [-1,1]){
  g.bar([s*.183,.755,0],[s*.248,.755,0],.105,white)
  g.bar([s*.248,.755,0],[s*.26,.755,0],.073,gold)
  g.box(s*.132,.814,-.214,.075,.042,.05,cyan)
 }
 g.build(mat,'pilot',body)
 const legs:Mesh[]=[],arms:Mesh[]=[]
 for(const s of [-1,1]){
  const l=new Geo()
  l.bar([0,0,0],[.032*s,-.39,.05],.145,navy,.113)
  l.bar([.032*s,-.39,.05],[.052*s,-.74,-.035],.117,suit,.093)
  l.bar([.044*s,-.56,.004],[.047*s,-.635,-.01],.12,tan)
  l.blob(.057*s,-.779,.036,.236,.248,.39,leather)
  l.box(.057*s,-.869,.036,.207,.066,.345,navy)
  l.blob(.034*s,-.402,.119,.198,.216,.12,white)
  const leg=l.build(mat,'boot',root);leg.position.set(s*.121,.9,0);legs.push(leg)
  const arm=new Geo()
  arm.bar([0,0,0],[.063*s,-.267,.112],.102,suit,.083)
  arm.bar([.063*s,-.267,.112],[-s*.092,-.169,.428],.099,white,.073)
  arm.bar([0,-.211,.246],[-s*.072,-.178,.382],.105,tan,.085)
  arm.blob(-s*.092,-.156,.432,.174,.182,.212,navy)
  const m=arm.build(mat,'glove',body);m.position.set(s*.285,.439,.025);arms.push(m)
 }
 const tail=new Geo()
 tail.face([[0,0,0],[-.14,-.091,0],[-.48,-.2,-.22],[-.45,-.026,-.23]],scarf)
 tail.face([[-.48,-.2,-.22],[-.86,-.11,-.41],[-.74,-.05,-.36],[-.89,.056,-.39],[-.45,-.026,-.23]],scarf)
 tail.face([[-.17,-.089,-.054],[-.25,-.23,-.19],[-.54,-.32,-.51],[-.47,-.196,-.4]],'#ff9b15')
 const ribbon=tail.build(mat,'silk',body);ribbon.position.set(-.134,.586,-.127)
 const sail=wing().build(mat,'sail',root);sail.position.y=2.51
 let gun:Mesh|undefined,last=-2
 function pose(a:Actor,time:number,menu=false){
  const air=a.mode!=='land',glide=a.mode==='wing',stride=air?.45:a.speed>.1?Math.sin(a.stride)*Math.min(.86,a.speed*.11):.04
  const armed=a.held&&a.held.id<7&&!air?a.held.id:-1
  if(armed!==last){gun?.dispose();last=armed
   if(armed>=0){const geo=new Geo();weapon(geo,armed);gun=geo.build(mat,'gear',body)}
  }
  const kick=a.flash>0?.09:0
  if(gun){gun.position.set(.22,.38,.448-kick);gun.rotation.x=-a.pitch+(a.busy?.81:0)-kick}
  for(let j=0;j<2;j++){
   const s=j*2-1
   legs[j].rotation.x=a.slide>0?-1.3:s*stride+(air?.5:0)
   legs[j].rotation.z=s*(a.crouch?.51:.098)
   arms[j].rotation.z=glide?s*2:air?s*1.22:0
   arms[j].rotation.x=air?0:armed===-1?-s*stride+.79:-.27-a.pitch*.63+(a.busy?.72:0)
   arms[j].rotation.y=air?0:j?0:.64
  }
  body.position.y=(a.crouch?.53:.912)+Math.abs(stride)*.074+.01*Math.sin(time*3)
  body.rotation.x=air&&!glide?1.05:a.slide>0?-.45:a.speed>5?.22:0
  body.rotation.y=menu?-.18:0
  ribbon.rotation.x=.16*Math.sin(time*5)+.11;ribbon.rotation.y=.12*Math.cos(time*4)-a.speed*.09
  sail.setEnabled(glide);sail.rotation.z=.048*Math.sin(time*2)
 }
 return {root,pose}
}
