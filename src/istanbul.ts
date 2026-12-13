import {line,stations} from './m1a.ts'
import {clamp,type Feed,type Journey,type Network,type Point,type Stop} from './lines.ts'
import {registerStops} from './i18n.ts'
import {registerMapLine} from './identity.ts'

type Row=[name:string,lat:number,lon:number]
type Source={color:string;stops:Row[];path:[number,number][];spur?:{stops:Row[];path:[number,number][]}}
// Official line hues, lifted where needed to read on the dark map.
const colors:Record<string,string>={M1B:'#f47a6c',M2:'#1fb768',M3:'#22b5ee',M4:'#f2478f',M5:'#a873d6',M6:'#d3b27e',M7:'#f9a3c2',M8:'#5b95de',M9:'#f0dc2e',M11:'#c463a8'}
// The projection of the basemap tiles in city.ts.
const radius=6378137*Math.cos(41.01*Math.PI/180)
const northing=(lat:number)=>Math.asinh(Math.tan(lat*Math.PI/180))
const project=(lat:number,lon:number):[number,number]=>[radius*(lon-28.9)*Math.PI/180,radius*(northing(41.01)-northing(lat))]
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
export async function istanbulNetwork():Promise<Network>{
 const data:Record<string,Source>=await (await fetch('./data/istanbul.json')).json()
 const net:Network={M1A:line}
 registerStops(line.stops)
 for(const [code,src] of Object.entries(data)){
  let path=measure(src.path.map(([lat,lon])=>project(lat,lon)))
  const rows=src.stops.map(([name,lat,lon])=>({name,at:project(lat,lon)}))
  if(code==='M1B'){
   // M1B runs on the M1A tracks as far as Otogar.
   const shared=line.stops[7],own=snap(path,rows[7].at)
   path=measure([...line.path.filter(p=>p[2]<=shared.d),...path.filter(p=>p[2]>own.d)].map(([x,y])=>[x,y]))
   for(let i=0;i<8;i++)rows[i]={name:stations[i][0],at:[line.stops[i].x,line.stops[i].y]}
  }
  const number=(i:number)=>code+'-'+String(i+1).padStart(2,'0')
  const stops:Stop[]=rows.map(({name,at},i)=>({name,en:name,code:number(i),...snap(path,at)}))
  const length=path.at(-1)![2]
  const spurs:Point[][]=[]
  if(src.spur){
   const branch=measure(src.spur.path.map(([lat,lon])=>project(lat,lon)),length)
   spurs.push(branch)
   for(const [name,lat,lon] of src.spur.stops)stops.push({name,en:name,code:number(stops.length),...snap(branch,project(lat,lon))})
  }
  const name=rows[0].name+' – '+rows.at(-1)!.name
  registerMapLine(code,name)
  registerStops(stops)
  net[code]={...line,code,mapOnly:true,color:colors[code]??src.color,name,en:name,model:'Map only',path,spurs,stops,length}
 }
 return net
}
export function istanbulStart(params:URLSearchParams):Journey{
 const start=Math.min(17,Math.max(0,parseInt(params.get('stop')||'0')||0))
 return {line,start,dir:start===17||start>0&&params.get('dir')==='-1'?-1:1}
}

// Independent simulated traffic, indexed by elapsed seconds along the route.
export function istanbulFeed(now=Date.now()):Feed{
 const feed:Feed={now,feeds:{},lines:{},trains:[],estimates:[]}
 for(const dir of [1,-1] as const){
  const stops=dir===1?line.stops:[...line.stops].reverse()
  const indices=stops.map((_,i)=>dir===1?i:17-i)
  const times=stops.slice(1).map((s,i)=>Math.round(Math.abs(s.d-stops[i].d)/16+32))
  const duration=times.reduce((a,b)=>a+b,0)
  for(let j=0;j<4;j++){
   let elapsed=(Math.floor(now/1000)+Math.floor(duration*(j+(dir===1?0:.5))/4))%duration
   let i=0
   while(elapsed>=times[i])elapsed-=times[i++]
   const stopped=elapsed<20
   feed.estimates.push({id:'M1A-'+dir+'-'+j,number:String(541+j+(dir===1?0:4)),line:'M1A',dir,
    from:indices[i],to:stopped?null:indices[i+1],destination:stops[17].name,destinationIndex:indices[17],
    basis:'pattern',stopIndices:indices,delay:null,updatedAt:now,type:'各駅停車',segmentSeconds:times[i]-20,
    progress:stopped?0:(elapsed-20)/(times[i]-20)})
  }
 }
 return feed
}
