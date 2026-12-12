import * as T from "three"
import {Batch,V,glow,label} from "./mesh"
import {guns} from "./content"
const black="#101621",dark="#222c38",mid="#425064",light="#97a9b7",shell="#dae2e1",orange="#ff6427",mint="#46fff2"
export function viewmodel(id:number){
 const root=new T.Group(),b=new Batch(),led=new Batch()
 const skin=[light,"#c4c934",shell,"#c45031","#628477"][id],hand=id===0
 const box=(...a:Parameters<Batch["box"]>)=>b.box(...a)
 function sleeve(a:T.Vector3,e:T.Vector3){
  const dir=e.clone().sub(a),axis=dir.clone().normalize(),q=new T.Quaternion().setFromUnitVectors(new V(0,1,0),axis)
  const rot=new T.Euler().setFromQuaternion(q,"YXZ")
  function part(t:number,width:number,len:number,c:string){
   const p=a.clone().addScaledVector(dir,t)
   b.shape(new T.CylinderGeometry(width*.89,width,len,9),c,p.x,p.y,p.z,1,1,1,rot.x,rot.y,rot.z)
  }
  part(.42,.107,dir.length()*.85,dark);part(.77,.09,.143,mid);part(.84,.087,.055,black)
  part(.79,.091,.018,orange);part(.95,.074,.102,black)
  for(let j=0;j<4;j++)part(.63+j*.037,.094,.009,dark)
 }
 // Receiver axis runs toward negative Z, with the rear plate closest to the camera.
 const end=hand?-.77:id===1?-.97:id===4?-1.36:-1.18
 const receiver=hand?-.5:-.58
 const front=hand?-.58:end+.25
 box(black,0,-.102,receiver+.03,.098,.225,.121,-.23,0,0,.018)
 sleeve(new V(.305,-.49,-.18),new V(.043,-.152,receiver+.04))
 box(dark,.042,-.134,receiver+.02,.131,.149,.168,.1,0,0,.032)
 for(let j=0;j<3;j++)box(black,-.019,-.105-j*.035,receiver-.037,.107,.03,.062,0,0,0,.012)
 if(!hand){
  box(dark,0,-.048,-.327,.129,.155,.365,0,0,0,.022)
  box(mid,0,-.032,-.33,.14,.074,.285,0,0,0,.02)
  box(black,0,-.119,-.682,.105,.236,.139,.14,0,0,.012)
  box(mid,0,-.2,-.694,.112,.074,.146,.14,0,0,.009)
  for(let i=0;i<3;i++)box(black,-.054,-.14,-.73+i*.039,.005,.144,.01,.14)
  const l=Math.abs(front+.61)
  box(black,0,0,front+l/2,.119,.124,l,0,0,0,.014)
  box(skin,0,.009,front+l/2,.142,.085,l,0,0,0,.014)
  for(let i=0;i<Math.floor(l/.044);i++){
   box(dark,-.071,.025,front+.026+i*.044,.007,.027,.024,-.15,0,0,.002)
   box(black,0,-.04,front+.02+i*.044,.145,.023,.031)
  }
  const grip=front+.108
  sleeve(new V(-.39,-.41,-.29),new V(-.102,-.109,grip+.035))
  box(dark,-.069,-.084,grip,.154,.14,.194,.1,.03,-.35,.042)
  for(let i=0;i<4;i++){
   box(i%2?dark:black,-.023,-.093,grip-.067+i*.041,.145,.066,.04,0,0,-.15,.015)
   box(mid,-.122,-.077,grip-.067+i*.041,.04,.054,.039,0,0,-.15,.009)
  }
  box(black,-.091,-.016,grip-.01,.063,.059,.152,-.27,0,0,.02)
  box(mid,-.105,-.004,grip-.054,.042,.042,.079,-.27,0,0,.009)
  box(orange,0,0,front+.012,.145,.126,.029,0,0,0,.009)
 }
 b.tube(black,0,0,end+.137,.032,.35,Math.PI/2)
 b.tube(mid,0,0,end+.036,.043,.123,Math.PI/2)
 for(let j=0;j<4;j++)b.tube(black,0,0,end+j*.022,.045,.013,Math.PI/2)
 const len=hand?.29:.354,z=hand?-.568:-.568
 box(black,0,0,z,.149,.163,len,0,0,0,.022)
 box(skin,0,.019,z,.154,.103,len+.004,0,0,0,.017)
 box(dark,0,.065,z,.125,.038,len+.01,0,0,0,.011)
 box(black,0,-.046,z,.16,.05,len-.015,0,0,0,.006)
 box(orange,-.079,.01,z+.081,.009,.079,.022,-.29)
 for(let j=0;j<3;j++)box(black,-.078,.02,z+.104+j*.016,.009,.061,.007,-.29)
 for(let j=0;j<2;j++)b.tube(mid,-.081,-.048,z+.14-j*.26,.009,.009,0,Math.PI/2)
 label(root,guns[id].name.toUpperCase(),-.081,.014,z-.04,.166,.043,-Math.PI/2,black,"",true)
 const back=z+len*.5
 box(dark,0,.012,back,.136,.118,.029,0,0,0,.014)
 box(black,0,.018,back+.015,.104,.068,.008,0,0,0,.003)
 for(let i=0;i<3;i++)led.box(mint,-.027+i*.027,.023,back+.02,.019,.009,.006)
 for(let i=0;i<(hand?6:15);i++)box(dark,0,.088,back-.024-i*.031,.09,.012,.019)
 if(id===4){
  b.tube(black,0,.158,-.59,.078,.36,Math.PI/2)
  b.tube(mid,0,.158,-.43,.085,.068,Math.PI/2)
  b.tube("#194454",0,.158,-.394,.071,.007,Math.PI/2)
  b.tube(black,0,.231,-.55,.031,.057)
 }else{
  const spot=hand?-.47:-.535
  box(black,0,.098,spot,.12,.026,.095,0,0,0,.006)
  for(const i of [-1,1]){
   box(mid,.045*i,.124,spot,.023,.047,.058,0,0,0,.005)
   led.box(mint,.045*i,.133,spot+.03,.012,.008,.003)
  }
  box(black,0,.091,front,.034,.081,.03)
  led.box(orange,0,.123,front+.016,.015,.018,.004)
 }
 b.build(root,undefined,false);led.build(root,glow,false)
 const flash=new T.Group(),spark=new Batch()
 for(let i=0;i<7;i++)spark.gem(i%2?"#ff9527":"#fff6a5",0,0,0,.025,.027,.16,i*.08,i*.065,-i)
 spark.build(flash,glow,false);flash.position.z=end-.125;root.add(flash)
 return {root,flash}
}
export function avatar(team:number){
 const root=new T.Group(),body=new T.Group();root.add(body)
 const b=new Batch(),lit=new Batch(),tint=team?"#ff5834":"#14cedc",lamp=team?"#ffb03c":"#64ffff",plate=team?"#743939":"#245063"
 // Soft suit under a segmented harness, with a separate face shield and beacon.
 b.box(dark,0,1.115,0,.473,.626,.365,0,0,0,.092)
 b.box(plate,0,1.22,0,.521,.427,.41,0,0,0,.07)
 b.box(black,0,1.21,-.222,.38,.33,.064,0,0,0,.045)
 b.box(mid,0,1.18,.237,.373,.42,.153,0,0,0,.046)
 for(const k of [-1,1]){
  b.box(tint,.177*k,1.278,0,.064,.285,.48,0,0,0,.019)
  lit.box(lamp,.17*k,1.34,.253,.057,.123,.02)
  b.box(black,.128*k,.93,0,.19,.16,.425,0,0,0,.022)
  b.box(dark,k*.292,1.22,-.046,.175,.35,.22,-.4,0,k*.14,.064)
  b.box(tint,k*.291,1.32,-.03,.186,.158,.232,0,0,0,.049)
  b.bar(black,new V(k*.32,1.09,-.11),new V(.095,1.245,k<0?-.58:-.33),.134)
 }
 b.box(black,0,1.562,0,.342,.382,.344,0,0,0,.065)
 b.box(team?dark:mid,0,1.707,0,.396,.199,.398,0,0,0,.062)
 b.box(tint,0,1.736,0,.103,.155,.403,0,0,0,.032)
 lit.box(lamp,0,1.61,-.178,.305,.061,.048,0,0,0,.016)
 b.box("#475565",0,1.495,-.182,.191,.117,.083,0,0,0,.025)
 for(const k of [-1,1]){
  b.tube(black,.192*k,1.598,.01,.089,.048,0,Math.PI/2)
  b.tube(mid,.222*k,1.598,.01,.063,.022,0,Math.PI/2)
  b.box(mid,.133*k,1.088,.311,.096,.149,.038,0,0,0,.014)
  b.box(black,.127*k,1.247,.313,.066,.12,.038)
  b.box(mid,.084*k,1.023,-.22,.121,.182,.102,0,0,0,.018)
  b.box(light,.121*k,1.748,.17,.048,.041,.052,0,0,0,.012)
 }
 b.box(black,0,1.19,.322,.127,.321,.039,0,0,0,.017)
 for(let i=0;i<3;i++)lit.box(lamp,0,1.283-i*.047,.345,.071,.016,.013)
 b.box(black,.121,1.315,-.49,.12,.129,.706,0,0,0,.018)
 b.box(mid,.121,1.351,-.44,.133,.087,.4)
 b.tube(black,.121,1.312,-.895,.036,.25,Math.PI/2)
 b.build(body,undefined,false);lit.build(body,glow,false)
 const legs=[-1,1].map(k=>{
  const pivot=new T.Group();root.add(pivot);pivot.position.set(.135*k,.88,0)
  const l=new Batch()
  l.box(dark,0,-.37,0,.203,.77,.237,0,0,.07*k,.049)
  l.box(plate,0,-.412,-.085,.21,.216,.134,0,0,0,.041)
  l.box(black,.022*k,-.742,-.041,.226,.263,.326,0,0,0,.043)
  l.box(mid,0,-.27,0,.221,.066,.25)
  l.build(pivot,undefined,false)
  return pivot
 })
 const shadow=new T.Mesh(new T.CircleGeometry(.44,20),new T.MeshBasicMaterial({transparent:true,opacity:.32,color:0x101627,depthWrite:false}))
 shadow.rotation.x=-Math.PI/2;shadow.position.y=.015;root.add(shadow)
 return {root,body,legs}
}


