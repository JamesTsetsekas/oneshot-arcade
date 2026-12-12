import {Mesh} from '@babylonjs/core/Meshes/mesh'
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData'
import type {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial'
import {random} from './content'

type V=[number,number,number]
const sub=(a:V,b:V):V=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const cross=(a:V,b:V):V=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const unit=(a:V):V=>{let d=Math.hypot(...a)||1;return [a[0]/d,a[1]/d,a[2]/d]}
export const stone=0x4e5b66,dark=0x202937,trim=0xe6ae56,metal=0x96acb9,iron=0x485262,bone=0xd1c8af,black=0x11121a,red=0xa31b26,orange=0xff7731,cyan=0x59ffff
export class Geo {
 verts:number[]=[];colors:number[]=[];indices:number[]=[]
 rng:()=>number
 constructor(seed=137){this.rng=random(seed)}
 face(v:V[],c:number,l=1){
  const n=unit(cross(sub(v[1],v[0]),sub(v[2],v[0])))
  const s=l*(.59+.29*Math.abs(n[1])+.15*Math.abs(n[0]*.72+n[1]*.75-n[2]*.58)+(this.rng()-.5)*.09)
  let id=this.verts.length/3
  for(let i=0;i<v.length;i++){
   this.verts.push(...v[i]);this.colors.push(((c>>16)&255)*s/255,((c>>8)&255)*s/255,(c&255)*s/255,1)
   if(i>=2)this.indices.push(id,id+i-1,id+i)
  }
 }
 box(x:number,h:number,z:number,w:number,H:number,d:number,c:number,a=0,l=1){
  let v:V[]=[]
  for(let y of [-1,1])for(let [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]])v.push([x+(i*w*Math.cos(a)+j*d*Math.sin(a))*.5,h+y*H*.5,z+(j*d*Math.cos(a)-i*w*Math.sin(a))*.5])
  this.face(v.slice(4),c,l);this.face(v.slice(0,4),c,l*.6)
  for(let i=0;i<4;i++){let j=(i+1)%4;this.face([v[i],v[j],v[j+4],v[i+4]],c,l*(i%2?.83:1.03))}
 }
 beam(p:V,q:V,w:number,c:number,r=w,sides=6,l=1){
  let a=unit(sub(q,p)),b=unit(cross(a,Math.abs(a[1])>.95?[0,0,1]:[0,1,0])),f=cross(a,b)
  let bot:V[]=[],top:V[]=[]
  for(let i=0;i<sides;i++){
   let t=(i+.5)*Math.PI*2/sides
   const at=(v:V,j:number):V=>v.map((n,k)=>n+j*(b[k]*Math.cos(t)+f[k]*Math.sin(t))) as V
   bot.push(at(p,w));top.push(at(q,r))
  }
  for(let i=0;i<sides;i++){let j=(i+1)%sides;this.face([bot[i],bot[j],top[j],top[i]],c,l*(i%3===1?.83:1))}
  if(r)this.face(top,c,l);if(w)this.face(bot,c,l*.6)
 }
 col(x:number,y:number,z:number,w:number,h:number,c:number,r=w,n=8,l=1){this.beam([x,y,z],[x,y+h,z],w,c,r,n,l)}
 gem(x:number,y:number,z:number,r:number,h:number,c:number,n=7,l=1){
  this.col(x,y-h,z,0,h,c,r,n,l*.86);this.col(x,y,z,r,h,c,0,n,l)
 }
 ring(x:number,y:number,z:number,r:number,w:number,c:number,vertical=false,l=1,n=32){
  const v=(i:number):V=>[x+Math.sin(i*6.283/n)*r,y+(vertical?Math.cos(i*6.283/n)*r:0),z+(vertical?0:Math.cos(i*6.283/n)*r)]
  for(let i=0;i<n;i++)this.beam(v(i),v(i+1),w,c,w,4,l)
 }
 shadow(x:number,z:number,r:number,d=r){
  this.col(x,.046,z,r,.002,0x12151d,r,12);if(d>r)this.beam([x,.04,z],[x+d*.5,.04,z-d],r*.62,0x1c222d,r*.36,4)
 }
 mesh(mat:ShaderMaterial){
  const m=new Mesh('stonework',mat.getScene()),v=new VertexData()
  v.positions=this.verts;v.indices=this.indices;v.colors=this.colors
  v.applyToMesh(m);m.material=mat;m.isPickable=false;return m
 }
}

export function pillar(g:Geo,x:number,z:number,h:number,banner=false){
 g.box(x,.27,z,1.55,.62,1.55,dark);g.box(x,.66,z,1.39,.17,1.39,stone)
 g.col(x,.73,z,.79,.34,iron,.61)
 g.col(x,1,z,.62,h,stone,.53)
 for(let i=0;i<8;i++){
  let a=i*.785
  g.col(x+.55*Math.sin(a),1,z+.55*Math.cos(a),.085,h,i%2?iron:metal,.05,5,.75)
 }
 for(let y of [1.14,h+.8]){
  g.col(x,y,z,.68,.16,dark);g.col(x,y+.14,z,.69,.05,trim)
 }
 g.col(x,h+1,z,.62,.45,stone,.88);g.box(x,h+1.5,z,1.6,.23,1.6,iron)
 g.box(x,h+1.71,z,1.29,.22,1.29,stone)
 if(banner){
  const a=x+1.27,y=h+.9
  g.beam([x,y,z],[x+2.2,y,z],.05,trim);g.gem(x+2.2,y,z,.11,.21,trim)
  g.box(a,y-1.25,z,1.24,2.5,.095,red)
  g.face([[a-.62,y-2.49,z],[a+.62,y-2.49,z],[a,y-3.24,z]],red)
  for(let j of [-1,1]){
   g.box(a+j*.53,y-1.24,z-.054,.025,2.48,.01,trim)
   g.beam([a,y-.55,z-.06],[a+j*.37,y-1.19,z-.06],.035,trim)
   g.beam([a,y-1.85,z-.06],[a+j*.37,y-1.19,z-.06],.035,trim)
  }
  g.gem(a,y-1.2,z-.08,.15,.31,trim);g.box(a,y-1.45,z-.09,.022,1.92,.02,trim)
 }
}
export function brazier(g:Geo,x:number,z:number){
 g.box(x,.16,z,.92,.36,.92,iron);g.col(x,.3,z,.48,.18,stone,.34)
 g.col(x,.45,z,.31,.58,dark,.22);g.col(x,.98,z,.27,.24,trim,.54)
 g.col(x,1.22,z,.55,.14,black);g.col(x,1.36,z,.46,.03,orange,.46,9,2)
 for(let i=0;i<8;i++)g.col(x+Math.sin(.785*i)*.49,1.23,z+Math.cos(.785*i)*.49,.06,.39,trim,0)
}
export function arch(g:Geo,x:number,z:number){
 for(let j of [-1,1]){
  pillar(g,x+2.45*j,z,3.8,j<0)
  g.col(x+2.45*j,5.5,z,.65,2.3,dark,0)
  g.col(x+2.45*j,7.8,z,.12,.6,trim,0)
  for(let i=0;i<9;i++){
   let a=i/9*1.25,b=(i+1)/9*1.25
   const v=(a:number,r:number):V=>[x+j*(-.95+Math.cos(a)*r),3.85+Math.sin(a)*r,z]
   g.beam(v(a,3.32),v(b,3.32),.42,i%2?stone:iron,.42,8)
   g.beam(v(a,2.91),v(b,2.91),.085,trim)
  }
 }
 g.gem(x,6.95,z,.59,1.39,trim)
 g.ring(x,4.94,z,.8,.083,trim,true);g.gem(x,4.94,z,.24,.58,cyan,6,1.6)
 for(let i=0;i<5;i++)g.box(x,.1*i,z-.9+i*.42,4,.18,.6,stone)
}
export function waypoint(g:Geo,x:number,z:number,on:boolean){
 const c=on?cyan:orange
 for(let i=0;i<3;i++)g.col(x,i*.17,z,1.43-i*.19,.17,i===1?trim:stone,1.43-i*.19,12)
 for(let i of [-1,1]){
  g.col(x+i*.76,.52,z,.24,1.48,dark,.18);g.col(x+i*.76,2,z,.25,.78,trim,0)
 }
 g.ring(x,1.84,z,.97,.065,trim,true)
 g.ring(x,.54,z,.88,.045,c,false,1.4)
 g.gem(x,1.76,z,.36,1.08,c,5,1.8)
}
export function chest(g:Geo,x:number,z:number){
 g.box(x,.44,z,1.16,.84,.73,0x79422c)
 for(let i of [-1,1])g.box(x+i*.43,.45,z,.095,.9,.8,trim)
 g.box(x,.57,z,1.2,.064,.81,trim);g.gem(x,.52,z-.41,.118,.167,orange)
}
export function figure(k:number,variant=0){
 // -1 and -2 wardens, -3 keeper, -4 merchant
 const g=new Geo(400+k),player=k===-1||k===-2,ranger=k===-2,spider=[0,4,7,8].includes(k)
 const cloth=player?(variant?0x265ea2:ranger?0x167b7b:0x961325):k<0?0x406175:k===3||k===9?0x69368a:0x842636
 const edge=player?0xffcc70:k<0?trim:k===11||k===10?0xc18949:0x9b8d83,eye=player?cyan:k<0?0xfed67a:k===3||k===9?0xff83ff:0xff5727
 if(spider){
  const hide=k===4?0xc14218:k===8?0x474657:0x532738
  g.gem(0,.56,0,.54,.47,hide);g.gem(0,.49,.44,.3,.31,black)
  for(let i of [-1,1]){
   for(let j=-1;j<=1;j++){
    g.beam([0,.48,0],[.62*i,.76,.52*j],.14,hide,.085)
    g.beam([.62*i,.76,.52*j],[.92*i,0,.77*j],.1,iron,0)
   }
   g.gem(.13*i,.56,.7,.075,.094,eye,5,2)
   g.beam([.17*i,.41,.6],[.22*i,.1,.82],.09,bone,0)
   g.beam([.17*i,.75,.1],[.37*i,1.14,-.26],.13,hide,0)
  }
  g.gem(0,.9,0,.19,.17,eye,6,1.7);return g
 }
 if(k===12){waypoint(g,0,0,false);return g}
 const plate=player?0x405374:k<0?0x453643:k===6?0x6e6962:0x403948
 for(let i of [-1,1]){
  for(let j=0;j<3;j++){
   let x=i*(.13+j*.125)
   g.face([[x*.63,1.56,-.23],[x*.63+i*.12,1.53,-.25],[x*1.75+i*.16,.17+j*.081,-.67+j*.06],[x*1.75,.09+j*.12,-.68+j*.06]],cloth,j%2?1.18:.82)
  }
  if(player){
   const seam:V=[0,1.55,-.35], hem:V=[0,.12,-.72]
   g.face([seam,[.38*i,1.5,-.28],[.58*i,.22,-.69],hem],cloth,.87)
   g.beam([.38*i,1.5,-.3],[.58*i,.22,-.71],.019,trim)
   g.beam([0,.22,-.73],[.58*i,.32,-.71],.018,trim)
   g.beam([0,1.33,-.44],[.183*i,.94,-.57],.022,trim)
   g.beam([0,.55,-.68],[.183*i,.94,-.57],.022,trim)
   g.gem(0,.95,-.57,.054,.19,trim)
  }
  g.beam([.16*i,.91,0],[.23*i,.47,.08],.171,black,.13)
  g.beam([.23*i,.52,.08],[.27*i,.11,-.02],.155,plate,.115)
  g.gem(.235*i,.49,.17,.135,.188,edge,5)
  g.box(.266*i,.105,.061,.257,.19,.386,black)
  g.col(.259*i,.16,0,.151,.041,edge)
 }
 g.col(0,.58,0,.43,.4,cloth,.273);g.col(0,.65,0,.42,.055,edge,.394)
 g.col(0,.91,0,.324,.57,plate,.48,7)
 g.col(0,.96,0,.36,.11,black);g.gem(0,1.01,.344,.112,.124,edge)
 for(let i of [-1,1]){
  g.beam([.39*i,1.46,.15],[0,1.17,.414],.049,edge)
  g.beam([.38*i,1.43,.01],[.548*i,1.09,.22],.16,black,.124)
  g.beam([.548*i,1.09,.22],[.574*i,1.08,.525],.146,plate,.122)
  g.gem(.574*i,1.08,.525,.13,.16,black)
  g.col(.428*i,1.32,0,.31,.089,edge,.275,7)
  g.col(.428*i,1.4,0,.31,.225,plate,.153,7,1.22)
  g.col(.428*i,1.62,0,.158,.037,edge,.132)
  if(k>=0)g.beam([i*.47,1.59,0],[i*.8,1.93,-.09],.13,bone,0)
 }
 g.col(0,1.48,0,.435,.18,cloth,.342,9);g.gem(0,1.51,.4,.098,.135,eye,5,1.8)
 g.col(0,1.63,0,.29,.36,ranger||k<-2?cloth:plate,.326)
 g.col(0,1.98,0,.326,.22,ranger||k<-2?cloth:plate,.052)
 g.box(0,1.825,.266,.422,.19,.077,black)
 for(let i of [-1,1]){
  g.box(.114*i,1.846,.312,.117,.032,.02,eye,0,2.2)
  g.beam([.236*i,1.91,.256],[.04*i,1.615,.306],.063,edge,.02)
  if(k>=0||!ranger&&player)g.beam([.23*i,1.953,-.016],[.416*i,k>=0?2.51:2.308,-.15],.094,edge,0)
 }
 g.beam([0,1.671,.335],[0,2.15,.18],.037,edge,.079)
 if(ranger||k===2){
  for(let i of [-1,1]){
   g.beam([.58,1.08,.54],[.66,1.08+i*.56,.69],.062,edge,.044)
   g.beam([.66,1.08+i*.56,.69],[.55,1.08+i*1,.31],.048,edge,.014)
   g.beam([.55,1.08+i*1,.31],[.54,1.08,.26],.01,bone)
  }
  for(let i=0;i<5;i++)g.beam([-.22,1,-.32],[-.52-i*.07,2.08+i*.063,-.48],.017,bone)
 }else{
  g.beam([.5,.64,.42],[.84,1.98,.74],.055,edge)
  g.gem(.849,2,.744,.26,.45,k===3||k< -2?eye:plate)
  for(let j=0;j<6;j++){
   let a=j*1.047
   g.gem(.85+.182*Math.sin(a),2,.74+.182*Math.cos(a),.12,.33,edge,4)
  }
  g.gem(.85,2.345,.744,.111,.156,eye,5,2)
  if(player||k===6||k>=10){
   const shield=(x:number,y:number,z:number):V=>[-.597+x,1.07+y,z]
   const outline=[[0,.75],[.48,.45],[.42,-.22],[0,-.76],[-.42,-.22],[-.48,.45]]
   for(let i=0;i<6;i++){
    const [x,y]=outline[i],[u,v]=outline[(i+1)%6]
    g.face([shield(x,y,.64),shield(u,v,.64),shield(u,v,.77),shield(x,y,.77)],iron)
    g.face([shield(x,y,.77),shield(u,v,.77),shield(u*.86,v*.86,.8),shield(x*.86,y*.86,.8)],edge)
    g.face([shield(x*.86,y*.86,.8),shield(u*.86,v*.86,.8),shield(0,0,.93)],i%2?dark:0x394359)
    g.gem(-.597+x*.91,1.07+y*.91,.81,.039,.04,bone)
   }
   for(let j of [-1,1]){
    g.beam(shield(0,.48,.91),shield(j*.23,.11,.91),.026,edge)
    g.beam(shield(0,-.38,.91),shield(j*.23,.11,.91),.026,edge)
   }
   g.gem(-.597,1.17,.951,.093,.252,edge,4);g.gem(-.597,1.17,1.01,.052,.11,cyan,5,1.6)
  }
 }
 if(k===11||k===10||k===3){g.ring(0,1.97,-.34,.77,.055,edge,true);for(let i=-3;i<=3;i++)g.gem(Math.sin(i*.46)*.81,1.97+.81*Math.cos(i*.46),-.34,.082,.177,eye,5,1.8)}
 return g
}

