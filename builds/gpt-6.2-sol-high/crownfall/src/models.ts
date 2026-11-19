import * as T from 'three';
import type { Actor } from './sim.ts';
import { GOLD, piece, TEAM } from './world.ts';

export function actorModel(a:Actor) {
  const root=new T.Group(), body=new T.Group();root.add(body);
  const tint=a.team===-1?'#e6a4e0':TEAM[a.team], light='!'+tint;
  const p=(...args:Parameters<typeof piece> extends [T.Object3D,...infer R]?R:never)=>piece(body,...args);
  let crest:T.Mesh|undefined,legs:T.Mesh[]=[];
  if(a.hero){
    const id=a.hero.def.id, cloth=a.hero.def.color;
    const broad=id==='brannoch'||id==='kesh', slender=id==='vey'||id==='ilyra';
    const w=broad?1.38:slender?.74:.94;
    const ring=piece(root,'ring',light,0,.11,0,1.88,1.88,1.88);ring.rotation.x=-Math.PI/2;
    legs=[-1,1].map(s=>p('box','#353840',s*w*.23,.42,-.04,.32,.73,.45,0,s*.1));
    p('hex','#484657',0,.86,0,w*.85,.42,.57);
    p('rock',cloth,0,1.32,0,w*1.14,1.36,.87,.32);
    p('box','#c9ac7c',0,1.06,.34,w*.87,.14,.17);
    p('hex',id==='oru'?'#e4ded0':'#e4bb92',0,1.99,.08,.62,.64,.62,.25);
    p('box','#302d40',0,2.01,.37,.39,.105,.08);
    p('box',light,0,2.025,.418,.22,.044,.018);
    for(const s of [-1,1]){
      p('rock',cloth,s*w*.59,1.56,-.02,.65,.56,.66,.18,s*-.25);
      p('box','#786d73',s*w*.67,1.21,.035,.24,.61,.28,.2,s*.16);
    }
    if(id==='suri'){
      p('cone','#9a4839',0,1.46,-.45,1.25,1.79,.56,0,.25);
      p('cone','#b47549',0,2.37,.05,1.06,.69,.97,.28);
      p('box','#b69965',.62,1.23,.58,.32,.36,1.64,-.1);
      p('diamond','!#ffd99b',.62,1.33,1.39,.36,.45,.4,.1);
      p('gem','#8ea5ad',-.49,1.02,-.45,.68,.88,.64);
    } else if(id==='brannoch'){
      p('hex','#8d7765',0,2.23,0,.83,.38,.77);
      p('box','#ecc485',.86,1.13,.44,.16,1.7,.19,0,.42);
      p('box','#978775',.57,2.01,.55,1.13,.54,.6,.2,.12);
      p('diamond','#ceb994',-.87,1.22,.33,.74,.26,1.2,.1,.1);
    } else if(id==='oru'){
      for(const s of [-1,1]){
        p('gem','#d9ddbe',s*.77,1.43,-.41,.72,1.63,.39,-s*.48,-s*.62);
        p('gem','#549599',s*.54,.9,-.45,.56,.83,.31,s*.43,s*.26);
        p('gem','!#c2ffdd',s*.21,2.44,-.05,.12,.47,.15,0,s*.31);
      }
    } else if(id==='kesh'){
      p('cone','#526c55',0,2.36,-.15,.8,1.22,.52,.4,.29);
      p('gem','#c5ca78',.91,1.34,.45,.43,1.52,.52,.1,.8);
      p('rock','#6c8e49',-.04,1.48,-.62,1.29,1.28,.48);
    } else if(id==='ilyra'){
      p('cone','#655783',0,1.08,-.23,1.22,1.83,.71);
      p('diamond','#ddcafa',0,2.3,.01,1.04,.19,.93);
      p('box','#d5b084',.64,1.19,.35,.1,2.07,.1,0,.14);
      crest=p('gem','!#edd6ff',.49,2.43,.35,.53,.64,.51);
    } else {
      p('diamond','#b278af',0,2.2,0,.72,.44,.8,.22);
      p('cone','#7b456d',-.12,1.44,-.41,1.19,1.64,.55,0,-.29);
      for(const s of [-1,1]) p('gem','!#fbc8e8',s*.67,1.09,.57,.24,.72,.26,s,.73*s);
    }
  } else if(a.kind==='tower'){
    p('hex','#514f55',0,.24,0,3.5,.48,3.5,.26);
    p('hex','#a2957a',0,.57,0,3.04,.45,3.04,.26);
    p('hex','#b1a181',0,1.33,0,1.98,1.62,1.98,.26);
    p('hex','#6d706d',0,2.20,0,1.44,2.12,1.44);
    p('hex','#c0a777',0,2.78,0,2.73,.4,2.73,.26);
    p('hex','#715e57',0,3.02,0,1.78,.17,1.78);
    for(let j=0;j<4;j++){
      const angle=j*Math.PI/2+.26,x=Math.cos(angle),z=Math.sin(angle);
      p('box','#c3ad83',x*.91,1.72,z*.91,.38,2.12,.42,-angle,.17);
      p('box',light,x*.86,2.56,z*.86,.17,.32,.17,-angle);
      p('cone','#ae956d',x,3.18,z,.53,.77,.53,-angle);
    }
    crest=p('gem',light,0,3.71,0,1.49,1.78,1.49,.34);
    p('ring','#bf9c66',0,3.73,0,1.95,1.95,1.95,.22,.25);
    if(a.stage===4) body.scale.setScalar(1.13);
  } else if(a.kind==='seal'||a.kind==='engine'){
    const engine=a.kind==='engine', size=engine?1.45:1;
    p('hex','#716b67',0,.31,0,4.67,.56,4.26,.28);
    p('hex','#c6ab84',0,.65,0,3.8,.5,3.8,.28);
    p('hex','#524d62',0,1,0,2.9,.48,2.9,.28);
    crest=p('gem',light,0,2.69,0,2.14,3.2,2.14,.46);
    p('ring','#b79865',0,2.39,0,3.9,3.9,3.9,.29,.27);
    for(let i=0;i<4;i++){
      const u=i*Math.PI/2+.25;
      p('box','#a89170',Math.sin(u)*1.46,1.25,Math.cos(u)*1.46,.37,2.35,.42,u,-.17);
      p('gem',light,Math.sin(u)*1.46,2.53,Math.cos(u)*1.46,.39,.65,.39,u);
    }
    body.scale.setScalar(size);
  } else if(a.kind==='ward'){
    p('hex','#b7a170',0,.42,0,.34,.88,.34);
    crest=p('gem',light,0,1.16,0,.48,.73,.48);
    const ring=piece(root,'ring',light,0,.12,0,1.3,1.3,1.3);ring.rotation.x=-Math.PI/2;
  } else if(a.team===-1){
    const big=a.kind==='colossus', camp=a.kind==='camp', k=big?1.74:camp?.78:1.08;
    p('rock',big?'#67546e':'#567373',0,1.25,0,2.6,2.28,2.22,.23);
    p('hex','#8b7b7b',0,.46,0,2.1,.7,1.89,.2);
    p('rock','#ad8e9e',0,2.15,.32,1.53,1.28,1.42,.33);
    p('gem','!#f6addd',0,2.41,1.08,.46,.53,.39);
    for(const s of [-1,1]){
      p('rock','#7e697c',s*1.28,1.38,.14,1.23,1.89,1.16,.16,s*.28);
      p('gem',big?'!#e68bc4':'#eba6c4',s*1.14,2.48,-.25,.66,1.52,.65,.23,-s*.28);
      p('box','#514b61',s*.63,.31,.27,.55,.6,.73);
    }
    body.scale.setScalar(k);
  } else {
    const tall=a.kind==='vanguard', siege=a.kind==='siege', ranged=a.kind==='bolt';
    const k=tall?1.25:siege?1.13:ranged?.73:.83;
    legs=[-1,1].map(s=>p('box','#484b58',s*.23,.24,-.03,.26,.43,.33));
    p('hex',a.team===0?'#5c9294':'#9e5a51',0,.66,0,.94,.72,.83,.26);
    p('hex','#d8be8e',0,1.13,.08,.65,.42,.62,.26);
    p('box',light,0,1.135,.38,.43,.09,.017);
    if(ranged) p('box','#c7a66f',.4,.67,.57,.21,.2,1.04,.2);
    else if(siege) p('box','#99846f',0,.82,.43,.62,.36,1.22);
    else {
      p('box','#cca878',.43,.66,.38,.11,.92,.19,0,.3);
      p('diamond',a.team===0?'#8ad4c7':'#ed9979',-.46,.63,.36,.5,.65,.19,.21);
    }
    if(tall) p('cone','!'+GOLD,0,1.65,0,.68,.8,.68);
    body.scale.setScalar(k);
  }
  return {root,body,crest,legs};
}

