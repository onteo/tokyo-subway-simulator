import {clamp,type Dir,type Feed,type Journey,type Line,type Network,type Point,type Stop} from './lines.ts'
import type {Track,Tracks} from './course.ts'
import {registerStops} from './i18n.ts'
import {registerMapLine} from './identity.ts'
import {getTrainSpec} from './train/fleet.ts'

type Row=[name:string,lat:number,lon:number]
type Source={color:string;stops:Row[];path:[number,number][];spur?:{stops:Row[];path:[number,number][]}}
// Rail level in metres against the street, and the lines met at each stop of line 6.
// Heights and portal positions are illustrative.
const levels:[number,string][]=[
 [-12,'1 · 2 · RER A'],[-11,''],[-11,''],[-12,'9'],[11,''],[11,'RER C'],[8,''],[8,'8 · 10'],[8,''],[8,''],
 [-9,'12'],[-11,'4 · 12 · 13'],[-9,''],[-9,'4'],[-10,'4 · RER B'],[0,''],[8,''],[8,''],[-10,'5 · 7'],
 [8,''],[8,''],[9,''],[-10,'14'],[-9,''],[-9,'8'],[0,''],[-8,''],[-11,'1 · 2 · 9 · RER A']
]
// The projection of the basemap tiles in city.ts.
const radius=6378137*Math.cos(48.85*Math.PI/180)
const northing=(lat:number)=>Math.asinh(Math.tan(lat*Math.PI/180))
const project=(lat:number,lon:number):[number,number]=>[radius*(lon-2.33)*Math.PI/180,radius*(northing(48.85)-northing(lat))]
function measure(points:[number,number][],from=0):Point[]{
 let d=from
 return points.map(([x,y],i)=>{
  if(i)d+=Math.hypot(x-points[i-1][0],y-points[i-1][1])
  return [x,y,d]
 })
}
// Nearest position on a path, with its distance along the line.
function snap(path:Point[],[x,y]:[number,number]){
 let best={x,y,d:0},gap=Infinity
 for(let i=1;i<path.length;i++){
  const [ax,ay,ad]=path[i-1],[bx,by,bd]=path[i]
  const ux=bx-ax,uy=by-ay,len=ux*ux+uy*uy
  const t=len?clamp(((x-ax)*ux+(y-ay)*uy)/len,0,1):0
  const px=ax+ux*t,py=ay+uy*t,dist=Math.hypot(px-x,py-y)
  if(dist<gap){gap=dist;best={x:px,y:py,d:ad+(bd-ad)*t}}
 }
 return best
}
// Surveyed track wanders by a metre or two. Resample it evenly and ease the corners.
function smooth(points:[number,number][]):[number,number][]{
 const path=measure(points),length=path.at(-1)![2],out:[number,number][]=[]
 let k=1
 for(let d=0;d<length;d+=8){
  while(path[k][2]<d)k++
  const [ax,ay,ad]=path[k-1],[bx,by,bd]=path[k],t=(d-ad)/((bd-ad)||1)
  out.push([ax+(bx-ax)*t,ay+(by-ay)*t])
 }
 out.push([path.at(-1)![0],path.at(-1)![1]])
 for(let pass=0;pass<40;pass++)for(let i=1;i<out.length-1;i++){
  out[i]=[(out[i-1][0]+out[i][0]*2+out[i+1][0])/4,(out[i-1][1]+out[i][1]*2+out[i+1][1])/4]
 }
 return out
}
const level=(i:number)=>levels[i][0]<0?'Underground':levels[i][0]>0?'Viaduct':'Surface'
let line:Line,built:Tracks
function track(dir:Dir):Track{
 const {stops,path,length}=line
 const order=stops.map((_,i)=>i)
 if(dir<0)order.reverse()
 const dist=(d:number)=>dir===1?d:length-d
 const rail:Track={path:(dir===1?path:path.slice().reverse()).map(([x,z,d])=>[x,z,dist(d)]),stops:[],zones:[],profile:[],water:[]}
 for(const [j,i] of order.entries()){
  const d=dist(stops[i].d),h=levels[i][0]
  rail.stops.push({i,d,src:stops[i].d,ground:.6,railZ:h,side:1,span:80,width:4.2,layout:'side',platform:dir>0?'1':'2',level:level(i)})
  rail.profile.push([d,h,56])
  const before=rail.zones.at(-1)
  if(!before||before[1]!==Number(h<0)){
   const prev=j?rail.stops[j-1].d:0
   rail.zones.push([j?prev+(d-prev)*(h<0?.38:.62):0,h<0?1:0,70])
  }
 }
 // The Seine at the Pont de Bir-Hakeim and at the Pont de Bercy.
 for(const [a,b,from,to] of [[4,5,.22,.72],[21,22,.2,.56]]){
  const p=stops[a].d+(stops[b].d-stops[a].d)*from,q=stops[a].d+(stops[b].d-stops[a].d)*to
  rail.water!.push(dir===1?[p,q]:[length-q,length-p])
 }
 rail.water!.sort((m,n)=>m[0]-n[0])
 return rail
}
export const parisTracks=():Tracks=>built??={L6:[track(1),track(-1)]}
export async function parisNetwork():Promise<Network>{
 const data:Record<string,Source>=await (await fetch('./data/paris.json')).json()
 const net:Network={}
 const base={operator:'Métro de la Seine',ink:'#10231c',model:'MP 89',max:70,brake:3.6,accel:3.4,train:getTrainSpec('L6'),home:3}
 for(const [key,src] of Object.entries(data)){
  const code='L'+key.replace('bis','b'),own=code==='L6'
  const flat=src.path.map(([lat,lon])=>project(lat,lon))
  const path=measure(own?smooth(flat):flat)
  const length=path.at(-1)![2]
  const number=(i:number)=>code+(own?'':'-')+String(i+1).padStart(2,'0')
  const stops:Stop[]=src.stops.map(([name,lat,lon],i)=>({name,en:name,code:number(i),...snap(path,project(lat,lon)),
   ...(own?{note:level(i)+(levels[i][1]?' · '+levels[i][1]:'')}:{})}))
  const spurs:Point[][]=[]
  if(src.spur){
   const branch=measure(src.spur.path.map(([lat,lon])=>project(lat,lon)),length)
   spurs.push(branch)
   for(const [name,lat,lon] of src.spur.stops)stops.push({name,en:name,code:number(stops.length),...snap(branch,project(lat,lon))})
  }
  const name=src.stops[0][0]+' – '+src.stops.at(-1)![0]
  registerMapLine(code,name,key,'Métro de la Seine','Seine Metro')
  registerStops(stops)
  net[code]={...base,code,mapOnly:!own,color:src.color,name:own?'Ligne 6':name,en:name,path,spurs,stops,length}
 }
 line=net.L6
 if(line.stops.length!==levels.length)throw Error('Line 6 data does not match its stations')
 return net
}
export function parisStart(params:URLSearchParams):Journey{
 const last=line.stops.length-1
 const start=Math.min(last,Math.max(0,parseInt(params.get('stop')||String(line.home))||0))
 return {line,start,dir:start===last||start>0&&params.get('dir')==='-1'?-1:1}
}
// Independent simulated traffic, indexed by elapsed seconds along the route.
export function parisFeed(now=Date.now()):Feed{
 const feed:Feed={now,feeds:{},lines:{},trains:[],estimates:[]},last=line.stops.length-1
 for(const dir of [1,-1] as const){
  const stops=dir===1?line.stops:[...line.stops].reverse()
  const indices=stops.map((_,i)=>dir===1?i:last-i)
  const times=stops.slice(1).map((s,i)=>Math.round(Math.abs(s.d-stops[i].d)/11+34))
  const duration=times.reduce((a,b)=>a+b,0)
  for(let j=0;j<6;j++){
   let elapsed=(Math.floor(now/1000)+Math.floor(duration*(j+(dir===1?0:.5))/6))%duration
   let i=0
   while(elapsed>=times[i])elapsed-=times[i++]
   const stopped=elapsed<20
   feed.estimates.push({id:'L6-'+dir+'-'+j,number:String(41+j+(dir===1?0:6)).padStart(3,'0'),line:'L6',dir,
    from:indices[i],to:stopped?null:indices[i+1],destination:stops[last].name,destinationIndex:indices[last],
    basis:'pattern',stopIndices:indices,delay:null,updatedAt:now,type:'各駅停車',segmentSeconds:times[i]-20,
    progress:stopped?0:(elapsed-20)/(times[i]-20)})
  }
 }
 return feed
}
