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

// One instanced mesh for both carriageways. Vehicles wrap outside the view.
export class Highway{
 private cars=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.52}),600)
 private course:Course
 private obj=new T.Object3D()
 private color=new T.Color()
 constructor(scene:T.Scene,c:Course){
  this.course=c;this.cars.frustumCulled=false;this.cars.visible=false;scene.add(this.cars)
 }
 update(d:number,time:number){
  const c=this.course,m=this.cars,o=this.obj
  let count=0
  for(const sign of [-1,1])for(let lane=0;lane<3;lane++)for(let j=0;j<15;j++){
   const id=j+lane*15+(sign+1)*23
   const at=d+((j*30+id%7*2+sign*time*(11+lane*4)-d)%450+450)%450-225
   if(!onRoad(c,at))continue
   const bus=id%13===0
   const p=c.place(at,sign*(19+lane*3.5))
   const y=c.surfaceLevel(at)+.13
   const box=(z:number,h:number,w:number,height:number,length:number,color:number)=>{
    o.position.set(p.x+p.dx*z*sign,y+h,p.z+p.dz*z*sign)
    o.rotation.y=p.yaw;o.scale.set(w,height,length);o.updateMatrix()
    m.setMatrixAt(count,o.matrix);m.setColorAt(count++,this.color.setHex(color))
   }
   const paint=bus?0xe3b119:[0xe3e0db,0xedaf18,0x444d5a,0x9ea5ac,0xdad7cf,0xb63228,0x232631][id%7]
   const len=bus?11:4.4,w=bus?2.45:1.83
   box(0,.21,w-.09,.38,len-.66,0x212126)
   box(0,bus?.84:.68,w,bus?1.25:.73,len,paint)
   box(-.13,bus?2:1.22,w-.16,bus?1.1:.47,len-1.58,0x233243)
   box(-.14,bus?2.72:1.5,w-.2,bus?.35:.11,len-1.75,paint)
   box(len*.5,.75,w*.8,.12,.05,0xfff6d2)
   box(-len*.5,.72,w*.85,.13,.05,0xdb2618)
  }
  m.count=count;m.visible=count>0
  if(count){m.instanceMatrix.needsUpdate=true;m.instanceColor!.needsUpdate=true}
 }
 dispose(){this.cars.removeFromParent();this.cars.geometry.dispose();this.cars.material.dispose();this.cars.dispose()}
}

export function streets(b:Batch,a:number,end:number){
 const c=b.course
 for(let t=a;t<end;t+=4){
  const len=Math.min(4,end-t),d=t+len*.5
  const h=c.surfaceLevel(d)-c.frame(d).y
  for(const side of [-1,1]){
   b.box('base',d,side*22,h-.32,32,.52,len+1.4,0x74735e)
   if(onRoad(c,d)){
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
 const x=-12*c.dir+(c.dir<0?4:0)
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
