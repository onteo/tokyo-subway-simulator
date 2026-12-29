import type {Course} from '../course.ts'

/** Levels and widths of the Seine and its quays in metres, shared by the masonry, the water that
 *  mirrors it and the streets behind. The street is the level of the viaduct's own street strip. */
export const seine={
  water:-5.2,low:-3.2,street:.72,road:.6,
  // Outward from the water's edge: high wall, kerbs of the riverside road, and the first houses.
  wall:9,kerb:15,far:26,back:34,
  length:1050,
  // How far along the line from the banks the riverside is shown.
  reach:760,
  // Plane trees and lamps along the upper quay: distance from the edge and spacing.
  trees:12.4,pitch:9.4,lamps:10.1,lampPitch:39,lampHeight:5.6
}
export interface Crossing{
  /** The middle of the river on the line, its heading, and half its width. */
  x:number;z:number;yaw:number;half:number;from:number;to:number
  /** Level of the wide ground of the city while the river is in view: under the river bed, and
   *  under every tunnel the train can reach before the ground is hidden. */
  bed:number
  /** Only at Bir-Hakeim: the bank of the tower (+1 ahead, -1 behind) and its side of the line. */
  tower?:{bank:1|-1;side:1|-1}
}
/** The tower's place in a crossing: metres along the river and across it from the middle. */
export const towerAlong=560,towerAcross=(half:number)=>half+205
export const gardens={half:128,deep:470}

/** Upstream or downstream is seen from where the stations sit on the map. */
function upstream(c:Course,passy:number,bir:number,d:number):1|-1{
  const map=(code:string)=>c.stations.find(s=>s.stop.code===code)!.stop
  const a=map('L605'),b=map('L606'),fa=c.frame(passy),fb=c.frame(bir)
  // Map and scene may be turned against each other, but one keeps the handedness of the other.
  const mx=b.x-a.x,my=b.y-a.y,sx=fb.x-fa.x,sz=fb.z-fa.z,n=mx*mx+my*my
  const p=(sx*mx+sz*my)/n,q=(sz*mx-sx*my)/n,u=-2600-a.x,v=-935-a.y
  const x=fa.x+p*u-q*v,z=fa.z+q*u+p*v
  const one=c.place(d,1),two=c.place(d,-1)
  return Math.hypot(one.x-x,one.z-z)<Math.hypot(two.x-x,two.z-z)?1:-1
}
export function crossings(c:Course):Crossing[]{
  if(c.line.code!=='L6')return []
  const passy=c.stations.find(s=>s.stop.code==='L605')?.d,bir=c.stations.find(s=>s.stop.code==='L606')?.d
  return (c.track.water??[]).map(([from,to])=>{
    const p=c.frame((from+to)/2),out:Crossing={x:p.x,z:p.z,yaw:p.yaw,half:(to-from)/2,from,to,bed:seine.water-1.6}
    for(let d=Math.max(0,from-seine.reach-300);d<Math.min(c.length,to+seine.reach+300);d+=5)
      if(c.tunnel(d))out.bed=Math.min(out.bed,c.frame(d).y-3.4)
    if(passy!==undefined&&bir!==undefined&&from>Math.min(passy,bir)&&to<Math.max(passy,bir)){
      const bank=bir>passy?1:-1
      out.tower={bank,side:upstream(c,passy,bir,(bank>0?to:from)+bank*210)}
    }
    return out
  })
}
/** The crossing whose riverside is shown from a place on the line. */
export const beside=(list:Crossing[],d:number)=>list.find(q=>d>q.from-seine.reach&&d<q.to+seine.reach)
/** Position in a crossing: along the river to the right of the line, across it ahead. */
export function local(c:Crossing,x:number,z:number):[along:number,across:number]{
  const dx=x-c.x,dz=z-c.z,cs=Math.cos(c.yaw),sn=Math.sin(c.yaw)
  return [dx*cs-dz*sn,-dx*sn-dz*cs]
}
/** Where the street behind a bank must stay open, because the line passes under it there:
 *  metres from the water's edge, and along the river. */
export function opening(c:Course,q:Crossing,bank:1|-1){
  let from=Infinity,to=-Infinity,left=0,right=0
  for(let t=0;t<900;t+=6){
    const d=bank>0?q.to+t:q.from-t
    if(d<0||d>c.length||!c.tunnel(d))continue
    const p=c.frame(d)
    if(p.y>5||p.y<-7.5)continue
    const [along,across]=local(q,p.x,p.z),off=across*bank-q.half
    from=Math.min(from,off);to=Math.max(to,off);left=Math.min(left,along);right=Math.max(right,along)
  }
  return from>to?undefined:{from:from-8,to:to+8,left:left-9,right:right+9}
}
/** Ground that belongs to the river, its quays, or the gardens of the tower: no houses there. */
export function kept(c:Crossing,x:number,z:number,margin:number){
  const [along,across]=local(c,x,z)
  if(Math.abs(along)>seine.length+40)return false
  if(Math.abs(across)<c.half+seine.back+margin)return true
  if(!c.tower)return false
  const u=along*c.tower.side-towerAlong,v=across*c.tower.bank-towerAcross(c.half)
  return Math.abs(u)<gardens.half+margin&&v>-300&&across*c.tower.bank<c.half+gardens.deep+margin
}
/** Height of the road under the viaduct of a Seine bridge: level with the quays at both ends,
 *  a little higher over the water, and never closer to the rails than a bus needs. */
export function roadway(c:Course,d:number){
  const q=c.track.water?.find(([a,b])=>d>a-40&&d<b+40)
  if(!q)return undefined
  const t=Math.min(1,Math.max(0,(Math.min(d-q[0],q[1]-d)+40)/85))
  return Math.min(seine.street+.12+1.5*t*t*(3-2*t),c.frame(d).y-5.2)
}
