import type {Save} from './game'
export function pack(save:Save){
 const json=JSON.stringify(save)
 let n=5381
 for(let i=0;i<json.length;i++)n=Math.imul(n,33)^json.charCodeAt(i)
 return {version:1,json,n,when:Date.now()}
}
export function unpack(data:ReturnType<typeof pack>|undefined):Save|null{
 try{
  if(data?.version!==1)return null
  const s:Save=JSON.parse(data.json)
  return pack(s).n===data.n&&s.zones.length===5&&s.zones[s.z]&&s.skills.length===15?s:null
 }catch{return null}
}
export class Vault{
 db?:IDBDatabase
 async load(){
  const req=indexedDB.open('ashfall-covenant-v1',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('warden')
  this.db=await new Promise<IDBDatabase>((ok,no)=>{req.onsuccess=()=>ok(req.result);req.onerror=no})
  const store=this.db.transaction('warden').objectStore('warden')
  const read=(key:string)=>new Promise<ReturnType<typeof pack>>((ok,no)=>{let q=store.get(key);q.onsuccess=()=>ok(q.result);q.onerror=no})
  const [main,bak]=await Promise.all([read('main'),read('backup')])
  return {save:unpack(main)??unpack(bak),recovered:!!main&&!unpack(main),when:unpack(main)?main.when:bak?.when}
 }
 store(s:Save){
  if(!this.db)return
  const data=pack(s),tx=this.db.transaction('warden','readwrite'),obj=tx.objectStore('warden'),read=obj.get('main')
  read.onsuccess=()=>{if(unpack(read.result))obj.put(read.result,'backup');obj.put(data,'main')}
  return tx
 }
}
export class AudioBus{
 ctx?:AudioContext
 on=true;voices=0
 start(){
  if(!this.ctx)this.ctx=new AudioContext()
  if(this.ctx.state==='suspended')void this.ctx.resume()
 }
 note(freq:number,end:number,d:number,vol:number,wave:OscillatorType='sine',delay=0){
  const a=this.ctx
  if(!a||!this.on||this.voices>23)return
  const t=a.currentTime+delay,osc=a.createOscillator(),gain=a.createGain()
  osc.type=wave;osc.frequency.setValueAtTime(freq,t);osc.frequency.exponentialRampToValueAtTime(end,t+d)
  gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(vol,t+Math.min(d*.3,.047));gain.gain.exponentialRampToValueAtTime(.0001,t+d)
  osc.connect(gain);gain.connect(a.destination);osc.start(t);osc.stop(t+d+.01);this.voices++;osc.onended=()=>this.voices--
 }
 sound(key:string){
  switch(key){
   case 'warn':this.note(151,335,.43,.039,'triangle');break
   case 'hit':this.note(154,29,.32,.21,'triangle');this.note(1411,85,.102,.052,'sawtooth');break
   case 'hurt':this.note(120,27,.42,.13,'sawtooth');break
   case 'swing':this.note(294,56,.19,.053,'triangle');break
   case 'level': [220,330,440,660,880].forEach((f,i)=>this.note(f,f*.997,1.43,.07,'sine',.09*i));break
   case 'heal':this.note(250,920,.44,.054);break
   default:this.note(880,880,.39,.057);this.note(1320,1320,.49,.041,'sine',.06)
  }
 }
 ambient(z:number,boss:boolean,t:number){
  const f=(boss?49:z?55:73.42)*[1,1,1.2,.888,1,1.5,.888,.75][t%8]
  this.note(f,f*.997,4,.056,'triangle')
  this.note(f*1.5,f*1.495,4,.031)
  if(t%3===0)this.note(f*4,f*4,3,.035)
 }
}

