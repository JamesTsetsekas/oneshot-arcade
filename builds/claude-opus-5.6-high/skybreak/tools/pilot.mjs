/** Browser automation helpers shared by the end-to-end check, benchmark and captures. They drive the real client through its ?debug handle. */
export const helpers = (p) => {
  const g = (f, a) => p.evaluate(`(${f})(window.__skybreak,${JSON.stringify(a ?? null)})`), sleep = (ms) => p.waitForTimeout(ms);
  const put = (sim) => g((G, s) => { G.net.transport.w.postMessage({ t: 'put', sim: s }); }, sim), warp = (s) => g((G, s) => { G.net.transport.w.postMessage({ t: 'warp', s }); }, s);
  const look = (yaw, pitch = 0) => g((G, a) => { G.yaw = a[0]; G.pitch = a[1]; }, [yaw, pitch]);
  /** Quick Drop up to the moment the skiff is under way. */
  const begin = async () => { await p.click('text=Quick Drop'); await sleep(600); await p.keyboard.press('Enter'); await p.waitForFunction(() => window.__skybreak.net.phase === 'flight', null, { timeout: 12000 }); await sleep(3300); };
  /** Jump at the closest approach to a point, dive and glide to it, as a player would. */
  const drop = async (tx, tz) => {
    await g((G, a) => { window.T = a; window.D = 1e9; }, [tx, tz]);
    await p.waitForFunction(() => { const G = window.__skybreak, k = G.net.skiff, t = (G.net.serverNow - k.t0) / (k.t1 - k.t0); if (G.net.serverNow < k.open) return false; const d = Math.hypot(k.x0 + (k.x1 - k.x0) * t - T[0], k.z0 + (k.z1 - k.z0) * t - T[1]), r = d > window.D || t > 0.8; window.D = d; return r; }, null, { timeout: 45000 });
    await p.keyboard.press('Space');
    await g((G) => { window.I = setInterval(() => { const d = Math.hypot(T[0] - G.pos.x, T[1] - G.pos.z); G.yaw = Math.atan2(T[0] - G.pos.x, T[1] - G.pos.z); G.pitch = d < 60 ? -1.3 : -0.5; }, 16); });
    await p.keyboard.down('KeyW'); await p.waitForFunction(() => [0, 1].includes(window.__skybreak.net.sim?.mode), null, { timeout: 45000 }); await p.keyboard.up('KeyW');
    await g((G) => { clearInterval(window.I); G.pitch = 0; });
  };
  /** A simple autopilot: loots, heals, rotates and fights through the ordinary input layer. */
  const auto = () => g(PILOT);
  return { g, sleep, put, warp, look, begin, drop, auto };
};
const PILOT = (G)=>{ let stuck=0,lx=0,lz=0,strafe=0,wp=null,ld=0; const I=G.input,set=(c,on)=>{ if(on) I.press(c); else I.release(c); }; window.log=[];
 window.A=setInterval(()=>{ const n=G.net,s=n?.sim; if(!s||n.phase==='staging'||s.mode===5||s.mode===6||s.mode===7){return;} const C=G.cam,W=G.world; const has=s.slots.some(k=>k&&k.k===0);
  const gi=s.slots.findIndex(k=>k&&k.k===0&&(k.n>0||s.ammo[[0,0,1,1,0,2,2,0,3][k.id]]>0)); 
  let t=null,bd=95; if(gi>=0) for(const a of G.net2.values()){ if(a.mode===6||a.mode===7) continue; const d=Math.hypot(a.x-s.x,a.z-s.z); if(d<bd&&W.col.clear(C.x,C.y,C.z,a.x,a.y+1.2,a.z)){bd=d;t=a;} }
  const heal=s.slots.findIndex(k=>k&&k.k===1&&((k.id<2&&s.hp<65)||(k.id===2&&s.reserve<26)));
  if(t){ G.slot=gi; const rx=t.x-C.x,rz=t.z-C.z,h=t.y+1.15-C.y,dd=Math.hypot(rx,rz); const e=0.012; G.yaw=Math.atan2(rx+t.vx*.08,rz+t.vz*.08)-s.recY+(Math.random()-.5)*e; G.pitch=Math.atan2(h,dd)-s.recP*.8+(Math.random()-.5)*e; set('Mouse2',bd>9); set('Mouse0',(performance.now()%500)<420); strafe=Math.sin(performance.now()/700); set('KeyA',strafe<-.2);set('KeyD',strafe>.2);set('KeyW',bd>40);set('ShiftLeft',false); window.fight=performance.now(); return; }
  set('Mouse2',false);
  const f=n.storm, out=f&&Math.hypot(s.x-f.bx,s.z-f.bz)>f.br*.85; let goal=null;
  if(heal>=0&&!out){ G.slot=heal; set('Mouse0',(performance.now()%600)<200); set('KeyW',false); return; } set('Mouse0',false); if(gi>=0)G.slot=gi;
  let best=1e9; const full=s.slots.every(k=>k); for(const l of n.loot.values()){ if(l.s.k===0&&s.slots.filter(k=>k&&k.k===0).length>=2)continue; if(full&&l.s.k!==2)continue; if(l.s.k===2&&s.ammo[l.s.id]>60)continue; if(Math.abs(l.y-s.y)>2)continue; if(window.bad?.has(l.id))continue; const d=Math.hypot(l.x-s.x,l.z-s.z)*(l.s.k===0&&!has?.4:1); if(d<best&&d<60){best=d;goal={x:l.x,z:l.z,id:l.id};} } for(const b of n.boxes.values()) if(!b.open&&Math.abs(b.y-s.y)<2&&!window.bad?.has(b.id)){const d=Math.hypot(b.x-s.x,b.z-s.z)*.7; if(d<best&&d<70){best=d;goal={x:b.x,z:b.z,id:b.id};}}
  if((out&&has)||!goal) goal=f?{x:f.bx,z:f.bz,id:0}:{x:0,z:0,id:0}; if(G.focus&&(G.focus.kind==='box'||(G.focus.kind==='loot'&&!full))&&performance.now()-ld>300){ld=performance.now();I.press('KeyE');setTimeout(()=>I.release('KeyE'),60);}
  const mv=Math.hypot(s.x-lx,s.z-lz); lx=s.x;lz=s.z; stuck=mv<.12?stuck+1:Math.max(0,stuck-.5); if(stuck>12){ (window.bad??=new Set()).add(goal.id); wp=Math.random()<.5?1:-1; stuck=-25; } let y=Math.atan2(goal.x-s.x,goal.z-s.z); if(stuck<0) y+=wp*1.5; const dy=Math.atan2(Math.sin(y-G.yaw),Math.cos(y-G.yaw)); G.yaw+=dy*.35; G.pitch*=.8; set('KeyA',false);set('KeyD',false); const close=Math.hypot(goal.x-s.x,goal.z-s.z)<1.1&&goal.id; set('KeyW',!close); set('ShiftLeft',best>6||out); set('Space',stuck>4&&Math.floor(performance.now()/250)%2===0);
 },50); };
