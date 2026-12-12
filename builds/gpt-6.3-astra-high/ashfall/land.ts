import {Geo,arch,pillar,waypoint,brazier,chest,figure,dark,iron,stone,trim,black,cyan} from './geometry'
import {ends,point,type P,type Obj} from './content'
export type Flame=P & {h:number,c:string,s:number}
export function land(z:number,seed:number){
 const g=new Geo(seed+902),rng=g.rng,end=ends[z],wild=z===1,crypt=z>=2,lights:Flame[]=[]
 const fire=(x:number,y:number)=>{brazier(g,x,y);lights.push({x,y,h:1.4,c:'#ff7623',s:1})}
 g.box(0,-.4,end/2-3,21,.68,end+15,0x1d252e)
 for(let i=-11;i<=10;i++){
  let x=i*.91
  for(let j=-12;j<end*1.35+10;j++){
   let y=j*.76+.38*(i%2)
   if(wild&&Math.abs(x-Math.sin(y*.39))>2.7&&rng()<.65){
    g.gem(x,-.11,y,.91,.12,0x303338,6,.83+rng()*.39)
    continue
   }
   let h=rng()*.026,l=rng()*.48+.68
   let a=wild?(rng()-.5)*.098:0
   const c=crypt?0x465160:wild?0x57565a:0x53606b
   g.box(x,h-.093,y,.887-rng()*.066,.19,.742-rng()*.046,c,a,l)
   if(rng()<.26)g.beam([x-.42,.031,y+.23],[x-.08,.032,y-.14],.014,dark,0,3)
  }
 }
 if(!wild)for(let j=0;j<2;j++){
  let y=z===4?5:j===1?end-3:0
  for(let r of [2.81,2.92,3.49])g.ring(0,.04,y,r,.018,j?iron:0xb29a69,false,1,48)
  for(let i=0;i<24;i++){
   let a=i/24*6.283
   g.box(Math.sin(a)*3.23,.042,y+Math.cos(a)*3.23,i%3?.045:.18,.015,i%3?.18:.59,0xb89d6e,a)
  }
  if(z===4)break
 }
 for(let i=0;i<=(end+6)/5;i++){
  const y=-5+i*5
  for(let j of [-1,1]){
   let x=j*7.43
   if(!wild||i%2===1){
    pillar(g,x,y,j>0?rng()*.6:rng()*3+1.1,j<0&&i%2===0)
    if(!wild){
     for(let m=0;m<(j>0?1:4);m++)for(let q=0;q<3;q++)g.box(x,m*.55+.2,y+q*1.6+1,.92,.54,1.56,iron,0,.55+rng()*.52)
     if(j<0)for(let q=0;q<5;q++)g.col(x,2.1,y+q*.78+1,.1,1+rng(),dark,0)
    }
   }
   if(i%2===(j<0?1:0)||!z)fire(j*5.95,y+1)
  }
 }
 if(z<4){arch(g,0,end);for(let j of [-1,1])fire(j*2.55,end-1.36)}
 else {arch(g,0,12);fire(-4,9);fire(4,9)}
 if(crypt){
  const color=z===3?0xbf71ff:cyan
  for(let y=-3;y<end;y+=5){
   for(let j=0;j<6;j++){
    const x=-7.17+j*.04
    g.box(x,1.12+j*.42,y,1.1,.1,3.88,0x544333)
    for(let b=0;b<12;b++){
     let h=.22+rng()*.12
     g.box(x+.5,1.17+j*.42+h*.5,y-1.71+b*.31,.26,h,.265,[0x5d322d,0x3b4655,0x83633a,0x363f50][Math.floor(rng()*4)])
    }
   }
   g.gem(-5.9,2.5,y,.19,.61,color,5,1.5)
   lights.push({x:-5.9,y,h:.78,c:z===3?'#aa62ed':'#55eafa',s:1})
  }
  if(z===4){
   for(let r of [4.8,5.1,5.7])g.ring(0,.054,5,r,.031,trim,false,1.36,64)
   for(let j=0;j<12;j++){
    let x=4.9*Math.sin(j*.5236),y=5+4.9*Math.cos(j*.5236)
    g.box(x,.044,y,.4,.034,1.43,trim,j*.5236)
    g.box(x,.067,y,.21,.032,1.2,cyan,j*.5236,1.6)
   }
  }
 }
 for(let i=0;i<150;i++){
  let x=(rng()>.5?1:-1)*(7.5+rng()*10),y=-14+rng()*(end+37)
  if(i<35){x=rng()*26-13;y=rng()>.5?end+2+rng()*6:-8-rng()*6}
  let h=rng()*4+.6
  if(x>0||y<-7)h*=.31
  g.gem(x,-1,y,.7+rng()*2,h+1.1,0x333e4b,5,.56+rng()*.55)
  if(!crypt&&(x<0||y>end)&&i%2===0){
   let t=rng()*5+3
   g.col(x,-1,y,.24,t+1,0x2c2423,.06,5)
   for(let j=0;j<5;j++)g.col(x,h*.21+j*t*.16,y,(1-j*.155)*t*.279,t*.56,0x182b31,0,9,.68+j*.12)
  }
 }
 for(let i=0;i<(end+14)*53;i++){
  let y=rng()*(end+14)-7,x=(rng()>.5?1:-1)*(Math.pow(rng(),.6)*8.5),side=Math.abs(x)
  const r=.056+rng()**3*(side>6?.68:.21)
  if(side>5.3||rng()<(wild?.55:.25)){
   g.gem(x,.002,y,r,r*.81,stone,5,.5+rng()*.8)
   if(!crypt)for(let j=0;j<(wild?8:4);j++){
    let h=rng()*(side>5.4?.65:.28)
    g.face([[x,.014,y],[x+.065,.014,y+.031],[x+(rng()-.56)*h,h,y+(rng()-.53)*h]],rng()>.45?0x85734c:0x48503a,.5+rng()*.7)
   }
  }
 }
 if(wild)for(let i=0;i<19;i++){
  let x=(i%2?1:-1)*(6.8+rng()*1.5),y=rng()*48-6,h=x>0?1.8:3+rng()*3
  g.beam([x,0,y],[x+.3,h,y],.275,0x362527,.056)
  for(let j=0;j<5;j++){
   let a=rng()*6.28
   let u=x+Math.cos(a)*1.25,v=y+Math.sin(a)*1.25,b=h*(.6+rng()*.35)
   g.beam([x+.16,b*.69,y],[u,b,v],.115,0x453338,.055)
   g.beam([u,b,v],[u+.15,b+1,v-.26],.055,0x453338,0)
  }
 }
 if(!z){fire(-2.4,-2.31)}
 return {g,lights}
}
export function prop(o:Obj,on:boolean){
 let g=new Geo(),t=o.type
 if(t==='quest'||t==='vendor'||t==='smith'||t==='rescue')g=figure(t==='quest'?-3:-4)
 if(t==='way'||t==='shrine')waypoint(g,0,0,t==='way'||on)
 if(t==='stash'||t==='chest')chest(g,0,0)
 if(t==='lever'){g.col(0,0,0,.59,1.1,stone,.4);g.beam([0,1,0],[.5,2,0],.08,trim);g.gem(.5,2,0,.2,.24,cyan)}
 if(t==='item'||t==='echo'||t==='summary'){g.gem(0,.35,0,.18,.31,t==='item'?trim:cyan,5,1.5)}
 return g
}

