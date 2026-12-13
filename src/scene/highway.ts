import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import * as T from 'three'
import type {Course} from '../course.ts'
import type {Batch} from './geometry.ts'
import {canvasMap} from './materials.ts'

const crown=new T.IcosahedronGeometry(1,2)
const vertices=crown.getAttribute('position')
for(let i=0;i<vertices.count;i++){
 const point=new T.Vector3().fromBufferAttribute(vertices,i)
 point.multiplyScalar(1+.095*Math.sin(point.x*21+point.z*6)*Math.cos(point.y*24))
 vertices.setXYZ(i,point.x,point.y,point.z)
}
crown.computeVertexNormals()
function onRoad(c:Course,d:number){
 const i=c.nearest(d).i
 return i>=10&&i<=15&&!c.tunnel(d)
}

// The positive Z end is the rear. Build one merged mesh per body style,
// then reuse it at every traffic position without per-frame mesh creation.
function vehicle(paint:number,style:string){
 const bus=style==='bus',suv=style==='suv',taxi=style==='taxi'
 const pieces:T.BufferGeometry[]=[]
 function part(geo:T.BufferGeometry,col:number){
  const g=geo.index?geo.toNonIndexed():geo
  g.deleteAttribute('uv')
  const rgb=new T.Color(col),count=g.getAttribute('position').count
  const data=new Float32Array(count*3)
  for(let i=0;i<count;i++)rgb.toArray(data,i*3)
  g.setAttribute('color',new T.BufferAttribute(data,3));pieces.push(g)
 }
 const box=(x:number,y:number,z:number,w:number,h:number,l:number,color:number,rx=0)=>{
  part(new T.BoxGeometry(w,h,l).rotateX(rx).translate(x,y,z),color)
 }
 // Successive cross sections define the bonnet, windscreen and roofline.
 function loft(rows:number[][],color:number){
  const pos:number[]=[]
  for(let i=1;i<rows.length;i++){
   const ring=([y,w,f,r,bevel]:number[])=>[[-w+bevel,y,f],[w-bevel,y,f],[w,y,f+bevel],[w,y,r-bevel],[w-bevel,y,r],[-w+bevel,y,r],[-w,y,r-bevel],[-w,y,f+bevel]]
   const a=ring(rows[i-1]),b=ring(rows[i])
   for(let k=0;k<8;k++){
    const j=(k+1)%8
    pos.push(...a[k],...b[k],...b[j],...a[k],...b[j],...a[j])
    if(i===rows.length-1)pos.push(0,rows[i][0],0,...b[j],...b[k])
   }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.computeVertexNormals();part(geo,color)
 }
 const w=bus?1.23:suv?.962:.91,l=bus?5.6:suv?2.37:2.21
 const rubber=0x1d1f23,glass=0x304352,silver=0xadb4b9
 box(0,.03,0,w*2.04,.023,l*2.02,0x171818)
 box(0,.31,0,w*1.88,.22,l*1.83,rubber)
 loft([[.32,w-.078,-l+.04,l-.04,.17],[.51,w,-l,l,.13],[bus?1.29:.84,w,-l+.09,l-.05,.16],[bus?1.32:.98,w-.07,-l+.18,l-.1,.19]],paint)
 if(bus){
  box(0,1.98,0,2.41,1.42,11.06,glass)
  box(0,2.77,0,2.46,.23,11.1,paint)
  box(0,2.98,1,1.72,.21,4.3,0x969ea2)
  box(0,2.48,-5.55,2.19,.31,.055,rubber)
  for(let k=0;k<10;k++)box(-.8+k*.14,2.49,-5.587,.097,.11,.021,0xffad1d)
  for(const s of [-1,1]){
   for(let j=-5;j<=5;j++)box(s*1.21,1.99,j*1.04,.04,1.41,.084,rubber)
   for(const z of [-4.38,.78,4.36])box(s*1.235,1.48,z,.036,2.18,.87,rubber)
   box(s*1.24,1.07,0,.03,.18,10.87,0x333636)
  }
 }else{
  for(const side of [-1,1]){
   box(side*w,.48,0,.03,.055,l*1.84,0x282a2d)
   box(side*w,.84,.27,.022,.306,.018,0x45454a)
   box(side*(w-.04),.943,.08,.033,.031,l*1.37,silver)
  }
  const top=suv?1.69:1.46,end=suv?2.16:1.66
  loft([[.95,w-.07,-1.39,end+.21,.16],[top,w-.19,-.56,end-.44,.13]],glass)
  loft([[top-.012,w-.175,-.59,end-.419,.14],[top+.068,w-.238,-.45,end-.52,.12]],paint)
  for(const s of [-1,1]){
   box(s*(w-.135),(top+.96)/2,.36,.063,top-.94,.099,rubber)
   for(const z of [-.14,1.06])box(s*w,.805,z,.035,.05,.191,silver)
   box(s*(w+.034),1.058,-.932,.224,.124,.173,paint)
   box(s*(w+.04),1.065,-.84,.171,.085,.013,silver)
   if(suv)box(s*.582,top+.11,.49,.048,.066,1.74,0x626669)
  }
  if(taxi)box(0,top+.154,.1,.54,.16,.236,0xffc919)
 }
 for(const s of [-1,1]){
  const radius=bus?.492:suv?.366:.326
  for(const z of [-1,1]){
   const axle=z*(bus?3.37:l*.64)
   for(const [r,depth,offset,color] of [[radius,.241,-.094,rubber],[radius*.64,.025,.036,silver],[radius*.42,.024,.055,0x454952],[radius*.2,.02,.072,silver]]){
    part(new T.CylinderGeometry(r,r,depth,12).rotateZ(Math.PI/2).translate(s*(w+offset),radius,axle),color)
   }
  }
  box(s*w*.69,.719,-l+.08,w*.411,.153,.119,0xfff6dc)
  box(s*w*.704,.756,l-.042,w*.376,.196,.105,0xea2222)
 }
 box(0,.64,-l+.027,w*.89,.261,.069,rubber)
 box(0,.503,-l-.012,.482,.112,.034,0xe7e6dd)
 box(0,.598,l,.469,.12,.02,0xe7e7df)
 const geo=mergeGeometries(pieces)
 pieces.forEach(g=>g.dispose())
 return geo
}
export class Highway{
 private course:Course
 private obj=new T.Object3D()
 private material=new T.MeshStandardMaterial({vertexColors:true,roughness:.364,metalness:.19})
 private fleet:T.InstancedMesh[]=[]
 constructor(scene:T.Scene,c:Course){
  this.course=c
  const styles:[number,string][]=[[0xf3f4f3,'sedan'],[0xffbc09,'taxi'],[0x414952,'suv'],[0xa4aab0,'sedan'],[0xe6e6db,'suv'],[0xa92b24,'sedan'],[0x254478,'sedan'],[0xe5ae11,'bus']]
  for(const [paint,style] of styles){
   const mesh=new T.InstancedMesh(vehicle(paint,style),this.material,30)
   mesh.frustumCulled=false;mesh.count=0;this.fleet.push(mesh);scene.add(mesh)
  }
 }
 update(d:number,time:number){
  const c=this.course,o=this.obj
  for(const mesh of this.fleet)mesh.count=0
  for(const sign of [-1,1])for(let lane=0;lane<3;lane++)for(let j=0;j<15;j++){
   const id=j+lane*15+(sign+1)*23
   const at=d+((j*30+id%7*2+sign*time*(11+lane*4)-d)%450+450)%450-225
   if(!onRoad(c,at))continue
   const p=c.place(at,sign*(19+lane*3.5))
   const mesh=this.fleet[id%13===0?7:id%7]
   o.position.set(p.x,c.surfaceLevel(at)+.13,p.z)
   o.rotation.y=p.yaw+(sign<0?Math.PI:0);o.updateMatrix()
   mesh.setMatrixAt(mesh.count++,o.matrix)
  }
  for(const mesh of this.fleet)if(mesh.count)mesh.instanceMatrix.needsUpdate=true
 }
 dispose(){
  for(const m of this.fleet){m.removeFromParent();m.geometry.dispose();m.dispose()}
  this.material.dispose()
 }
}

export function streets(b:Batch,a:number,end:number){
 const c=b.course
 for(let t=a;t<end;t+=4){
  const len=Math.min(4,end-t),d=t+len*.5
  const h=c.surfaceLevel(d)-c.frame(d).y
  for(const side of [-1,1]){
   b.box('base',d,side*22,h-.32,32,.52,len+1.4,0x74735e)
   if(onRoad(c,d)){
    for(const edge of [17.22,27.72])b.box('paint',d,side*edge,h+.124,.115,.019,len+.36,0xeee8cf)
    b.box('steel',d,side*28.35,h+.72,.126,.29,len+.44,0x989b98)
    b.pole('steel',d,side*28.35,h+.42,.074,.94,0x7a7c7b)
    b.box('paint',d,side*28.27,h+.77,.03,.12,.22,0xf1e9bd)
    b.box('base',d,side*12,h-.015,7,.141,len+.4,0x585947)
    b.box('base',d,side*22.5,h,11.5,.22,len+.6,0x41454b)
    for(const x of [20.75,24.25])b.box('paint',d,side*x,h+.121,.12,.02,len*.55,0xeee8cf)
    b.box('cement',d,side*16.7,h+.43,.38,.85,len+.55,0xaaa9a1)
    if(Math.floor(d/4)%8===0){
     b.pole('steel',d,side*28,h+4,.09,8,0x626668)
     b.box('steel',d,side*27,h+8,2,.11,.13,0x666a70)
     b.box('paint',d,side*26,h+7.94,1.1,.14,.45,0xffefd7)
    }
   }
   const k=Math.floor(d/4)+side
   if(k%3===0){
    const x=side*(31+Math.abs(k%4)),size=1.7+Math.abs(k%5)*.28
    b.pole('base',d,x,h+1.6,.21,3.2,0x55422d)
    b.place(crown,'base',d,x,h+3.85,size,size*1.4,size,k%2?0x405737:0x5a6937,k)
    b.place(crown,'base',d+1,x+1,h+3.7,size*.74,size*.91,size*.8,0x52663a,k)
   }
  }
 }
 const z=c.stations[c.travelIndex(11)].d
 const x=12*c.dir+(c.dir>0?4:0)
 if(Math.abs((a+end)/2-z)<260){
  b.sweep('cement',a,end,[[x-1.8,.43],[x-1.8,.58],[x+1.8,.58],[x+1.8,.43]],0x99978c)
  for(const dx of [-.72,.72])b.sweep('steel',a,end,[[x+dx-.05,.58],[x+dx-.05,.65],[x+dx+.05,.65],[x+dx+.05,.58]],0x797877)
 }
 const centre=z+89*c.dir
 if(centre<a||centre>=end)return
 // T1 articulated tram standing beside the transfer station.
 if(!b.kit.has('kabatas'))b.kit.sign('kabatas',canvasMap(512,80,ctx=>{
  ctx.fillStyle='#161a20';ctx.fillRect(0,0,512,80)
  ctx.fillStyle='#ffb830';ctx.font='bold 62px Arial';ctx.fillText('T1  KABATAŞ',42,62)
 }),1.5)
 for(let i=-2;i<=2;i++){
  const q=centre+i*6.4
  b.box('rubber',q,x,2.15,2.37,2.65,6.39,0x262932)
  b.box('paint',q,x,1.41,2.63,1.07,6.12,0xe9e9e6)
  b.box('paint',q,x,2.68,2.6,1.59,6.1,0x172332)
  b.box('paint',q,x,3.63,2.59,.34,6.11,0xf5f3ec)
  b.box('steel',q,x,3.94,2,.3,4,0x757882)
  for(const side of [-1,1]){
   const u=x+side*1.32
   b.box('paint',q,u,1.22,.044,.43,6.12,0x153b79)
   b.box('paint',q,u,1.78,.045,.11,6.11,0xbb182b)
   b.box('paint',q,u,3.53,.047,.14,6.11,0xcd172a)
   for(const dz of [-2.84,-.84,.84,2.84])b.box('paint',q+dz,u,2.69,.054,1.57,.17,0xe3e3df)
   for(const dz of [-.38,.38])b.box('rubber',q+dz,u,2.24,.07,2.44,.69,0x1a2229)
   if(i===0)b.face('kabatas',q+1.86,u+side*.045,3.12,1.72,.27,side*Math.PI/2)
  }
  if(Math.abs(i)===2){
   const s=Math.sign(i)
   b.box('paint',q+s*3.27,x,2.52,2.43,1.94,.5,0x182331,0,s*.19)
   b.box('paint',q+s*3.45,x,1.41,2.42,.75,.82,0xc51d33)
   b.face('kabatas',q+s*3.52,x,3.21,1.88,.30,s>0?Math.PI:0)
   for(const off of [-.86,.86])b.box('paint',q+s*3.87,x+off,1.56,.42,.16,.05,0xfff5d8)
  }
 }
 for(const s of [-1,1])b.box('steel',centre,x,4.85+s*.42,.095,.083,2.08,0x262831,0,-s*.42)
 b.box('steel',centre+1,x,5.7,1.6,.06,.12,0x262831)
}
