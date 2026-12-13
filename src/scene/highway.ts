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

// Vehicles face −Z. Each style is one merged mesh with four material groups,
// reused at every traffic position without per-frame mesh creation.
type Style='sedan'|'taxi'|'hatch'|'suv'|'van'|'bus'
const PAINT=0,GLASS=1,TRIM=2,LAMP=3
const rubber=0x15161a,dark=0x1e2126,silver=0xb4bac0,glass=0x1d2a35,white=0xf1f0ea
// Body sections from nose to tail: z, half width, sill height, shoulder height.
// Cabin sections: z, half width and height at the waist, then at the roof edge.
const shapes:Record<Exclude<Style,'taxi'|'bus'>,{body:number[][];cabin:number[][];axles:[number,number];wheel:number}>={
 sedan:{wheel:.32,axles:[-1.37,1.3],
  body:[[-2.25,.6,.34,.6],[-2.2,.75,.26,.66],[-2.05,.84,.22,.71],[-1.7,.88,.21,.79],[-1,.89,.2,.9],[-.6,.89,.2,.93],[.9,.89,.2,.95],[1.5,.885,.2,.97],[2,.85,.22,.96],[2.18,.77,.27,.93],[2.25,.63,.36,.86]],
  cabin:[[-1.02,.8,.9,.7,.93],[-.34,.79,.93,.62,1.4],[.25,.79,.94,.63,1.45],[.92,.79,.95,.62,1.41],[1.52,.79,.97,.68,1]]},
 hatch:{wheel:.31,axles:[-1.24,1.28],
  body:[[-2.02,.6,.34,.6],[-1.97,.74,.26,.66],[-1.82,.83,.22,.71],[-1.5,.865,.21,.79],[-.85,.87,.2,.89],[1.2,.87,.2,.94],[1.8,.85,.22,.95],[1.97,.78,.28,.93],[2.02,.66,.36,.88]],
  cabin:[[-.88,.79,.89,.69,.92],[-.2,.78,.91,.61,1.42],[.5,.78,.93,.62,1.47],[1.45,.78,.94,.61,1.42],[1.93,.77,.95,.66,.98]]},
 suv:{wheel:.37,axles:[-1.34,1.34],
  body:[[-2.2,.62,.42,.74],[-2.14,.79,.33,.8],[-1.98,.88,.28,.86],[-1.6,.915,.27,.93],[-.95,.92,.26,1.02],[1,.92,.26,1.06],[1.9,.91,.27,1.07],[2.12,.86,.31,1.06],[2.2,.74,.4,1.02]],
  cabin:[[-1,.83,1.02,.74,1.05],[-.4,.82,1.04,.66,1.6],[.5,.82,1.05,.67,1.66],[1.72,.82,1.06,.66,1.63],[2.12,.8,1.06,.7,1.1]]},
 van:{wheel:.35,axles:[-1.82,1.72],
  body:[[-2.7,.7,.4,.78],[-2.64,.88,.3,.86],[-2.45,.97,.27,.95],[-2,1,.26,1.08],[-1.5,1,.26,1.2],[2.55,1,.26,1.22],[2.68,.97,.3,1.2],[2.7,.9,.4,1.15]],
  cabin:[[-1.95,.93,1.1,.84,1.14],[-1.32,.92,1.2,.8,2.02],[0,.92,1.22,.81,2.1],[2.5,.92,1.22,.8,2.08],[2.68,.9,1.22,.84,1.3]]}
}
export function vehicle(paint:number,style:Style){
 const slots:T.BufferGeometry[][]=[[],[],[],[]]
 function part(geo:T.BufferGeometry,col:number,slot=PAINT){
  const g=geo.index?geo.toNonIndexed():geo
  g.deleteAttribute('uv')
  const rgb=new T.Color(col),count=g.getAttribute('position').count
  const data=new Float32Array(count*3)
  for(let i=0;i<count;i++)rgb.toArray(data,i*3)
  g.setAttribute('color',new T.BufferAttribute(data,3));slots[slot].push(g)
 }
 const box=(x:number,y:number,z:number,w:number,h:number,l:number,color:number,slot=TRIM,yaw=0)=>
  part(new T.BoxGeometry(w,h,l).rotateY(yaw).translate(x,y,z),color,slot)
 // Join successive cross sections with shared vertices for smooth shading.
 // Sections run anticlockwise seen from behind; closed loops get end caps.
 function skin(rows:number[][][],color:number,slot=PAINT,closed=true){
  const n=rows[0].length,pos=rows.flat(2),index:number[]=[]
  for(let i=0;i<rows.length-1;i++)for(let k=0;k<(closed?n:n-1);k++){
   const a=i*n+k,b=i*n+(k+1)%n
   index.push(a,b,b+n,a,b+n,a+n)
  }
  if(closed)for(const rear of [false,true]){
   const base=pos.length/3
   pos.push(...rows[rear?rows.length-1:0].flat())
   for(let k=1;k<n-1;k++)index.push(base,base+k+(rear?0:1),base+k+(rear?1:0))
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(index);geo.computeVertexNormals()
  part(geo,color,slot)
 }
 function strut(a:number[],b:number[],width:number,color:number,slot=PAINT){
  const p=new T.Vector3(...a),q=new T.Vector3(...b)
  const geo=new T.BoxGeometry(width,width,p.distanceTo(q))
  geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),q.clone().sub(p).normalize()))
  part(geo.translate((p.x+q.x)/2,(p.y+q.y)/2,(p.z+q.z)/2),color,slot)
 }
 const mirror=(half:number[][],z:number,crown:number)=>[...half.map(([x,y])=>[x,y,z]),[0,crown,z],...half.slice().reverse().map(([x,y])=>[-x,y,z])]
 const hull=([z,w,y0,y1]:number[],round=.16)=>{
  const h=y1-y0
  return mirror([[w*.8,y0],[w*.97,y0+h*.14],[w,y0+h*.45],[w-.012,y0+h*.8],[w-round*.44,y1-round*.13],[w-round,y1]],z,y1+.02)
 }
 function wheel(side:number,w:number,z:number,r:number,width=.21){
  const x=side*(w+.022),turn=side*Math.PI/2
  const disc=(radius:number,color:number,out:number,slot:number,dy=0,dz=0)=>
   part(new T.CircleGeometry(radius,radius>.1?18:8).rotateY(turn).translate(x+side*out,r+dy,z+dz),color,slot)
  part(new T.CircleGeometry(r+.075,20,-.32,Math.PI+.64).rotateY(turn).translate(side*(w+.005),r,z),0x0b0c0e)
  part(new T.CylinderGeometry(r,r,width,18).rotateZ(Math.PI/2).translate(x-side*width/2,r,z),rubber,TRIM)
  disc(r*.62,0x9ea4aa,.004,PAINT)
  for(let k=0;k<5;k++){
   const a=k*Math.PI*.4+.3
   disc(r*.13,0x24262b,.008,TRIM,Math.sin(a)*r*.38,Math.cos(a)*r*.38)
  }
  disc(r*.11,0x3a3d42,.012,TRIM)
 }
 function finish(){
  const groups=slots.map(list=>mergeGeometries(list))
  const geo=mergeGeometries(groups,true)
  for(const g of [...slots.flat(),...groups])g.dispose()
  return geo
 }
 if(style==='bus'){
  // 12 m city bus with a low floor, three doors on the kerb side and a rear engine.
  skin([[-6,1.12,.5,2.92],[-5.93,1.25,.4,2.99],[-5.7,1.275,.36,3.03],[5.8,1.275,.36,3.03],[5.96,1.25,.4,3.01],[6,1.16,.5,2.96]].map(row=>hull(row,.22)),paint)
  box(0,2.02,-5.985,2.32,1.5,.06,glass,GLASS)
  box(0,2.9,-5.99,1.9,.26,.06,0x0d0f12)
  box(0,2.9,-6.025,1.5,.16,.01,0xffa51a,LAMP)
  box(0,.62,-6.01,2.3,.3,.05,dark)
  box(0,.86,-6.04,.52,.115,.012,white)
  box(0,2.2,5.99,2.2,.9,.05,glass,GLASS)
  box(0,1.1,6.005,1.7,.7,.04,dark)
  box(0,.56,6.03,.52,.115,.012,white)
  box(0,3.13,.6,1.7,.2,4.2,0xd9dcdc)
  for(const s of [-1,1]){
   box(s*1.262,1.92,-.05,.05,1.12,11.1,glass,GLASS)
   for(let z=-4.5;z<=5.4;z+=1.41)box(s*1.27,1.92,z,.05,1.14,.09,dark)
   box(s*1.268,2.52,-.05,.05,.09,11.1,dark)
   box(s*1.27,.5,0,.04,.24,11.4,dark)
   box(s*1.2,.84,-6,.34,.16,.07,0xfff4dc,LAMP,-s*.25)
   box(s*1.12,1.5,6,.14,.62,.06,0xd61b16,LAMP)
   box(s*1.43,2.55,-5.82,.09,.36,.2,dark)
   for(const z of [-3.62,2.92])wheel(s,1.275,z,.5,.3)
  }
  for(const z of [-4.85,-.3,3.9]){
   box(1.278,1.72,z,.045,2.34,1.28,0x10161c,GLASS)
   box(1.285,1.72,z,.04,2.3,.03,dark)
  }
  return finish()
 }
 const {body,cabin,axles,wheel:r}=shapes[style==='taxi'?'sedan':style]
 const w=Math.max(...body.map(b=>b[1])),front=body[0],rear=body.at(-1)!
 skin(body.map(row=>hull(row)),paint)
 skin(cabin.map(([z,wb,yb,wr,yr])=>mirror([[wb,yb],[(wb+wr)/2+.012,(yb+yr)/2],[wr,yr-.035],[wr-.1,yr]],z,yr+.018)),glass,GLASS)
 // Painted roof, pillars and roof rails over the glazing.
 const top=cabin.slice(1,-1)
 skin(top.map(([z,,,wr,yr],i)=>mirror([[wr+.006,yr-.03],[wr-.1,yr+.008]],z+(i?i===top.length-1?.05:0:-.05),yr+.027)),paint,PAINT,false)
 const edge=([z,wb,yb,wr,yr]:number[],s:number,sill=false)=>sill?[s*(wb-.02),yb+.01,z]:[s*(wr+.004),yr-.04,z]
 for(const s of [-1,1]){
  strut(edge(cabin[0],s,true),edge(cabin[1],s),.075,paint)
  strut(edge(cabin.at(-2)!,s),edge(cabin.at(-1)!,s,true),style==='sedan'||style==='taxi'?.12:.1,paint)
  for(let i=1;i<cabin.length-2;i++)strut(edge(cabin[i],s),edge(cabin[i+1],s),.055,paint)
  const posts=style==='van'?[-.55,.55,1.55]:style==='suv'?[.26,1.2]:[.3]
  for(const z of posts){
   const i=cabin.findIndex(c=>c[0]>z),a=cabin[i-1],b=cabin[i],t=(z-a[0])/(b[0]-a[0])
   const at=a.map((v,k)=>v+(b[k]-v)*t)
   strut([s*(at[1]+.004),at[2],z],[s*(at[3]+.008),at[4]-.04,z-.02],.07,0x101215,TRIM)
  }
  // Doors, sills, mirrors and handles.
  const waist=cabin[1][2]
  for(const z of [cabin[0][0]+.1,posts[0],Math.min(axles[1]-r-.12,cabin.at(-1)![0]-.2)])box(s*(w+.001),(waist+.3)/2,z,.012,waist-.36,.014,0x0d0e10)
  box(s*(w-.012),.245,(axles[0]+axles[1])/2,.05,.09,axles[1]-axles[0]-2*r-.1,dark)
  box(s*(w+.055),waist+.06,cabin[0][0]+.2,.13,.075,.085,paint,PAINT,s*.25)
  for(const z of [posts[0]-.2,posts[0]+.72])box(s*(w+.004),waist-.09,z,.02,.028,.13,silver,PAINT)
  for(const z of axles)wheel(s,w,z,r)
  // Lamps follow the rounded corners.
  box(s*(front[1]-.03),front[3]-.03,front[0]+.085,.38,.1,.16,0xfff5df,LAMP,-s*.62)
  box(s*(rear[1]-.03),rear[3]-.11,rear[0]-.085,.38,style==='van'?.24:.13,.16,0xd3140f,LAMP,s*.62)
 }
 box(0,front[3]-.06,front[0]-.005,front[1]*1.25,.085,.03,0x0e0f12)
 box(0,front[2]+.06,front[0]+.012,front[1]*1.7,.12,.04,0x0e0f12)
 box(0,front[2]+.21,front[0]-.014,.5,.11,.012,white)
 box(-.215,front[2]+.21,front[0]-.016,.06,.11,.012,0x1f4aa8)
 box(0,rear[2]+.05,rear[0]-.012,rear[1]*1.7,.11,.04,0x0e0f12)
 box(0,rear[2]+.27,rear[0]+.012,.5,.11,.012,white)
 box(-.215,rear[2]+.27,rear[0]+.014,.06,.11,.012,0x1f4aa8)
 const roof=cabin[2]
 if(style==='taxi'){
  box(0,roof[4]+.115,roof[0]-.25,.46,.15,.2,0xffd21c,LAMP)
  box(0,roof[4]+.03,roof[0]-.25,.5,.03,.24,dark)
 }
 if(style==='suv')for(const s of [-1,1])box(s*(roof[3]-.03),roof[4]+.06,.6,.04,.04,1.9,0x55595e)
 return finish()
}
export const fleet:[paint:number,style:Style,width:number,length:number][]=[
 [0xe9e9e4,'sedan',1.8,4.5],[0xf2c20f,'taxi',1.8,4.5],[0x363b42,'suv',1.86,4.4],[0x9da3a9,'hatch',1.76,4.05],
 [0xeeeeea,'van',2.02,5.4],[0x9c231d,'hatch',1.76,4.05],[0x1f3257,'sedan',1.8,4.5],[0xe6ab12,'bus',2.56,12]
]
export class Highway{
 private course:Course
 private obj=new T.Object3D()
 private materials=[
  new T.MeshStandardMaterial({vertexColors:true,roughness:.3,metalness:.42}),
  new T.MeshStandardMaterial({vertexColors:true,roughness:.2,metalness:.25,envMapIntensity:.7}),
  new T.MeshStandardMaterial({vertexColors:true,roughness:.82,metalness:.05}),
  new T.MeshBasicMaterial({vertexColors:true})
 ]
 private fleet:T.InstancedMesh[]=[]
 private shade:T.InstancedMesh
 constructor(scene:T.Scene,c:Course){
  this.course=c
  for(const [paint,style] of fleet){
   const mesh=new T.InstancedMesh(vehicle(paint,style),this.materials,30)
   mesh.frustumCulled=false;mesh.count=0;this.fleet.push(mesh);scene.add(mesh)
  }
  // A soft contact shadow under every vehicle.
  const blur=canvasMap(64,128,(ctx,w,h)=>{
   ctx.shadowColor=ctx.fillStyle='#fff';ctx.shadowBlur=15
   ctx.beginPath();ctx.roundRect(18,18,w-36,h-36,9);ctx.fill();ctx.fill()
  })
  this.shade=new T.InstancedMesh(new T.PlaneGeometry().rotateX(-Math.PI/2),
   new T.MeshBasicMaterial({color:0x040506,alphaMap:blur,transparent:true,opacity:.62,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),90)
  this.shade.frustumCulled=false;this.shade.count=0;scene.add(this.shade)
 }
 update(d:number,time:number){
  const c=this.course,o=this.obj
  for(const mesh of this.fleet)mesh.count=0
  this.shade.count=0
  // Right-hand traffic: the lane beside the median is the fastest.
  for(const sign of [-1,1])for(let lane=0;lane<3;lane++)for(let j=0;j<15;j++){
   const id=j+lane*15+(sign+1)*23
   const at=d+((j*30+id%7*2+sign*time*(19-lane*4)-d)%450+450)%450-225
   if(!onRoad(c,at))continue
   const kind=lane===2&&id%5===0?7:id%7
   const p=c.place(at,sign*(19+lane*3.5+(id%3-1)*.16))
   o.position.set(p.x,c.surfaceLevel(at)+.13,p.z)
   o.rotation.y=p.yaw+(sign<0?Math.PI:0)
   o.scale.set(1,1,1);o.updateMatrix()
   const mesh=this.fleet[kind]
   mesh.setMatrixAt(mesh.count++,o.matrix)
   o.position.y+=.012;o.scale.set(fleet[kind][2]+.75,1,fleet[kind][3]+.8);o.updateMatrix()
   this.shade.setMatrixAt(this.shade.count++,o.matrix)
  }
  for(const mesh of [...this.fleet,this.shade])if(mesh.count)mesh.instanceMatrix.needsUpdate=true
 }
 dispose(){
  for(const m of [...this.fleet,this.shade]){m.removeFromParent();m.geometry.dispose();m.dispose()}
  for(const m of this.materials)m.dispose()
  const shadow=this.shade.material as T.MeshBasicMaterial
  shadow.alphaMap?.dispose();shadow.dispose()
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
