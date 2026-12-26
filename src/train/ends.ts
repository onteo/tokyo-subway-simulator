import type { TrainSpec } from './fleet'
import type { CarSpace } from './shell'
import { CoachMesh, topAt, type Finish, type UV, type V } from './geometry'

/** Plan radius of the car-body corners at the coupled ends, in metres.
 * Zero keeps the square sheet-metal end of the other fleets. */
export const cornerRadius=(f:TrainSpec)=>f.code==='M1A'?.4:0

/** One point of an end seen from above: position and outward normal. */
export interface PlanPoint {x:number;z:number;nx:number;nz:number}
export type EndSign=-1|1
/** Smooth quarter ellipse from the side wall (first) to the end face (last). */
function corner(cx:number,cz:number,rx:number,rz:number,e:EndSign,n:number):PlanPoint[]{
  return Array.from({length:n+1},(_,i)=>{
    const a=i/n*Math.PI/2,c=i===n?0:Math.cos(a),s=Math.sin(a)
    const k=Math.hypot(c*rz,s*rx)
    return {x:cx+rx*c,z:cz+e*rz*s,nx:c*rz/k,nz:e*s*rx/k}
  })
}
export const segments=(m:CoachMesh)=>m.distant?5:m.detailed?12:9
/** Outer skin on the right-hand side; `out` lifts trim off the painted sheet. */
export const outerPlan=(m:CoachMesh,g:CarSpace,e:EndSign,out=0)=>
  corner(g.half-g.round,e>0?g.backBend:g.frontBend,g.round+out,g.round+out,e,segments(m))
/** Saloon lining. It leaves the side at its usual depth and meets the end wall
 * inside the outer skin, so the corner never becomes thinner than that wall. */
const liningX=.115,liningRadius=.3
export const wallHalf=(g:CarSpace)=>g.half-liningX-liningRadius
export function innerPlan(m:CoachMesh,g:CarSpace,e:EndSign,wall:number,inset=0){
  const z=e>0?g.backBend:g.frontBend
  return corner(wallHalf(g),z,liningRadius-inset,Math.abs(wall-z)-inset,e,segments(m))
}
/** How far the body reaches along the car at a distance x from its centre line. */
export function endAt(g:CarSpace,e:EndSign,x:number){
  const z=e>0?g.backBend:g.frontBend
  const d=Math.max(0,Math.abs(x)-g.half+g.round)
  return z+e*Math.sqrt(Math.max(0,g.round**2-d*d))
}
/** Vertical sheet following a plan curve. `face` is 1 for the outside of the
 * car and -1 for a surface seen from the saloon. */
export function sweep(m:CoachMesh,f:Finish,c:number,plan:PlanPoint[],side:number,
  lo:number,hi:number|((x:number)=>number),face=1){
  const top=typeof hi==='number'?()=>hi:hi
  for(let i=1;i<plan.length;i++){
    const p=plan[i-1],q=plan[i]
    const a:V=[side*p.x,lo,p.z],b:V=[side*q.x,lo,q.z],d:V=[side*q.x,top(q.x),q.z],h:V=[side*p.x,top(p.x),p.z]
    // The coatings are two-sided and `sheet` turns every side wall towards -x.
    // The corner has to follow it, or the shadow offset leaves a seam between them.
    const s=-side*face,n:V=[side*face*s*p.nx,0,face*s*p.nz],k:V=[side*face*s*q.nx,0,face*s*q.nz]
    const turn=(b[2]-a[2])*n[0]-(b[0]-a[0])*n[2]
    if(turn<0)m.quad(f,c,a,b,d,h,undefined,[n,k,k,n])
    else m.quad(f,c,b,a,h,d,undefined,[k,n,n,k])
  }
}
/** Flat floor, ceiling or underframe between the two corners of an end. */
export function slab(m:CoachMesh,f:Finish,c:number,plan:PlanPoint[],y:number){
  const right=plan.map(({x,z}):UV=>[x,z])
  m.fill(f,c,topAt(y),[...right,...right.map(([x,z]):UV=>[-x,z]).reverse()])
}

/** İstanbul's coupled ends are a glazed bay with no gangway: a flat window in
 * the middle and one round each corner. Heights are above the floor. */
export const bayEnd=(f:TrainSpec)=>f.code==='M1A'
export const bay={lo:.889,hi:1.745,from:.14,to:.89,margin:.07}
/** Part of a corner plan, from t0 to t1 of the way round it. */
export function arc(plan:PlanPoint[],t0:number,t1:number,n:number):PlanPoint[]{
  return Array.from({length:n+1},(_,i)=>{
    const t=(t0+(t1-t0)*i/n)*(plan.length-1),k=Math.min(plan.length-2,Math.floor(t)),u=t-k,a=plan[k],c=plan[k+1]
    return {x:a.x+(c.x-a.x)*u,z:a.z+(c.z-a.z)*u,nx:a.nx+(c.nx-a.nx)*u,nz:a.nz+(c.nz-a.nz)*u}
  })
}
